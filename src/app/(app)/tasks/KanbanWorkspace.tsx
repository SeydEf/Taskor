"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useState } from "react";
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
import type { Priority } from "@prisma/client";
import {
  Calendar,
  Edit2,
  GripVertical,
  LayoutGrid,
  List,
  MapPin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { PRIORITY_LABELS } from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import { useLiveFilters } from "@/lib/use-live-filters";
import type { ActionState } from "@/modules/auth/actions";
import {
  archiveTaskAction,
  moveTaskAction,
  updateTaskStatusColumnAction,
} from "@/modules/tasks/actions";
import { JalaliDatePicker } from "@/components/jalali/JalaliDatePicker";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import {
  TaskFormModal,
  type LookupOption,
  type TaskStatusOption,
} from "@/components/shared/TaskFormModal";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { SearchableSelect } from "@/components/ui/SearchableSelect";

export interface KanbanTaskItem {
  id: string;
  title: string;
  statusId: string;
  priority: Priority;
  color: string | null;
  location: string | null;
  projectId: string;
  projectCode: string;
  projectName: string;
  deadlineLabel: string | null;
  isOverdue: boolean;
  assignees: { id: string; name: string }[];
}

export interface KanbanColumn {
  id: string;
  slug: string;
  name: string;
  color: string;
  sortOrder: number;
  isCompleted: boolean;
}

interface KanbanWorkspaceProps {
  columns: KanbanColumn[];
  initialTasks: KanbanTaskItem[];
  projects: LookupOption[];
  employees: LookupOption[];
  teams: LookupOption[];
  filters: {
    q: string;
    projectId: string;
    assigneeId: string;
    statusId: string;
    priority: string;
    deadlineFrom: string;
    deadlineTo: string;
    overdue: boolean;
    unassigned: boolean;
  };
}

function TaskCard({
  task,
  isOverlay = false,
}: {
  task: KanbanTaskItem;
  isOverlay?: boolean;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const style = isOverlay
    ? undefined
    : {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.35 : 1,
      };

  const pr = PRIORITY_LABELS[task.priority];

  return (
    <div
      ref={isOverlay ? undefined : setNodeRef}
      style={style}
      className="group rounded-xl border border-slate-200 bg-white p-3 shadow-2xs transition-shadow hover:shadow-sm dark:border-slate-800 dark:bg-slate-900"
    >
      {task.color && (
        <div
          className="mb-2 h-1 w-full rounded-full"
          style={{ backgroundColor: task.color }}
        />
      )}

      <div className="flex items-start justify-between gap-2">
        <Link
          href={`/tasks/${task.id}`}
          className="text-sm font-semibold text-slate-900 hover:text-blue-600 dark:text-white dark:hover:text-blue-400 leading-5"
        >
          {task.title}
        </Link>
        <div className="flex items-center gap-0.5 shrink-0">
          {!isOverlay && (
            <ConfirmDialog
              triggerIcon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
              triggerAriaLabel="حذف تسک"
              triggerVariant="ghost"
              triggerSize="icon"
              triggerClassName="h-7 w-7 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
              title="حذف تسک"
              description={`آیا از حذف تسک «${task.title}» مطمئن هستید؟ (به سطل زباله منتقل می‌شود)`}
              confirmLabel="حذف شود"
              onConfirm={() => archiveTaskAction(task.id, false)}
            />
          )}
          <button
            type="button"
            {...(isOverlay ? {} : attributes)}
            {...(isOverlay ? {} : listeners)}
            aria-label="جابه‌جایی کارت"
            className="shrink-0 cursor-grab rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing dark:hover:bg-slate-800 touch-none"
          >
            <GripVertical className="h-4 w-4" />
          </button>
        </div>
      </div>

      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
        {task.projectName} ({task.projectCode})
      </p>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Badge className={`text-[11px] ${pr.className}`}>{pr.label}</Badge>
        {task.deadlineLabel && (
          <Badge
            className={`text-[11px] gap-1 ${
              task.isOverdue
                ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                : ""
            }`}
          >
            <Calendar className="h-3 w-3" />
            <span>{task.deadlineLabel}</span>
          </Badge>
        )}
      </div>

      {task.location && (
        <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-500 truncate">
          <MapPin className="h-3 w-3 shrink-0" />
          <span>{task.location}</span>
        </p>
      )}

      {task.assignees.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1 pt-2 border-t border-slate-100 dark:border-slate-800">
          {task.assignees.map((a) => (
            <span
              key={a.id}
              className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300"
            >
              {a.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function DroppableColumn({
  column,
  tasks,
  onEditColumn,
}: {
  column: KanbanColumn;
  tasks: KanbanTaskItem[];
  onEditColumn: (col: KanbanColumn) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${column.id}` });

  return (
    <div
      ref={setNodeRef}
      className={`flex w-76 shrink-0 flex-col rounded-2xl border bg-slate-100/80 p-2.5 transition-colors dark:bg-slate-900/50 ${
        isOver
          ? "border-blue-500 bg-blue-50/40 dark:bg-blue-950/20"
          : "border-slate-200/80 dark:border-slate-800"
      }`}
    >
      <div className="mb-2.5 flex items-center justify-between px-1">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="h-2.5 w-2.5 rounded-full shrink-0"
            style={{ backgroundColor: column.color }}
          />
          <h2 className="truncate text-sm font-bold text-slate-900 dark:text-white">
            {column.name}
          </h2>
          <Badge className="text-[11px]">{toPersianDigits(tasks.length)}</Badge>
        </div>
        <button
          type="button"
          onClick={() => onEditColumn(column)}
          className="rounded p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600 dark:hover:bg-slate-800"
          title="ویرایش ستون"
          aria-label={`ویرایش ستون ${column.name}`}
        >
          <Edit2 className="h-3.5 w-3.5" />
        </button>
      </div>

      <SortableContext
        items={tasks.map((t) => t.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex-1 space-y-2 min-h-24">
          {tasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-400 dark:border-slate-700">
              تسکی در این ستون نیست
            </div>
          ) : (
            tasks.map((t) => <TaskCard key={t.id} task={t} />)
          )}
        </div>
      </SortableContext>
    </div>
  );
}

const INITIAL_COL_STATE: ActionState = {};

export function KanbanWorkspace({
  columns,
  initialTasks,
  projects,
  employees,
  teams,
  filters,
}: KanbanWorkspaceProps) {
  const [tasks, setTasks] = useState<KanbanTaskItem[]>(initialTasks);
  const [snapshotBeforeDrag, setSnapshotBeforeDrag] = useState<
    KanbanTaskItem[] | null
  >(null);
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [view, setView] = useState<"board" | "list">("board");
  const [createOpen, setCreateOpen] = useState(false);
  const [editingCol, setEditingCol] = useState<KanbanColumn | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);

  const [colState, colAction, colPending] = useActionState(
    updateTaskStatusColumnAction,
    INITIAL_COL_STATE
  );

  const liveFilters = useLiveFilters({
    basePath: "/tasks",
    initialFilters: filters,
    defaults: { priority: "ALL", overdue: false, unassigned: false },
  });

  useEffect(() => {
    setTasks(initialTasks);
  }, [initialTasks]);

  useEffect(() => {
    if (colState.success) {
      setEditingCol(null);
    }
  }, [colState]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 5 },
    })
  );

  const tasksByColumn = useMemo(() => {
    const map = new Map<string, KanbanTaskItem[]>();
    for (const col of columns) map.set(col.id, []);
    for (const t of tasks) {
      const list = map.get(t.statusId);
      if (list) list.push(t);
    }
    return map;
  }, [columns, tasks]);

  const activeTask = useMemo(
    () => tasks.find((t) => t.id === activeTaskId) ?? null,
    [tasks, activeTaskId]
  );

  const statusOptions: TaskStatusOption[] = columns.map((c) => ({
    id: c.id,
    name: c.name,
    color: c.color,
  }));

  function resolveTargetColumnId(overId: string): string | null {
    if (overId.startsWith("col:")) {
      return overId.slice(4);
    }
    const overTask = tasks.find((t) => t.id === overId);
    return overTask ? overTask.statusId : null;
  }

  function handleDragStart(event: DragStartEvent) {
    setMoveError(null);
    setSnapshotBeforeDrag(tasks);
    setActiveTaskId(String(event.active.id));
  }

  function handleDragOver(event: DragOverEvent) {
    const { active, over } = event;
    if (!over) return;

    const activeId = String(active.id);
    const overId = String(over.id);
    if (activeId === overId) return;

    const activeItem = tasks.find((t) => t.id === activeId);
    if (!activeItem) return;

    const targetColId = resolveTargetColumnId(overId);
    if (!targetColId || activeItem.statusId === targetColId) return;

    setTasks((prev) =>
      prev.map((t) =>
        t.id === activeId ? { ...t, statusId: targetColId } : t
      )
    );
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveTaskId(null);

    if (!over) {
      if (snapshotBeforeDrag) setTasks(snapshotBeforeDrag);
      setSnapshotBeforeDrag(null);
      return;
    }

    const activeId = String(active.id);
    const overId = String(over.id);
    const targetColId = resolveTargetColumnId(overId);
    if (!targetColId) {
      if (snapshotBeforeDrag) setTasks(snapshotBeforeDrag);
      setSnapshotBeforeDrag(null);
      return;
    }

    const colTasks = tasks.filter((t) => t.statusId === targetColId);
    const oldIdx = colTasks.findIndex((t) => t.id === activeId);
    let targetIndex = colTasks.length - 1;
    if (!overId.startsWith("col:")) {
      const overIdx = colTasks.findIndex((t) => t.id === overId);
      if (overIdx >= 0) targetIndex = overIdx;
    }

    if (oldIdx >= 0 && oldIdx !== targetIndex) {
      const reordered = arrayMove(colTasks, oldIdx, targetIndex);
      const otherTasks = tasks.filter((t) => t.statusId !== targetColId);
      setTasks([...otherTasks, ...reordered]);
    }

    const result = await moveTaskAction({
      taskId: activeId,
      targetStatusId: targetColId,
      targetIndex: Math.max(0, targetIndex),
    });

    if (!result.ok) {
      setMoveError(result.error);
      if (snapshotBeforeDrag) setTasks(snapshotBeforeDrag);
    }
    setSnapshotBeforeDrag(null);
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            وظایف و برد کانبان
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            برای تغییر وضعیت یا اولویت کارت‌ها، آن‌ها را بکشید و رها کنید
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setView("board")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                view === "board"
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>کانبان</span>
            </button>
            <button
              type="button"
              onClick={() => setView("list")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                view === "list"
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>فهرست</span>
            </button>
          </div>

          <Button type="button" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>ثبت تسک</span>
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            liveFilters.applyNow();
          }}
          className="space-y-2"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                name="q"
                value={liveFilters.values.q}
                onChange={(e) => liveFilters.setDebounced("q", e.target.value)}
                placeholder="جست‌وجوی تسک یا محل..."
                className="ps-9"
              />
            </div>
            <SearchableSelect
              name="projectId"
              options={projects}
              value={liveFilters.values.projectId}
              emptyLabel="همه پروژه‌ها"
              placeholder="جست‌وجوی پروژه..."
              onChange={(val) => liveFilters.setImmediate("projectId", val)}
            />
            <Select
              name="assigneeId"
              value={liveFilters.values.assigneeId}
              onChange={(e) =>
                liveFilters.setImmediate("assigneeId", e.target.value)
              }
            >
              <option value="">همه مسئولان</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.label}
                </option>
              ))}
            </Select>
            <Select
              name="statusId"
              value={liveFilters.values.statusId}
              onChange={(e) =>
                liveFilters.setImmediate("statusId", e.target.value)
              }
            >
              <option value="">همه وضعیت‌ها</option>
              {columns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select
              name="priority"
              value={liveFilters.values.priority}
              onChange={(e) =>
                liveFilters.setImmediate("priority", e.target.value)
              }
            >
              <option value="ALL">همه اولویت‌ها</option>
              {Object.entries(PRIORITY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="w-40">
                <JalaliDatePicker
                  name="deadlineFrom"
                  value={liveFilters.values.deadlineFrom}
                  onChange={(v) => liveFilters.setImmediate("deadlineFrom", v)}
                  placeholder="از سررسید..."
                />
              </div>
              <div className="w-40">
                <JalaliDatePicker
                  name="deadlineTo"
                  value={liveFilters.values.deadlineTo}
                  onChange={(v) => liveFilters.setImmediate("deadlineTo", v)}
                  placeholder="تا سررسید..."
                />
              </div>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  name="overdue"
                  checked={liveFilters.values.overdue}
                  onChange={(e) =>
                    liveFilters.setImmediate("overdue", e.target.checked)
                  }
                />
                <span>فقط عقب‌افتاده</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  name="unassigned"
                  checked={liveFilters.values.unassigned}
                  onChange={(e) =>
                    liveFilters.setImmediate("unassigned", e.target.checked)
                  }
                />
                <span>بدون مسئول</span>
              </label>
            </div>

            {liveFilters.hasActiveFilters && (
              <button
                type="button"
                onClick={liveFilters.clearFilters}
                className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
              >
                پاک‌کردن فیلترها
              </button>
            )}
          </div>
        </form>
      </Card>

      {moveError && (
        <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
          {moveError}
        </div>
      )}

      {view === "board" ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div className="flex gap-3 overflow-x-auto pb-4 items-start">
            {columns.map((col) => (
              <DroppableColumn
                key={col.id}
                column={col}
                tasks={tasksByColumn.get(col.id) ?? []}
                onEditColumn={setEditingCol}
              />
            ))}
          </div>

          <DragOverlay>
            {activeTask ? <TaskCard task={activeTask} isOverlay /> : null}
          </DragOverlay>
        </DndContext>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="border-b border-slate-200 bg-slate-50/70 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900/60">
              <tr>
                <th className="px-4 py-3 font-medium">عنوان</th>
                <th className="px-4 py-3 font-medium">پروژه</th>
                <th className="px-4 py-3 font-medium">وضعیت</th>
                <th className="px-4 py-3 font-medium">اولویت</th>
                <th className="px-4 py-3 font-medium">مسئولان</th>
                <th className="px-4 py-3 font-medium">سررسید</th>
                <th className="px-4 py-3 font-medium">حذف</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {tasks.map((t) => {
                const col = columns.find((c) => c.id === t.statusId);
                const pr = PRIORITY_LABELS[t.priority];
                return (
                  <tr
                    key={t.id}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-4 py-3 font-semibold">
                      <Link
                        href={`/tasks/${t.id}`}
                        className="hover:text-blue-600 dark:hover:text-blue-400"
                      >
                        {t.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {t.projectName}
                    </td>
                    <td className="px-4 py-3">
                      <Badge>{col?.name ?? "—"}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={pr.className}>{pr.label}</Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {t.assignees.length > 0
                        ? t.assignees.map((a) => a.name).join("، ")
                        : "بدون مسئول"}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span
                        className={
                          t.isOverdue
                            ? "text-rose-600 font-medium"
                            : "text-slate-500"
                        }
                      >
                        {t.deadlineLabel ?? "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <ConfirmDialog
                        triggerIcon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
                        triggerAriaLabel="حذف تسک"
                        triggerVariant="ghost"
                        triggerSize="icon"
                        triggerClassName="h-8 w-8"
                        title="حذف تسک"
                        description={`آیا از حذف تسک «${t.title}» مطمئن هستید؟`}
                        confirmLabel="حذف شود"
                        onConfirm={() => archiveTaskAction(t.id, false)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      <TaskFormModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        projects={projects}
        employees={employees}
        teams={teams}
        statuses={statusOptions}
      />

      {/* Edit Column Modal */}
      {editingCol && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setEditingCol(null)}
          />
          <div className="relative w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                ویرایش ستون کانبان
              </h3>
              <button
                type="button"
                onClick={() => setEditingCol(null)}
                className="text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form action={colAction} className="space-y-3">
              <input type="hidden" name="id" value={editingCol.id} />
              <div className="space-y-1">
                <label className="text-xs font-medium">نام ستون</label>
                <Input name="name" required defaultValue={editingCol.name} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">رنگ نشانگر</label>
                <Input
                  name="color"
                  type="color"
                  defaultValue={editingCol.color}
                  className="h-10 p-1"
                />
              </div>
              {colState.error && (
                <p className="text-xs text-rose-600">{colState.error}</p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingCol(null)}
                >
                  انصراف
                </Button>
                <Button type="submit" size="sm" disabled={colPending}>
                  ذخیره
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
