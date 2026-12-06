"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { ScheduleStatus } from "@prisma/client";
import {
  AlertTriangle,
  Clock,
  Edit2,
  GripVertical,
  History,
  MapPin,
  Trash2,
} from "lucide-react";
import { PRIORITY_LABELS } from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import {
  archiveScheduleEventAction,
  moveScheduleEventAction,
} from "@/modules/schedule/actions";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Badge, Button } from "@/components/ui/primitives";
import type { DailyEventItem } from "./DailyOperationsWorkspace";

export interface DailyKanbanItem extends DailyEventItem {
  isOverdueCarryover: boolean;
}

export const DAILY_KANBAN_COLUMNS: {
  status: ScheduleStatus;
  title: string;
  color: string;
}[] = [
    { status: "PLANNED", title: "برنامه‌ریزی‌شده / در انتظار", color: "#f59e0b" },
    { status: "IN_PROGRESS", title: "در حال اجرا", color: "#2563eb" },
    { status: "COMPLETED", title: "انجام‌شده", color: "#10b981" },
    { status: "CANCELLED", title: "لغوشده", color: "#71717a" },
  ];

export function buildDailyKanbanItems(
  todayEvents: DailyEventItem[],
  overdueEvents: DailyEventItem[],
  includeOverdue: boolean
): DailyKanbanItem[] {
  const result: DailyKanbanItem[] = todayEvents.map((ev) => ({
    ...ev,
    isOverdueCarryover: false,
  }));

  if (includeOverdue) {
    const seen = new Set(result.map((e) => e.id));
    for (const ov of overdueEvents) {
      if (seen.has(ov.id)) continue;
      if (ov.status === "PLANNED" || ov.status === "IN_PROGRESS") {
        result.push({ ...ov, isOverdueCarryover: true });
        seen.add(ov.id);
      }
    }
  }

  return result.sort((a, b) => a.sortOrder - b.sortOrder);
}

function DailyKanbanCard({
  ev,
  isOverlay = false,
  onEdit,
}: {
  ev: DailyKanbanItem;
  isOverlay?: boolean;
  onEdit?: (ev: DailyEventItem) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: ev.id });

  const style = isOverlay
    ? undefined
    : {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.35 : 1,
      };

  const pr = PRIORITY_LABELS[ev.priority];

  return (
    <div
      ref={isOverlay ? undefined : setNodeRef}
      style={style}
      className={`group rounded-xl border bg-white p-3 shadow-2xs transition-shadow hover:shadow-sm dark:bg-slate-900 ${ev.hasConflict
        ? "border-rose-300 bg-rose-50/40 dark:border-rose-800 dark:bg-rose-950/20"
        : ev.isOverdueCarryover
          ? "border-amber-300 border-s-4 border-s-amber-500 dark:border-amber-800"
          : "border-slate-200 dark:border-slate-800"
        }`}
    >
      {ev.color && (
        <div
          className="mb-2 h-1 w-full rounded-full"
          style={{ backgroundColor: ev.color }}
        />
      )}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1">
            {ev.isOverdueCarryover && (
              <Badge className="text-[10px] gap-1 bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                <History className="h-3 w-3" />
                <span>عقب‌افتاده • {ev.eventDateDisplay}</span>
              </Badge>
            )}
            {ev.hasConflict && (
              <Badge className="text-[10px] gap-1 bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                <AlertTriangle className="h-3 w-3" />
                <span>تداخل</span>
              </Badge>
            )}
          </div>
          <Link
            href={`/schedule/${ev.id}`}
            className="block text-right text-sm font-semibold text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400 leading-5"
          >
            {ev.title}
          </Link>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {!isOverlay && onEdit && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-7 w-7 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
              aria-label="ویرایش برنامه"
              onClick={() => onEdit(ev)}
            >
              <Edit2 className="h-3.5 w-3.5" />
            </Button>
          )}
          {!isOverlay && (
            <ConfirmDialog
              triggerIcon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
              triggerAriaLabel="حذف برنامه"
              triggerVariant="ghost"
              triggerSize="icon"
              triggerClassName="h-7 w-7 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
              title="حذف برنامه"
              description={`آیا از حذف برنامه «${ev.title}» مطمئن هستید؟`}
              confirmLabel="حذف شود"
              onConfirm={() => archiveScheduleEventAction(ev.id)}
            />
          )}
          <button
            type="button"
            {...(isOverlay ? {} : attributes)}
            {...(isOverlay ? {} : listeners)}
            aria-label="جابه‌جایی کارت برنامه"
            className="cursor-grab rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing dark:hover:bg-slate-800 touch-none"
          >
            <GripVertical className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
        <Badge className={`text-[10px] ${pr.className}`}>{pr.label}</Badge>
        {ev.hasTime && (
          <Badge className="text-[11px] gap-1">
            <Clock className="h-3 w-3" />
            <span>
              {`${toPersianDigits(ev.startTime)} تا ${toPersianDigits(ev.endTime)}`}
            </span>
          </Badge>
        )}
        {ev.projectLabel && <span className="truncate">{ev.projectLabel}</span>}
      </div>

      {ev.location && (
        <p className="mt-1.5 flex items-center gap-1 text-[11px] text-slate-500 truncate">
          <MapPin className="h-3 w-3 shrink-0" />
          <span>{ev.location}</span>
        </p>
      )}

      {ev.assigneeNames.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1 pt-2 border-t border-slate-100 dark:border-slate-800">
          {ev.assigneeNames.map((name) => (
            <span
              key={name}
              className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              {name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function DailyKanbanColumn({
  status,
  title,
  color,
  items,
  onEdit,
}: {
  status: ScheduleStatus;
  title: string;
  color: string;
  items: DailyKanbanItem[];
  onEdit: (ev: DailyEventItem) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${status}` });

  return (
    <div
      ref={setNodeRef}
      className={`flex w-76 shrink-0 flex-col rounded-2xl border bg-slate-100/80 p-2.5 transition-colors dark:bg-slate-900/50 ${isOver
        ? "border-blue-500 bg-blue-50/40 dark:bg-blue-950/20"
        : "border-slate-200/80 dark:border-slate-800"
        }`}
    >
      <div className="mb-2.5 flex items-center justify-between px-1">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="h-2.5 w-2.5 rounded-full shrink-0"
            style={{ backgroundColor: color }}
          />
          <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
            {title}
          </h3>
        </div>
        <Badge className="text-[11px]">{toPersianDigits(items.length)}</Badge>
      </div>

      <SortableContext
        items={items.map((ev) => ev.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex-1 space-y-2 min-h-28">
          {items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400 dark:border-slate-700">
              برنامه‌ای در این ستون نیست
            </div>
          ) : (
            items.map((ev) => (
              <DailyKanbanCard key={ev.id} ev={ev} onEdit={onEdit} />
            ))
          )}
        </div>
      </SortableContext>
    </div>
  );
}

interface DailyKanbanBoardProps {
  todayEvents: DailyEventItem[];
  overdueEvents: DailyEventItem[];
  onEdit: (ev: DailyEventItem) => void;
}

export function DailyKanbanBoard({
  todayEvents,
  overdueEvents,
  onEdit,
}: DailyKanbanBoardProps) {
  const [showOverdue, setShowOverdue] = useState(true);
  const baseItems = useMemo(
    () => buildDailyKanbanItems(todayEvents, overdueEvents, showOverdue),
    [todayEvents, overdueEvents, showOverdue]
  );
  const [boardItems, setBoardItems] = useState<DailyKanbanItem[]>(baseItems);
  const [snapshotBeforeDrag, setSnapshotBeforeDrag] = useState<
    DailyKanbanItem[] | null
  >(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);

  useEffect(() => {
    setBoardItems(baseItems);
  }, [baseItems]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 5 },
    })
  );

  const itemsByColumn = useMemo(() => {
    const map = new Map<ScheduleStatus, DailyKanbanItem[]>();
    for (const col of DAILY_KANBAN_COLUMNS) map.set(col.status, []);
    for (const it of boardItems) {
      map.get(it.status)?.push(it);
    }
    return map;
  }, [boardItems]);

  const activeItem = useMemo(
    () => boardItems.find((i) => i.id === activeId) ?? null,
    [boardItems, activeId]
  );

  function resolveTargetStatus(overId: string): ScheduleStatus | null {
    if (overId.startsWith("col:")) {
      return overId.slice(4) as ScheduleStatus;
    }
    const overItem = boardItems.find((i) => i.id === overId);
    return overItem ? overItem.status : null;
  }

  function handleDragStart(event: DragStartEvent) {
    setMoveError(null);
    setSnapshotBeforeDrag(boardItems);
    setActiveId(String(event.active.id));
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over) return;

    const activeEventId = String(active.id);
    const overId = String(over.id);
    if (activeEventId === overId) return;

    const moving = boardItems.find((i) => i.id === activeEventId);
    if (!moving) return;

    const targetStatus = resolveTargetStatus(overId);
    if (!targetStatus || moving.status === targetStatus) return;

    setBoardItems((prev) =>
      prev.map((i) =>
        i.id === activeEventId ? { ...i, status: targetStatus } : i
      )
    );
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveId(null);

    if (!over) {
      if (snapshotBeforeDrag) setBoardItems(snapshotBeforeDrag);
      setSnapshotBeforeDrag(null);
      return;
    }

    const activeEventId = String(active.id);
    const overId = String(over.id);
    const targetStatus = resolveTargetStatus(overId);
    if (!targetStatus) {
      if (snapshotBeforeDrag) setBoardItems(snapshotBeforeDrag);
      setSnapshotBeforeDrag(null);
      return;
    }

    const colItems = boardItems.filter((i) => i.status === targetStatus);
    const oldIdx = colItems.findIndex((i) => i.id === activeEventId);
    let targetIndex = colItems.length - 1;
    if (!overId.startsWith("col:")) {
      const overIdx = colItems.findIndex((i) => i.id === overId);
      if (overIdx >= 0) targetIndex = overIdx;
    }

    let finalColItems = colItems;
    if (oldIdx >= 0 && oldIdx !== targetIndex) {
      finalColItems = arrayMove(colItems, oldIdx, targetIndex);
      const otherItems = boardItems.filter((i) => i.status !== targetStatus);
      setBoardItems([...otherItems, ...finalColItems]);
    }

    const res = await moveScheduleEventAction({
      eventId: activeEventId,
      targetStatus,
      orderedEventIds: finalColItems.map((i) => i.id),
    });

    if (!res.ok) {
      setMoveError(res.error);
      if (snapshotBeforeDrag) setBoardItems(snapshotBeforeDrag);
    }
    setSnapshotBeforeDrag(null);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
          <input
            type="checkbox"
            checked={showOverdue}
            onChange={(e) => setShowOverdue(e.target.checked)}
          />
          <span>
            نمایش عقب‌افتاده‌های انجام‌نشده (
            {toPersianDigits(overdueEvents.length)})
          </span>
        </label>

        <span className="text-xs text-slate-400">
          کارت‌ها را به بالا/پایین یا بین ستون‌ها بکشید تا اولویت و وضعیت برنامه تغییر کند
        </span>
      </div>

      {moveError && (
        <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {moveError}
        </div>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
      >
        <div className="flex gap-3 overflow-x-auto pb-3 items-start">
          {DAILY_KANBAN_COLUMNS.map((col) => (
            <DailyKanbanColumn
              key={col.status}
              status={col.status}
              title={col.title}
              color={col.color}
              items={itemsByColumn.get(col.status) ?? []}
              onEdit={onEdit}
            />
          ))}
        </div>

        <DragOverlay>
          {activeItem ? <DailyKanbanCard ev={activeItem} isOverlay /> : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
