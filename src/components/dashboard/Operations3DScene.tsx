"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTheme } from "next-themes";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  AlertTriangle,
  Box,
  Compass,
  ExternalLink,
  Layers,
  Pause,
  Play,
  RotateCcw,
  X,
} from "lucide-react";
import type {
  PipelineStationMetric,
  ProjectHealthItem,
} from "@/modules/reports/dashboard";
import { PROJECT_STATUS_LABELS } from "@/lib/labels";
import { formatToman, toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import { Badge, Button } from "@/components/ui/primitives";

type CameraPreset = "overview" | "projects" | "pipeline";

type HoveredEntity =
  | { kind: "project"; data: ProjectHealthItem; x: number; y: number }
  | { kind: "station"; data: PipelineStationMetric; x: number; y: number };

interface Operations3DSceneProps {
  projects: ProjectHealthItem[];
  stations: PipelineStationMetric[];
  healthScore: number;
  selectedProjectId: string | null;
  onSelectProject: (projectId: string | null) => void;
}

const CAMERA_PRESETS: Record<
  CameraPreset,
  { position: [number, number, number]; target: [number, number, number]; label: string }
> = {
  overview: {
    position: [13.5, 10.5, 14.5],
    target: [0, 1.2, 0.4],
    label: "نمای کلی",
  },
  projects: {
    position: [0.5, 9.2, 12.2],
    target: [0, 1.4, -1.6],
    label: "برج‌های پروژه",
  },
  pipeline: {
    position: [0, 7.6, 11.4],
    target: [0, 0.8, 3.6],
    label: "زنجیره عملیات",
  },
};

function makeSpriteLabel(text: string, isDark: boolean, accentColor?: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 84;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const bg = isDark ? "rgba(15, 23, 42, 0.84)" : "rgba(255, 255, 255, 0.9)";
    const border = accentColor ?? (isDark ? "rgba(56, 189, 248, 0.45)" : "rgba(37, 99, 235, 0.35)");
    const fg = isDark ? "#f8fafc" : "#0f172a";

    ctx.fillStyle = bg;
    ctx.strokeStyle = border;
    ctx.lineWidth = 3;

    const r = 18;
    const x = 10;
    const y = 10;
    const w = canvas.width - 20;
    const h = canvas.height - 20;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = fg;
    ctx.font = "bold 26px Vazirmatn, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const truncated = text.length > 18 ? `${text.slice(0, 17)}…` : text;
    ctx.fillText(truncated, canvas.width / 2, canvas.height / 2 + 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(2.4, 0.63, 1);
  return sprite;
}

export function Operations3DScene({
  projects,
  stations,
  healthScore,
  selectedProjectId,
  onSelectProject,
}: Operations3DSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const [preset, setPreset] = useState<CameraPreset>("overview");
  const [motionPaused, setMotionPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [hovered, setHovered] = useState<HoveredEntity | null>(null);
  const [selectedStationKey, setSelectedStationKey] = useState<
    PipelineStationMetric["key"] | null
  >(null);

  const onSelectProjectRef = useRef(onSelectProject);
  onSelectProjectRef.current = onSelectProject;

  const visibleProjects = useMemo(() => projects.slice(0, 10), [projects]);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  );

  const selectedStation = useMemo(
    () => stations.find((s) => s.key === selectedStationKey) ?? null,
    [stations, selectedStationKey]
  );

  // Reactive prefers-reduced-motion listener per Three.js accessibility best practices
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const motionRef = useRef({ paused: false, reduced: false });
  motionRef.current = { paused: motionPaused, reduced: reducedMotion };

  const cameraTargetRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    lerpActive: boolean;
  }>({
    pos: new THREE.Vector3(...CAMERA_PRESETS.overview.position),
    target: new THREE.Vector3(...CAMERA_PRESETS.overview.target),
    lerpActive: false,
  });

  function applyPreset(next: CameraPreset) {
    setPreset(next);
    const cfg = CAMERA_PRESETS[next];
    cameraTargetRef.current = {
      pos: new THREE.Vector3(...cfg.position),
      target: new THREE.Vector3(...cfg.target),
      lerpActive: true,
    };
  }

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglError(true);
      return;
    }

    setWebglError(false);
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 420;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const bgHex = isDark ? 0x070d1b : 0xf1f5f9;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.022);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    camera.position.copy(cameraTargetRef.current.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(cameraTargetRef.current.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.minPolarAngle = 0.25;
    controls.minDistance = 7;
    controls.maxDistance = 28;
    controls.enablePan = true;

    // Lighting
    const ambient = new THREE.AmbientLight(
      isDark ? 0xcbd5e1 : 0xffffff,
      isDark ? 0.75 : 1.05
    );
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, isDark ? 1.45 : 1.35);
    keyLight.position.set(11, 16, 10);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 45;
    const d = 14;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(
      isDark ? 0x38bdf8 : 0x60a5fa,
      isDark ? 0.9 : 0.45
    );
    rimLight.position.set(-12, 8, -10);
    scene.add(rimLight);

    // Base architectural floor & grid
    const floorGeo = new THREE.PlaneGeometry(34, 24);
    const floorMat = new THREE.MeshStandardMaterial({
      color: isDark ? 0x0b1326 : 0xe2e8f0,
      roughness: 0.92,
      metalness: 0.08,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.02;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(
      26,
      26,
      isDark ? 0x1d4ed8 : 0x94a3b8,
      isDark ? 0x172554 : 0xcbd5e1
    );
    grid.position.y = 0;
    scene.add(grid);

    const interactiveMeshes: THREE.Object3D[] = [];
    const animatedRings: { mesh: THREE.Mesh; speed: number; baseScale: number }[] = [];
    const floatingCores: { mesh: THREE.Object3D; baseY: number; phase: number }[] = [];

    // 1) Central Telemetry Health Core at origin-back (0, 0.5, -5.2) or center (0, 0.3, 1.0)
    const coreColorHex =
      healthScore >= 80 ? 0x10b981 : healthScore >= 55 ? 0xf59e0b : 0xf43f5e;
    const coreGroup = new THREE.Group();
    coreGroup.position.set(0, 0, 1.15);
    scene.add(coreGroup);

    const corePedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.35, 0.22, 32),
      new THREE.MeshStandardMaterial({
        color: isDark ? 0x1e293b : 0xcbd5e1,
        metalness: 0.45,
        roughness: 0.35,
      })
    );
    corePedestal.position.y = 0.11;
    corePedestal.receiveShadow = true;
    coreGroup.add(corePedestal);

    const coreCrystal = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.55, 0),
      new THREE.MeshStandardMaterial({
        color: coreColorHex,
        emissive: coreColorHex,
        emissiveIntensity: isDark ? 0.55 : 0.25,
        metalness: 0.3,
        roughness: 0.2,
      })
    );
    coreCrystal.position.y = 1.05;
    coreCrystal.castShadow = true;
    coreGroup.add(coreCrystal);
    floatingCores.push({ mesh: coreCrystal, baseY: 1.05, phase: 0 });

    const coreRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.04, 12, 48),
      new THREE.MeshBasicMaterial({ color: coreColorHex })
    );
    coreRing.rotation.x = Math.PI / 2;
    coreRing.position.y = 0.24;
    coreGroup.add(coreRing);
    animatedRings.push({ mesh: coreRing, speed: 1.6, baseScale: 1 });

    // 2) 4-Station Operations Pipeline along front arc (z ≈ 3.8..4.6)
    const stationPositions: [number, number, number][] = [
      [-6.0, 0, 3.6],
      [-2.0, 0, 4.5],
      [2.0, 0, 4.5],
      [6.0, 0, 3.6],
    ];

    stations.forEach((st, idx) => {
      const [sx, sy, sz] = stationPositions[idx] ?? [0, 0, 4];
      const stGroup = new THREE.Group();
      stGroup.position.set(sx, sy, sz);
      scene.add(stGroup);

      const accent = new THREE.Color(st.accentHex);
      const isSelectedStation = selectedStationKey === st.key;

      // Pedestal
      const baseMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.92, 1.08, 0.28, 24),
        new THREE.MeshStandardMaterial({
          color: isDark ? 0x162033 : 0xdbeafe,
          metalness: 0.35,
          roughness: 0.4,
        })
      );
      baseMesh.position.y = 0.14;
      baseMesh.castShadow = true;
      baseMesh.receiveShadow = true;
      baseMesh.userData = { kind: "station", station: st };
      stGroup.add(baseMesh);
      interactiveMeshes.push(baseMesh);

      // Volume pillar proportional to total count
      const pillarHeight = Math.max(0.4, Math.min(2.3, 0.4 + st.total * 0.08));
      const pillarMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.52, pillarHeight, 20),
        new THREE.MeshStandardMaterial({
          color: accent,
          emissive: accent,
          emissiveIntensity: isSelectedStation ? 0.55 : isDark ? 0.3 : 0.12,
          metalness: 0.25,
          roughness: 0.3,
        })
      );
      pillarMesh.position.y = 0.28 + pillarHeight / 2;
      pillarMesh.castShadow = true;
      pillarMesh.userData = { kind: "station", station: st };
      stGroup.add(pillarMesh);
      interactiveMeshes.push(pillarMesh);

      // Floating beacon diamond
      const beacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        new THREE.MeshStandardMaterial({
          color: st.bottleneckCount > 0 ? 0xf43f5e : accent,
          emissive: st.bottleneckCount > 0 ? 0xf43f5e : accent,
          emissiveIntensity: isDark ? 0.65 : 0.28,
        })
      );
      const beaconY = 0.28 + pillarHeight + 0.52;
      beacon.position.y = beaconY;
      beacon.userData = { kind: "station", station: st };
      stGroup.add(beacon);
      interactiveMeshes.push(beacon);
      floatingCores.push({ mesh: beacon, baseY: beaconY, phase: idx * 1.1 });

      // Bottleneck or Selection Ring
      if (st.bottleneckCount > 0 || isSelectedStation) {
        const ringColor = isSelectedStation ? 0x38bdf8 : 0xf43f5e;
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(1.08, 1.24, 32),
          new THREE.MeshBasicMaterial({
            color: ringColor,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.85,
          })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.04;
        stGroup.add(ring);
        animatedRings.push({ mesh: ring, speed: 2.8, baseScale: 1 });
      }

      // Label sprite
      const sprite = makeSpriteLabel(st.label, isDark, st.accentHex);
      sprite.position.set(0, beaconY + 0.68, 0);
      stGroup.add(sprite);
    });

    // Pipeline Curved Tubes + Animated Particles between the 4 stations + Central Core
    const particleTracks: {
      curve: THREE.CatmullRomCurve3;
      particles: { mesh: THREE.Mesh; offset: number; speed: number }[];
    }[] = [];

    for (let i = 0; i < stationPositions.length - 1; i++) {
      const p1 = new THREE.Vector3(...stationPositions[i]).add(new THREE.Vector3(0, 0.35, 0));
      const p2 = new THREE.Vector3(...stationPositions[i + 1]).add(new THREE.Vector3(0, 0.35, 0));
      const mid = p1.clone().lerp(p2, 0.5).add(new THREE.Vector3(0, 0.45, 0.35));
      const curve = new THREE.CatmullRomCurve3([p1, mid, p2]);

      const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.04, 8, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: isDark ? 0x38bdf8 : 0x3b82f6,
        transparent: true,
        opacity: isDark ? 0.42 : 0.35,
      });
      scene.add(new THREE.Mesh(tubeGeo, tubeMat));

      const pts: { mesh: THREE.Mesh; offset: number; speed: number }[] = [];
      for (let p = 0; p < 4; p++) {
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.085, 8, 8),
          new THREE.MeshBasicMaterial({
            color: isDark ? 0x67e8f9 : 0x1d4ed8,
          })
        );
        const initialOffset = p / 4;
        dot.position.copy(curve.getPointAt(initialOffset));
        scene.add(dot);
        pts.push({ mesh: dot, offset: initialOffset, speed: 0.36 });
      }
      particleTracks.push({ curve, particles: pts });
    }

    // Also link Core to stations with faint lines
    stationPositions.forEach((sp) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.32, 1.15),
        new THREE.Vector3(sp[0] * 0.5, 0.22, (1.15 + sp[2]) * 0.5),
        new THREE.Vector3(sp[0], 0.25, sp[2]),
      ]);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 16, 0.022, 6, false),
        new THREE.MeshBasicMaterial({
          color: isDark ? 0x334155 : 0x94a3b8,
          transparent: true,
          opacity: 0.45,
        })
      );
      scene.add(tube);
    });

    // 3) Isometric 3D Project Towers arranged in a clean 2-row architectural grid (z = -1.6 and z = -4.6)
    const maxEventsInSet = Math.max(
      1,
      ...visibleProjects.map((p) => p.totalEvents)
    );

    visibleProjects.forEach((proj, idx) => {
      const cols = Math.min(5, Math.max(1, Math.ceil(visibleProjects.length / 2)));
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const xSpacing = 2.9;
      const xOffset = ((cols - 1) * xSpacing) / 2;
      const px = col * xSpacing - xOffset;
      const pz = row === 0 ? -1.8 : -4.8;

      const projGroup = new THREE.Group();
      projGroup.position.set(px, 0, pz);
      scene.add(projGroup);

      const isSelected = selectedProjectId === proj.id;

      // Pedestal pad
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 0.16, 1.7),
        new THREE.MeshStandardMaterial({
          color: isSelected
            ? 0x2563eb
            : isDark
              ? 0x1e293b
              : 0xcbd5e1,
          metalness: 0.2,
          roughness: 0.6,
        })
      );
      pad.position.y = 0.08;
      pad.receiveShadow = true;
      pad.userData = { kind: "project", project: proj };
      projGroup.add(pad);
      interactiveMeshes.push(pad);

      // Stacked Prism Segments: Completed (Emerald) + InProgress/Open (Blue) + Overdue Crown (Rose)
      const totalScale = 0.7 + (proj.totalEvents / maxEventsInSet) * 3.1;
      const total = Math.max(1, proj.totalEvents);

      const completedH =
        proj.totalEvents > 0
          ? Math.max(0.15, (proj.completedEvents / total) * totalScale)
          : 0.25;
      const normalOpenCount = Math.max(0, proj.openEvents - proj.overdueEvents);
      const openH =
        proj.totalEvents > 0
          ? (normalOpenCount / total) * totalScale
          : 0.15;
      const overdueH =
        proj.totalEvents > 0 && proj.overdueEvents > 0
          ? Math.max(0.28, (proj.overdueEvents / total) * totalScale)
          : 0;

      let cursorY = 0.16;

      // Completed segment
      if (completedH > 0) {
        const compMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.05, completedH, 1.05),
          new THREE.MeshStandardMaterial({
            color: 0x10b981,
            emissive: 0x10b981,
            emissiveIntensity: isSelected ? 0.38 : isDark ? 0.18 : 0.06,
            roughness: 0.35,
            metalness: 0.18,
          })
        );
        compMesh.position.y = cursorY + completedH / 2;
        compMesh.castShadow = true;
        compMesh.userData = { kind: "project", project: proj };
        projGroup.add(compMesh);
        interactiveMeshes.push(compMesh);
        cursorY += completedH;
      }

      // Open / active segment
      if (openH > 0) {
        const openMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.02, openH, 1.02),
          new THREE.MeshStandardMaterial({
            color: 0x3b82f6,
            emissive: 0x3b82f6,
            emissiveIntensity: isSelected ? 0.42 : isDark ? 0.22 : 0.08,
            roughness: 0.32,
            metalness: 0.2,
          })
        );
        openMesh.position.y = cursorY + openH / 2;
        openMesh.castShadow = true;
        openMesh.userData = { kind: "project", project: proj };
        projGroup.add(openMesh);
        interactiveMeshes.push(openMesh);
        cursorY += openH;
      }

      // Overdue warning cap
      if (overdueH > 0) {
        const overdueMesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.08, overdueH, 1.08),
          new THREE.MeshStandardMaterial({
            color: 0xf43f5e,
            emissive: 0xf43f5e,
            emissiveIntensity: isDark ? 0.48 : 0.22,
            roughness: 0.28,
            metalness: 0.2,
          })
        );
        overdueMesh.position.y = cursorY + overdueH / 2;
        overdueMesh.castShadow = true;
        overdueMesh.userData = { kind: "project", project: proj };
        projGroup.add(overdueMesh);
        interactiveMeshes.push(overdueMesh);
        cursorY += overdueH;
      }

      // Halo indicators on base for Today's Events (Cyan) or Equipment Repair (Amber) or Selected (Blue)
      if (isSelected) {
        const selRing = new THREE.Mesh(
          new THREE.RingGeometry(1.05, 1.25, 32),
          new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            side: THREE.DoubleSide,
          })
        );
        selRing.rotation.x = -Math.PI / 2;
        selRing.position.y = 0.04;
        projGroup.add(selRing);
        animatedRings.push({ mesh: selRing, speed: 2.2, baseScale: 1 });
      } else if (proj.todayEventsCount > 0 || proj.inRepairEquipmentCount > 0) {
        const haloColor =
          proj.inRepairEquipmentCount > 0 ? 0xf59e0b : 0x06b6d4;
        const halo = new THREE.Mesh(
          new THREE.RingGeometry(0.95, 1.06, 28),
          new THREE.MeshBasicMaterial({
            color: haloColor,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.8,
          })
        );
        halo.rotation.x = -Math.PI / 2;
        halo.position.y = 0.03;
        projGroup.add(halo);
      }

      // Label sprite above tower
      const towerSprite = makeSpriteLabel(
        proj.code || proj.name,
        isDark,
        isSelected ? "#38bdf8" : undefined
      );
      towerSprite.position.set(0, cursorY + 0.55, 0);
      towerSprite.scale.set(2.0, 0.52, 1);
      projGroup.add(towerSprite);
    });

    // Raycasting for mouse + touch
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    function updateNdcFromClient(clientX: number, clientY: number) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      return {
        localX: clientX - rect.left,
        localY: clientY - rect.top,
      };
    }

    function pickEntity(clientX: number, clientY: number) {
      const pos = updateNdcFromClient(clientX, clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(interactiveMeshes, false);
      if (hits.length === 0) return null;
      const data = hits[0].object.userData;
      return { data, ...pos };
    }

    function handlePointerMove(e: PointerEvent) {
      const picked = pickEntity(e.clientX, e.clientY);
      if (!picked) {
        renderer.domElement.style.cursor = "grab";
        setHovered(null);
        return;
      }
      renderer.domElement.style.cursor = "pointer";
      if (picked.data.kind === "project") {
        setHovered({
          kind: "project",
          data: picked.data.project as ProjectHealthItem,
          x: picked.localX,
          y: picked.localY,
        });
      } else if (picked.data.kind === "station") {
        setHovered({
          kind: "station",
          data: picked.data.station as PipelineStationMetric,
          x: picked.localX,
          y: picked.localY,
        });
      }
    }

    function handlePointerDown(e: PointerEvent) {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      cameraTargetRef.current.lerpActive = false;
    }

    function handlePointerUp(e: PointerEvent) {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return; // Dragged camera, not a click

      const picked = pickEntity(e.clientX, e.clientY);
      if (!picked) return;

      if (picked.data.kind === "project") {
        const proj = picked.data.project as ProjectHealthItem;
        setSelectedStationKey(null);
        onSelectProjectRef.current(
          selectedProjectId === proj.id ? null : proj.id
        );
      } else if (picked.data.kind === "station") {
        const st = picked.data.station as PipelineStationMetric;
        setSelectedStationKey((prev) => (prev === st.key ? null : st.key));
      }
    }

    function handleTouchStart(e: TouchEvent) {
      if (e.touches.length === 1) {
        const t = e.touches[0];
        pointerDownPos = { x: t.clientX, y: t.clientY };
        cameraTargetRef.current.lerpActive = false;
      }
    }

    function handleTouchMove(e: TouchEvent) {
      if (e.touches.length === 1) {
        const t = e.touches[0];
        updateNdcFromClient(t.clientX, t.clientY);
      }
    }

    const dom = renderer.domElement;
    dom.addEventListener("pointermove", handlePointerMove);
    dom.addEventListener("pointerdown", handlePointerDown);
    dom.addEventListener("pointerup", handlePointerUp);
    dom.addEventListener("touchstart", handleTouchStart, { passive: true });
    dom.addEventListener("touchmove", handleTouchMove, { passive: true });

    // ResizeObserver keeping aspect ratio exact
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    resizeObserver.observe(container);

    // Animation loop gated by prefers-reduced-motion & user pause
    let rafId = 0;
    let prevTime: number | null = null;
    let elapsed = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt =
        prevTime === null
          ? 0
          : Math.max(0, Math.min(0.05, (now - prevTime) / 1000));
      prevTime = now;

      const allowMotion = !motionRef.current.paused && !motionRef.current.reduced;
      if (allowMotion) {
        elapsed += dt;
        floatingCores.forEach((item) => {
          item.mesh.rotation.y += dt * 0.7;
          item.mesh.position.y =
            item.baseY + Math.sin(elapsed * 2 + item.phase) * 0.08;
        });

        animatedRings.forEach((r) => {
          const pulse = 1 + Math.sin(elapsed * r.speed) * 0.08;
          r.mesh.scale.set(pulse, pulse, 1);
        });

        particleTracks.forEach((track) => {
          track.particles.forEach((pt) => {
            const rawT = elapsed * pt.speed + pt.offset;
            const t = ((rawT % 1) + 1) % 1;
            const pos = track.curve.getPointAt(t);
            pt.mesh.position.copy(pos);
          });
        });
      }

      if (cameraTargetRef.current.lerpActive) {
        camera.position.lerp(cameraTargetRef.current.pos, 0.1);
        controls.target.lerp(cameraTargetRef.current.target, 0.1);
        if (
          camera.position.distanceTo(cameraTargetRef.current.pos) < 0.08 &&
          controls.target.distanceTo(cameraTargetRef.current.target) < 0.08
        ) {
          cameraTargetRef.current.lerpActive = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      dom.removeEventListener("pointermove", handlePointerMove);
      dom.removeEventListener("pointerdown", handlePointerDown);
      dom.removeEventListener("pointerup", handlePointerUp);
      dom.removeEventListener("touchstart", handleTouchStart);
      dom.removeEventListener("touchmove", handleTouchMove);
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
      renderer.dispose();
    };
  }, [isDark, visibleProjects, stations, healthScore, selectedProjectId, selectedStationKey]);

  const effectivePaused = motionPaused || reducedMotion;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-950">
      {/* Top 3D Stage Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50/90 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
            <Box className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              نمای سه‌بعدی مرکز فرماندهی عملیات و پروژه‌ها
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              برج‌های ایزومتریک پروژه‌ها + زنجیره ۴ ایستگاه عملیات • کلیک برای فیلتر و بررسی
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(Object.keys(CAMERA_PRESETS) as CameraPreset[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key)}
              className={cn(
                "inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-xs font-medium transition-colors cursor-pointer",
                preset === key
                  ? "bg-blue-600 text-white"
                  : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 dark:hover:bg-slate-700"
              )}
            >
              {key === "overview" && <Compass className="h-3 w-3" aria-hidden="true" />}
              {key === "projects" && <Layers className="h-3 w-3" aria-hidden="true" />}
              <span>{CAMERA_PRESETS[key].label}</span>
            </button>
          ))}

          <button
            type="button"
            onClick={() => setMotionPaused((p) => !p)}
            disabled={reducedMotion}
            title={
              reducedMotion
                ? "انیمیشن بر اساس تنظیمات کاهش حرکت سیستم متوقف است"
                : effectivePaused
                  ? "شروع حرکت"
                  : "توقف حرکت"
            }
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
          >
            {effectivePaused ? (
              <Play className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Pause className="h-3 w-3" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {effectivePaused ? "پخش" : "مکث"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectProject(null);
              setSelectedStationKey(null);
              applyPreset("overview");
            }}
            className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
            aria-label="بازنشانی نمای سه‌بعدی"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 3D Canvas Viewport */}
      <div className="relative h-[300px] sm:h-[380px] lg:h-[430px] w-full">
        {webglError ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center bg-slate-50 dark:bg-slate-900">
            <AlertTriangle className="h-8 w-8 text-amber-500" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              مرورگر یا دستگاه شما از WebGL برای نمایش سه‌بعدی پشتیبانی نمی‌کند؛ می‌توانید از دکمه‌های دسترسی سریع زیر استفاده کنید.
            </p>
          </div>
        ) : (
          <div ref={containerRef} className="h-full w-full touch-pan-y" />
        )}

        {/* Top-Right Legend Overlay */}
        <div className="pointer-events-none absolute top-3 right-3 hidden sm:flex flex-col gap-1.5 rounded-xl border border-slate-200/80 bg-white/85 px-3 py-2 text-[11px] backdrop-blur-md dark:border-slate-700/80 dark:bg-slate-900/80">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
            <span className="text-slate-700 dark:text-slate-300">برنامه انجام‌شده</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-xs bg-blue-500" />
            <span className="text-slate-700 dark:text-slate-300">برنامه باز / در اجرا</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-xs bg-rose-500" />
            <span className="text-slate-700 dark:text-slate-300">تأخیر یا گلوگاه</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-cyan-500" />
            <span className="text-slate-700 dark:text-slate-300">دارای برنامه امروز</span>
          </div>
        </div>

        {/* Top-Left System Health Gauge Badge */}
        <div className="pointer-events-none absolute top-3 left-3 rounded-xl border border-slate-200/80 bg-white/88 px-3 py-2 backdrop-blur-md dark:border-slate-700/80 dark:bg-slate-900/85">
          <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
            شاخص سلامت کل عملیات
          </p>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <span
              className={cn(
                "text-xl font-bold",
                healthScore >= 80
                  ? "text-emerald-600 dark:text-emerald-400"
                  : healthScore >= 55
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-rose-600 dark:text-rose-400"
              )}
            >
              {toPersianDigits(healthScore)}٪
            </span>
            <span className="text-[10px] text-slate-400">/ ۱۰۰</span>
          </div>
        </div>

        {/* Hover Tooltip */}
        {hovered && (
          <div
            className="pointer-events-none absolute z-20 w-56 rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95"
            style={{
              left: Math.min(Math.max(hovered.x + 12, 12), 420),
              top: Math.max(hovered.y - 20, 12),
            }}
          >
            {hovered.kind === "project" ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-bold text-slate-900 dark:text-white truncate">
                    {hovered.data.name}
                  </span>
                  <Badge className="text-[10px] shrink-0">
                    {hovered.data.code}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                  <span>پیشرفت: {toPersianDigits(hovered.data.completionRate)}٪</span>
                  <span>کل برنامه: {toPersianDigits(hovered.data.totalEvents)}</span>
                  <span
                    className={
                      hovered.data.overdueEvents > 0
                        ? "text-rose-600 dark:text-rose-400 font-semibold"
                        : ""
                    }
                  >
                    عقب‌افتاده: {toPersianDigits(hovered.data.overdueEvents)}
                  </span>
                  <span>برنامه امروز: {toPersianDigits(hovered.data.todayEventsCount)}</span>
                </div>
                <p className="text-[10px] text-blue-600 dark:text-blue-400">
                  برای فیلتر کردن داشبورد کلیک کنید
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {hovered.data.label}
                  </span>
                  <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    {toPersianDigits(hovered.data.healthScore)}٪
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  {toPersianDigits(hovered.data.subtitle)}
                </p>
                {hovered.data.bottleneckCount > 0 && (
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                    گلوگاه: {toPersianDigits(hovered.data.bottleneckLabel)}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {/* Selected Project or Station Spotlight Inspector Drawer inside 3D HUD */}
        {(selectedProject || selectedStation) && (
          <div className="absolute bottom-3 left-3 right-3 sm:right-auto sm:w-80 z-20 rounded-xl border border-blue-200 bg-white/95 p-3.5 shadow-xl backdrop-blur-md dark:border-blue-800/80 dark:bg-slate-900/95">
            {selectedProject ? (
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {selectedProject.name}
                      </span>
                      <Badge className={PROJECT_STATUS_LABELS[selectedProject.status].className}>
                        {PROJECT_STATUS_LABELS[selectedProject.status].label}
                      </Badge>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      کد {selectedProject.code} • کارفرما: {selectedProject.clientName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectProject(null)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                    aria-label="حذف فیلتر پروژه"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2 text-center text-[11px] dark:bg-slate-800/70">
                  <div>
                    <p className="text-slate-500">پیشرفت</p>
                    <p className="font-bold text-emerald-600 dark:text-emerald-400">
                      {toPersianDigits(selectedProject.completionRate)}٪
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">عقب‌افتاده</p>
                    <p className="font-bold text-rose-600 dark:text-rose-400">
                      {toPersianDigits(selectedProject.overdueEvents)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">تجهیز/تعمیر</p>
                    <p className="font-bold text-amber-600 dark:text-amber-400">
                      {toPersianDigits(selectedProject.equipmentCount)} /{" "}
                      {toPersianDigits(selectedProject.inRepairEquipmentCount)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-500 dark:text-slate-400">
                    مجموع فاکتور:{" "}
                    <strong className="text-slate-800 dark:text-slate-200">
                      {formatToman(BigInt(selectedProject.invoiceTotalAmount || "0"))}
                    </strong>
                  </span>
                  <Link
                    href={`/projects/${selectedProject.id}`}
                    className="inline-flex items-center gap-1 font-semibold text-blue-600 hover:underline dark:text-blue-400"
                  >
                    <span>صفحه پروژه</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ) : selectedStation ? (
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {selectedStation.label}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {toPersianDigits(selectedStation.subtitle)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedStationKey(null)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                    aria-label="بستن جزئیات ایستگاه"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-2 text-xs dark:bg-slate-800/70">
                  <span>گلوگاه فعال:</span>
                  <span className="font-bold text-rose-600 dark:text-rose-400">
                    {toPersianDigits(selectedStation.bottleneckLabel)}
                  </span>
                </div>
                <div className="flex justify-end">
                  <Link href={selectedStation.href}>
                    <Button size="sm" variant="primary" className="h-7 text-xs">
                      <span>ورود به ماژول</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Button>
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>

      {/* Keyboard & Mobile Accessible Station + Project Quick Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 bg-slate-50/70 px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900/70">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 ml-1">
            ایستگاه‌های عملیات:
          </span>
          {stations.map((st) => (
            <button
              key={st.key}
              type="button"
              onClick={() =>
                setSelectedStationKey((prev) => (prev === st.key ? null : st.key))
              }
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                selectedStationKey === st.key
                  ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              )}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: st.accentHex }}
              />
              <span>{st.label}</span>
              <span className="font-bold">({toPersianDigits(st.total)})</span>
              {st.bottleneckCount > 0 && (
                <span className="rounded bg-rose-100 px-1 text-[10px] font-bold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                  {toPersianDigits(st.bottleneckCount)}!
                </span>
              )}
            </button>
          ))}
        </div>

        {visibleProjects.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 ml-1">
              فیلتر سریع پروژه:
            </span>
            <button
              type="button"
              onClick={() => onSelectProject(null)}
              className={cn(
                "rounded-lg px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                selectedProjectId === null
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300"
              )}
            >
              همه ({toPersianDigits(projects.length)})
            </button>
            {visibleProjects.slice(0, 5).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() =>
                  onSelectProject(selectedProjectId === p.id ? null : p.id)
                }
                className={cn(
                  "rounded-lg px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                  selectedProjectId === p.id
                    ? "bg-blue-600 text-white"
                    : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300"
                )}
              >
                {p.code}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
