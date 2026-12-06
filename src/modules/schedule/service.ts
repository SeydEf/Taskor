import type { Prisma, ScheduleEvent, ScheduleStatus } from "@prisma/client";
import { db } from "@/lib/db";
import {
  addTehranDays,
  formatJalaliAscii,
  formatJalaliDate,
  formatTehranTime,
  getTehranDayBounds,
  getTehranWeekday,
  parseJalaliToUtc,
} from "@/lib/jalali";
import { logActivity } from "@/modules/activity/service";
import {
  detectScheduleConflicts,
  findConflictsInMemory,
  type ScheduleConflict,
} from "@/modules/capacity/overlap";
import type {
  MoveScheduleEventInput,
  ScheduleEventInput,
} from "./validators";

function buildScheduleSnapshot(ev: ScheduleEvent, assigneeIds: string[]) {
  return {
    id: ev.id,
    title: ev.title,
    description: ev.description,
    projectId: ev.projectId,
    teamId: ev.teamId,
    location: ev.location,
    eventDateJalali: formatJalaliAscii(ev.eventDate),
    hasTime: Boolean(ev.startAt && ev.endAt),
    startTime: ev.startAt ? formatTehranTime(ev.startAt) : "",
    endTime: ev.endAt ? formatTehranTime(ev.endAt) : "",
    status: ev.status,
    priority: ev.priority,
    color: ev.color,
    assigneeIds: [...assigneeIds].sort(),
    overrideConflictNote: ev.overrideConflictNote,
  };
}

export interface ScheduleFilters {
  employeeId?: string;
  teamId?: string;
  projectId?: string;
}

function buildScheduleFilterWhere(filters: ScheduleFilters): Prisma.ScheduleEventWhereInput {
  return {
    archivedAt: null,
    ...(filters.projectId ? { projectId: filters.projectId } : {}),
    ...(filters.teamId ? { teamId: filters.teamId } : {}),
    ...(filters.employeeId
      ? { assignees: { some: { employeeId: filters.employeeId } } }
      : {}),
  };
}

export async function getDailyOperationsData(
  jalaliDateStr?: string,
  filters: ScheduleFilters = {}
) {
  const anchor = jalaliDateStr
    ? (parseJalaliToUtc(jalaliDateStr, "12:00") ?? new Date())
    : new Date();
  const { start: dayStart, end: dayEnd } = getTehranDayBounds(anchor);
  const currentJalali = formatJalaliAscii(dayStart);
  const prevJalali = formatJalaliAscii(addTehranDays(dayStart, -1));
  const nextJalali = formatJalaliAscii(addTehranDays(dayStart, 1));
  const todayJalali = formatJalaliAscii(new Date());

  const commonWhere = buildScheduleFilterWhere(filters);
  const eventInclude = {
    project: { select: { id: true, code: true, name: true } },
    team: { select: { id: true, name: true } },
    assignees: {
      include: {
        employee: { select: { id: true, firstName: true, lastName: true } },
      },
    },
  } satisfies Prisma.ScheduleEventInclude;

  const [todayEvents, overdueEvents] = await Promise.all([
    db.scheduleEvent.findMany({
      where: {
        ...commonWhere,
        eventDate: { gte: dayStart, lte: dayEnd },
      },
      orderBy: [{ startAt: "asc" }, { createdAt: "asc" }],
      include: eventInclude,
    }),
    db.scheduleEvent.findMany({
      where: {
        ...commonWhere,
        eventDate: { lt: dayStart },
        status: { in: ["PLANNED", "IN_PROGRESS"] },
      },
      orderBy: [{ eventDate: "desc" }, { startAt: "asc" }],
      take: 25,
      include: eventInclude,
    }),
  ]);

  const timedEvents = todayEvents.filter(
    (e): e is typeof e & { startAt: Date; endAt: Date } =>
      e.startAt !== null && e.endAt !== null
  );
  const untimedEvents = todayEvents.filter(
    (e) => e.startAt === null || e.endAt === null
  );

  // Detect any overlapping pairs among today's active timed events
  const conflictingEventIds = new Set<string>();
  const activeTimed = timedEvents.filter((e) => e.status !== "CANCELLED");
  for (const ev of activeTimed) {
    const conflicts = findConflictsInMemory(
      {
        excludeEventId: ev.id,
        startAt: ev.startAt,
        endAt: ev.endAt,
        employeeIds: ev.assignees.map((a) => a.employeeId),
      },
      activeTimed
    );
    if (conflicts.length > 0) {
      conflictingEventIds.add(ev.id);
      for (const c of conflicts) conflictingEventIds.add(c.conflictingEventId);
    }
  }

  return {
    anchorDate: dayStart,
    currentJalali,
    prevJalali,
    nextJalali,
    todayJalali,
    timedEvents,
    untimedEvents,
    overdueEvents,
    conflictingEventIds: Array.from(conflictingEventIds),
  };
}

export async function getCalendarData(
  view: "day" | "week" | "month",
  jalaliAnchor?: string,
  filters: ScheduleFilters = {}
) {
  const anchor = jalaliAnchor
    ? (parseJalaliToUtc(jalaliAnchor, "12:00") ?? new Date())
    : new Date();
  const { start: anchorStart } = getTehranDayBounds(anchor);

  let rangeDays: Date[] = [];
  if (view === "day") {
    rangeDays = [anchorStart];
  } else if (view === "week") {
    // Persian week starts on Saturday (JS getDay() === 6)
    const jsDay = getTehranWeekday(anchorStart);
    const offsetFromSaturday = (jsDay + 1) % 7;
    const weekStart = addTehranDays(anchorStart, -offsetFromSaturday);
    rangeDays = Array.from({ length: 7 }, (_, i) => addTehranDays(weekStart, i));
  } else {
    // Jalali month: find 1st of month via Jalali year/month string
    const [jy, jm] = formatJalaliAscii(anchorStart, "yyyy/MM").split("/");
    const monthStart = parseJalaliToUtc(`${jy}/${jm}/01`, "00:00")!;
    rangeDays = [];
    for (let i = 0; i < 31; i++) {
      const candidate = addTehranDays(monthStart, i);
      if (formatJalaliAscii(candidate, "yyyy/MM") !== `${jy}/${jm}`) break;
      rangeDays.push(candidate);
    }
  }

  const rangeStart = rangeDays[0];
  const { end: rangeEnd } = getTehranDayBounds(rangeDays[rangeDays.length - 1]);

  const events = await db.scheduleEvent.findMany({
    where: {
      ...buildScheduleFilterWhere(filters),
      eventDate: { gte: rangeStart, lte: rangeEnd },
    },
    orderBy: [{ eventDate: "asc" }, { startAt: "asc" }],
    include: {
      project: { select: { id: true, code: true, name: true } },
      assignees: {
        include: {
          employee: { select: { id: true, firstName: true, lastName: true } },
        },
      },
    },
  });

  const byDay = new Map<string, typeof events>();
  for (const ev of events) {
    const key = formatJalaliAscii(ev.eventDate);
    const list = byDay.get(key) ?? [];
    list.push(ev);
    byDay.set(key, list);
  }

  const prevAnchor =
    view === "day"
      ? formatJalaliAscii(addTehranDays(anchorStart, -1))
      : view === "week"
        ? formatJalaliAscii(addTehranDays(rangeStart, -7))
        : formatJalaliAscii(addTehranDays(rangeStart, -15));
  const nextAnchor =
    view === "day"
      ? formatJalaliAscii(addTehranDays(anchorStart, 1))
      : view === "week"
        ? formatJalaliAscii(addTehranDays(rangeStart, 7))
        : formatJalaliAscii(addTehranDays(rangeDays[rangeDays.length - 1], 1));

  return {
    view,
    currentJalali: formatJalaliAscii(anchorStart),
    todayJalali: formatJalaliAscii(new Date()),
    prevAnchor,
    nextAnchor,
    days: rangeDays.map((d) => {
      const jalaliKey = formatJalaliAscii(d);
      return {
        jalaliKey,
        jalaliDisplay: formatJalaliDate(d),
        weekdayShort: formatJalaliDate(d, "EEEE"),
        events: byDay.get(jalaliKey) ?? [],
      };
    }),
  };
}

export type SaveScheduleResult =
  | { ok: true; eventId: string }
  | { ok: false; requiresOverride: true; conflicts: ScheduleConflict[] }
  | { ok: false; requiresOverride?: false; error: string };

export async function saveScheduleEvent(
  actorId: string,
  input: ScheduleEventInput,
  existingId?: string
): Promise<SaveScheduleResult> {
  const eventDate = parseJalaliToUtc(input.eventDate, "00:00");
  if (!eventDate) {
    return { ok: false, error: "تاریخ برنامه نامعتبر است." };
  }

  const startAt =
    input.hasTime && input.startTime
      ? parseJalaliToUtc(input.eventDate, input.startTime)
      : null;
  const endAt =
    input.hasTime && input.endTime
      ? parseJalaliToUtc(input.eventDate, input.endTime)
      : null;

  return db.$transaction(async (tx) => {
    const conflicts =
      input.status === "CANCELLED"
        ? []
        : await detectScheduleConflicts(tx, {
          excludeEventId: existingId,
          startAt,
          endAt,
          employeeIds: input.assigneeIds,
        });

    if (conflicts.length > 0 && !input.confirmConflictOverride) {
      return { ok: false, requiresOverride: true, conflicts };
    }

    const data = {
      title: input.title,
      description: input.description || null,
      projectId: input.projectId || null,
      teamId: input.teamId || null,
      location: input.location || null,
      eventDate,
      startAt,
      endAt,
      status: input.status,
      priority: input.priority,
      color: input.color || null,
      overrideConflictNote:
        conflicts.length > 0
          ? input.overrideConflictNote || "تایید تداخل توسط مدیر"
          : null,
    };

    if (existingId) {
      const existing = await tx.scheduleEvent.findUnique({
        where: { id: existingId },
        include: { assignees: true },
      });
      if (!existing || existing.archivedAt) {
        return { ok: false, error: "برنامه مورد نظر یافت نشد." };
      }

      await tx.eventAssignee.deleteMany({ where: { eventId: existingId } });
      const updated = await tx.scheduleEvent.update({
        where: { id: existingId },
        data: {
          ...data,
          assignees: {
            create: input.assigneeIds.map((employeeId) => ({ employeeId })),
          },
        },
      });

      await logActivity(tx, {
        actorId,
        entityType: "SCHEDULE_EVENT",
        entityId: updated.id,
        action: conflicts.length > 0 ? "UPDATED_WITH_CONFLICT" : "UPDATED",
        description: `ویرایش برنامه اجرایی: ${updated.title}`,
        oldData: buildScheduleSnapshot(
          existing,
          existing.assignees.map((a) => a.employeeId)
        ),
        newData: buildScheduleSnapshot(updated, input.assigneeIds),
      });

      return { ok: true, eventId: updated.id };
    }

    const maxRow = await tx.scheduleEvent.aggregate({
      where: { status: input.status, archivedAt: null },
      _max: { sortOrder: true },
    });
    const nextSortOrder = (maxRow._max.sortOrder ?? -1) + 1;

    const created = await tx.scheduleEvent.create({
      data: {
        ...data,
        sortOrder: nextSortOrder,
        assignees: {
          create: input.assigneeIds.map((employeeId) => ({ employeeId })),
        },
      },
    });

    await logActivity(tx, {
      actorId,
      entityType: "SCHEDULE_EVENT",
      entityId: created.id,
      action: conflicts.length > 0 ? "CREATED_WITH_CONFLICT" : "CREATED",
      description:
        conflicts.length > 0
          ? `ثبت برنامه با عبور از تداخل زمانی: ${created.title}`
          : `ثبت برنامه اجرایی جدید: ${created.title}`,
      newData: buildScheduleSnapshot(created, input.assigneeIds),
    });

    return { ok: true, eventId: created.id };
  });
}

export async function rescheduleEventHour(
  actorId: string,
  eventId: string,
  newStartHour: number,
  confirmOverride = false
): Promise<SaveScheduleResult> {
  return db.$transaction(async (tx) => {
    const ev = await tx.scheduleEvent.findUnique({
      where: { id: eventId },
      include: { assignees: true },
    });
    if (!ev || ev.archivedAt) {
      return { ok: false, error: "برنامه یافت نشد." };
    }

    const jalaliDay = formatJalaliAscii(ev.eventDate);
    const durationMs =
      ev.startAt && ev.endAt
        ? Math.max(30 * 60_000, ev.endAt.getTime() - ev.startAt.getTime())
        : 60 * 60_000;

    const hh = String(Math.max(0, Math.min(23, newStartHour))).padStart(2, "0");
    const newStart = parseJalaliToUtc(jalaliDay, `${hh}:00`)!;
    const { end: dayEnd } = getTehranDayBounds(ev.eventDate);
    const clampedEnd = new Date(
      Math.min(newStart.getTime() + durationMs, dayEnd.getTime())
    );

    const conflicts =
      ev.status === "CANCELLED"
        ? []
        : await detectScheduleConflicts(tx, {
          excludeEventId: ev.id,
          startAt: newStart,
          endAt: clampedEnd,
          employeeIds: ev.assignees.map((a) => a.employeeId),
        });

    if (conflicts.length > 0 && !confirmOverride) {
      return { ok: false, requiresOverride: true, conflicts };
    }

    const updated = await tx.scheduleEvent.update({
      where: { id: ev.id },
      data: {
        startAt: newStart,
        endAt: clampedEnd,
        overrideConflictNote:
          conflicts.length > 0 ? "جابه‌جایی با تایید تداخل" : null,
      },
    });

    const evAssignees = ev.assignees.map((a) => a.employeeId);
    await logActivity(tx, {
      actorId,
      entityType: "SCHEDULE_EVENT",
      entityId: ev.id,
      action: "RESCHEDULED",
      description: `تغییر ساعت برنامه «${ev.title}» به ${formatTehranTime(newStart)} تا ${formatTehranTime(clampedEnd)}`,
      oldData: buildScheduleSnapshot(ev, evAssignees),
      newData: buildScheduleSnapshot(updated, evAssignees),
    });

    return { ok: true, eventId: ev.id };
  });
}

export async function updateScheduleStatus(
  actorId: string,
  eventId: string,
  status: ScheduleStatus
) {
  return db.$transaction(async (tx) => {
    const existing = await tx.scheduleEvent.findUnique({
      where: { id: eventId },
      include: { assignees: true },
    });
    if (!existing || existing.archivedAt) {
      throw new Error("برنامه یافت نشد.");
    }

    const updated = await tx.scheduleEvent.update({
      where: { id: eventId },
      data: { status },
    });

    const assigneeIds = existing.assignees.map((a) => a.employeeId);
    await logActivity(tx, {
      actorId,
      entityType: "SCHEDULE_EVENT",
      entityId: updated.id,
      action: "STATUS_CHANGED",
      description: `تغییر وضعیت برنامه «${updated.title}»`,
      oldData: buildScheduleSnapshot(existing, assigneeIds),
      newData: buildScheduleSnapshot(updated, assigneeIds),
    });

    return updated;
  });
}

export async function moveScheduleEvent(
  actorId: string,
  input: MoveScheduleEventInput
) {
  return db.$transaction(async (tx) => {
    const ev = await tx.scheduleEvent.findUnique({
      where: { id: input.eventId },
      include: { assignees: true },
    });
    if (!ev || ev.archivedAt) {
      throw new Error("برنامه مورد نظر یافت نشد.");
    }

    const orderedIds = input.orderedEventIds.includes(ev.id)
      ? input.orderedEventIds
      : [...input.orderedEventIds, ev.id];

    const existingRows = await tx.scheduleEvent.findMany({
      where: { id: { in: orderedIds }, archivedAt: null },
      select: { id: true, sortOrder: true },
    });
    const rowMap = new Map(existingRows.map((r) => [r.id, r.sortOrder]));

    const statusChanged = ev.status !== input.targetStatus;
    let movedEv = ev;
    for (let idx = 0; idx < orderedIds.length; idx++) {
      const id = orderedIds[idx];
      if (id === ev.id) {
        movedEv = await tx.scheduleEvent.update({
          where: { id },
          data: { status: input.targetStatus, sortOrder: idx },
          include: { assignees: true },
        });
      } else {
        const currentOrder = rowMap.get(id);
        if (currentOrder !== undefined && currentOrder !== idx) {
          await tx.scheduleEvent.update({
            where: { id },
            data: { sortOrder: idx },
          });
        }
      }
    }

    const targetIndex = orderedIds.indexOf(ev.id);
    const evAssignees = ev.assignees.map((a) => a.employeeId);
    await logActivity(tx, {
      actorId,
      entityType: "SCHEDULE_EVENT",
      entityId: ev.id,
      action: statusChanged ? "KANBAN_MOVED" : "KANBAN_REORDERED",
      description: statusChanged
        ? `جابه‌جایی برنامه «${ev.title}» در کانبان روزانه`
        : `تغییر اولویت ترتیب برنامه «${ev.title}» در کانبان روزانه`,
      oldData: { ...buildScheduleSnapshot(ev, evAssignees), sortOrder: ev.sortOrder },
      newData: {
        ...buildScheduleSnapshot(movedEv, evAssignees),
        sortOrder: targetIndex,
      },
    });
  });
}

export async function archiveScheduleEvent(actorId: string, eventId: string) {
  return db.$transaction(async (tx) => {
    const existing = await tx.scheduleEvent.findUnique({
      where: { id: eventId },
      include: { assignees: true },
    });
    if (!existing || existing.archivedAt) {
      throw new Error("برنامه یافت نشد.");
    }

    const updated = await tx.scheduleEvent.update({
      where: { id: eventId },
      data: { archivedAt: new Date() },
    });

    await logActivity(tx, {
      actorId,
      entityType: "SCHEDULE_EVENT",
      entityId: updated.id,
      action: "ARCHIVED",
      description: `بایگانی برنامه: ${updated.title}`,
      oldData: buildScheduleSnapshot(
        existing,
        existing.assignees.map((a) => a.employeeId)
      ),
    });

    return updated;
  });
}

export async function getScheduleEventDetail(id: string) {
  const event = await db.scheduleEvent.findFirst({
    where: { id, archivedAt: null },
    include: {
      project: { select: { id: true, code: true, name: true } },
      team: { select: { id: true, name: true } },
      assignees: {
        include: {
          employee: {
            select: { id: true, firstName: true, lastName: true, jobTitle: true },
          },
        },
      },
    },
  });

  if (!event) return null;

  const [attachments, activities, conflicts] = await Promise.all([
    db.attachment.findMany({
      where: { entityType: "SCHEDULE_EVENT", entityId: id },
      orderBy: { createdAt: "desc" },
    }),
    db.activityLog.findMany({
      where: { entityType: "SCHEDULE_EVENT", entityId: id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { actor: { select: { fullName: true } } },
    }),
    event.status !== "CANCELLED" && event.startAt && event.endAt
      ? detectScheduleConflicts(db, {
        excludeEventId: event.id,
        startAt: event.startAt,
        endAt: event.endAt,
        employeeIds: event.assignees.map((a) => a.employeeId),
      })
      : Promise.resolve([]),
  ]);

  return { event, attachments, activities, conflicts };
}
