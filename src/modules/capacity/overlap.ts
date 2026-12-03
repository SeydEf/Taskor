import type { Prisma, PrismaClient } from "@prisma/client";

type DbClient = PrismaClient | Prisma.TransactionClient;

export interface ScheduleConflict {
  employeeId: string;
  employeeName: string;
  conflictingEventId: string;
  conflictingTitle: string;
  startAt: Date;
  endAt: Date;
}

export interface ConflictCandidate {
  excludeEventId?: string;
  startAt: Date | null;
  endAt: Date | null;
  employeeIds: string[];
}

export interface ExistingTimedEvent {
  id: string;
  title: string;
  startAt: Date;
  endAt: Date;
  assignees: {
    employeeId: string;
    employee: { firstName: string; lastName: string };
  }[];
}

export function intervalsOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date
): boolean {
  return aStart.getTime() < bEnd.getTime() && bStart.getTime() < aEnd.getTime();
}

export function findConflictsInMemory(
  candidate: ConflictCandidate,
  existingEvents: ExistingTimedEvent[]
): ScheduleConflict[] {
  if (
    !candidate.startAt ||
    !candidate.endAt ||
    candidate.employeeIds.length === 0
  ) {
    return [];
  }

  const targetIds = new Set(candidate.employeeIds);
  const conflicts: ScheduleConflict[] = [];

  for (const ev of existingEvents) {
    if (candidate.excludeEventId && ev.id === candidate.excludeEventId) {
      continue;
    }
    if (!intervalsOverlap(candidate.startAt, candidate.endAt, ev.startAt, ev.endAt)) {
      continue;
    }
    for (const a of ev.assignees) {
      if (targetIds.has(a.employeeId)) {
        conflicts.push({
          employeeId: a.employeeId,
          employeeName: `${a.employee.firstName} ${a.employee.lastName}`,
          conflictingEventId: ev.id,
          conflictingTitle: ev.title,
          startAt: ev.startAt,
          endAt: ev.endAt,
        });
      }
    }
  }

  return conflicts;
}

export async function detectScheduleConflicts(
  tx: DbClient,
  candidate: ConflictCandidate
): Promise<ScheduleConflict[]> {
  if (
    !candidate.startAt ||
    !candidate.endAt ||
    candidate.employeeIds.length === 0
  ) {
    return [];
  }

  const existing = await tx.scheduleEvent.findMany({
    where: {
      archivedAt: null,
      status: { not: "CANCELLED" },
      ...(candidate.excludeEventId
        ? { id: { not: candidate.excludeEventId } }
        : {}),
      startAt: { not: null, lt: candidate.endAt },
      endAt: { not: null, gt: candidate.startAt },
      assignees: {
        some: { employeeId: { in: candidate.employeeIds } },
      },
    },
    select: {
      id: true,
      title: true,
      startAt: true,
      endAt: true,
      assignees: {
        select: {
          employeeId: true,
          employee: { select: { firstName: true, lastName: true } },
        },
      },
    },
  });

  const timed = existing.filter(
    (e): e is ExistingTimedEvent => e.startAt !== null && e.endAt !== null
  );

  return findConflictsInMemory(candidate, timed);
}
