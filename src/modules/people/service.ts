import type { Employee, Prisma, Team } from "@prisma/client";
import { db } from "@/lib/db";
import { timeStringToMinutes } from "@/lib/labels";
import { logActivity } from "@/modules/activity/service";
import type { EmployeeInput, TeamInput } from "./validators";

function buildEmployeeSnapshot(e: Employee) {
  return {
    firstName: e.firstName,
    lastName: e.lastName,
    phone: e.phone,
    jobTitle: e.jobTitle,
    notes: e.notes,
    isActive: e.isActive,
    workingDays: [...e.workingDays].sort((a, b) => a - b),
    workStartMin: e.workStartMin,
    workEndMin: e.workEndMin,
  };
}

function buildTeamSnapshot(t: Team, memberIds: string[]) {
  return {
    name: t.name,
    description: t.description,
    leadId: t.leadId,
    memberIds: [...memberIds].sort(),
  };
}

export interface ListEmployeesParams {
  search?: string;
  active?: "all" | "active" | "inactive";
  page?: number;
  pageSize?: number;
}

export async function listEmployees({
  search = "",
  active = "all",
  page = 1,
  pageSize = 15,
}: ListEmployeesParams) {
  const where: Prisma.EmployeeWhereInput = {
    archivedAt: null,
    ...(active === "active" ? { isActive: true } : {}),
    ...(active === "inactive" ? { isActive: false } : {}),
    ...(search
      ? {
          OR: [
            { firstName: { contains: search, mode: "insensitive" } },
            { lastName: { contains: search, mode: "insensitive" } },
            { phone: { contains: search, mode: "insensitive" } },
            { jobTitle: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const safePage = Math.max(1, page);
  const [items, total] = await Promise.all([
    db.employee.findMany({
      where,
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
      skip: (safePage - 1) * pageSize,
      take: pageSize,
      include: {
        teamMemberships: {
          where: { team: { archivedAt: null } },
          include: { team: { select: { id: true, name: true } } },
        },
      },
    }),
    db.employee.count({ where }),
  ]);

  return { items, total, page: safePage, pageSize };
}

export async function listActiveEmployeeOptions() {
  return db.employee.findMany({
    where: { archivedAt: null, isActive: true },
    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    select: {
      id: true,
      firstName: true,
      lastName: true,
      jobTitle: true,
    },
  });
}

export async function createEmployee(actorId: string, input: EmployeeInput) {
  const workStartMin = timeStringToMinutes(input.workStart) ?? 480;
  const workEndMin = timeStringToMinutes(input.workEnd) ?? 1020;

  return db.$transaction(async (tx) => {
    const employee = await tx.employee.create({
      data: {
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone || null,
        jobTitle: input.jobTitle || null,
        notes: input.notes || null,
        isActive: input.isActive,
        workingDays: input.workingDays,
        workStartMin,
        workEndMin,
      },
    });

    await logActivity(tx, {
      actorId,
      entityType: "EMPLOYEE",
      entityId: employee.id,
      action: "CREATED",
      description: `ثبت نیروی جدید: ${employee.firstName} ${employee.lastName}`,
      newData: buildEmployeeSnapshot(employee),
    });

    return employee;
  });
}

export async function updateEmployee(
  actorId: string,
  id: string,
  input: EmployeeInput
) {
  const workStartMin = timeStringToMinutes(input.workStart) ?? 480;
  const workEndMin = timeStringToMinutes(input.workEnd) ?? 1020;

  return db.$transaction(async (tx) => {
    const existing = await tx.employee.findUnique({ where: { id } });
    if (!existing || existing.archivedAt) {
      throw new Error("فرد مورد نظر یافت نشد.");
    }

    const updated = await tx.employee.update({
      where: { id },
      data: {
        firstName: input.firstName,
        lastName: input.lastName,
        phone: input.phone || null,
        jobTitle: input.jobTitle || null,
        notes: input.notes || null,
        isActive: input.isActive,
        workingDays: input.workingDays,
        workStartMin,
        workEndMin,
      },
    });

    await logActivity(tx, {
      actorId,
      entityType: "EMPLOYEE",
      entityId: updated.id,
      action: "UPDATED",
      description: `ویرایش اطلاعات نیرو: ${updated.firstName} ${updated.lastName}`,
      oldData: buildEmployeeSnapshot(existing),
      newData: buildEmployeeSnapshot(updated),
    });

    return updated;
  });
}

export async function toggleEmployeeActive(actorId: string, id: string) {
  return db.$transaction(async (tx) => {
    const existing = await tx.employee.findUnique({ where: { id } });
    if (!existing || existing.archivedAt) {
      throw new Error("فرد مورد نظر یافت نشد.");
    }

    const updated = await tx.employee.update({
      where: { id },
      data: { isActive: !existing.isActive },
    });

    await logActivity(tx, {
      actorId,
      entityType: "EMPLOYEE",
      entityId: updated.id,
      action: updated.isActive ? "ACTIVATED" : "DEACTIVATED",
      description: `${updated.isActive ? "فعال‌سازی" : "غیرفعال‌سازی"} نیرو: ${updated.firstName} ${updated.lastName}`,
      oldData: { isActive: existing.isActive },
      newData: { isActive: updated.isActive },
    });

    return updated;
  });
}

export async function archiveEmployee(actorId: string, id: string) {
  return db.$transaction(async (tx) => {
    const existing = await tx.employee.findUnique({ where: { id } });
    if (!existing || existing.archivedAt) {
      throw new Error("فرد مورد نظر یافت نشد.");
    }

    const updated = await tx.employee.update({
      where: { id },
      data: { archivedAt: new Date(), isActive: false },
    });

    await logActivity(tx, {
      actorId,
      entityType: "EMPLOYEE",
      entityId: updated.id,
      action: "ARCHIVED",
      description: `بایگانی نیرو: ${updated.firstName} ${updated.lastName}`,
      oldData: buildEmployeeSnapshot(existing),
    });

    return updated;
  });
}

export async function listTeams() {
  return db.team.findMany({
    where: { archivedAt: null },
    orderBy: { createdAt: "desc" },
    include: {
      lead: { select: { id: true, firstName: true, lastName: true } },
      members: {
        where: { employee: { archivedAt: null } },
        include: {
          employee: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              jobTitle: true,
              isActive: true,
            },
          },
        },
      },
    },
  });
}

export async function createTeam(actorId: string, input: TeamInput) {
  return db.$transaction(async (tx) => {
    const team = await tx.team.create({
      data: {
        name: input.name,
        description: input.description || null,
        leadId: input.leadId || null,
        members: {
          create: input.memberIds.map((employeeId) => ({ employeeId })),
        },
      },
    });

    await logActivity(tx, {
      actorId,
      entityType: "TEAM",
      entityId: team.id,
      action: "CREATED",
      description: `ایجاد تیم جدید: ${team.name}`,
      newData: buildTeamSnapshot(team, input.memberIds),
    });

    return team;
  });
}

export async function updateTeam(
  actorId: string,
  id: string,
  input: TeamInput
) {
  return db.$transaction(async (tx) => {
    const existing = await tx.team.findUnique({
      where: { id },
      include: { members: true },
    });
    if (!existing || existing.archivedAt) {
      throw new Error("تیم مورد نظر یافت نشد.");
    }

    await tx.teamMember.deleteMany({ where: { teamId: id } });
    const updated = await tx.team.update({
      where: { id },
      data: {
        name: input.name,
        description: input.description || null,
        leadId: input.leadId || null,
        members: {
          create: input.memberIds.map((employeeId) => ({ employeeId })),
        },
      },
    });

    await logActivity(tx, {
      actorId,
      entityType: "TEAM",
      entityId: updated.id,
      action: "UPDATED",
      description: `ویرایش تیم: ${updated.name}`,
      oldData: buildTeamSnapshot(
        existing,
        existing.members.map((m) => m.employeeId)
      ),
      newData: buildTeamSnapshot(updated, input.memberIds),
    });

    return updated;
  });
}

export async function archiveTeam(actorId: string, id: string) {
  return db.$transaction(async (tx) => {
    const existing = await tx.team.findUnique({
      where: { id },
      include: { members: true },
    });
    if (!existing || existing.archivedAt) {
      throw new Error("تیم مورد نظر یافت نشد.");
    }

    const updated = await tx.team.update({
      where: { id },
      data: { archivedAt: new Date() },
    });

    await logActivity(tx, {
      actorId,
      entityType: "TEAM",
      entityId: updated.id,
      action: "ARCHIVED",
      description: `بایگانی تیم: ${updated.name}`,
      oldData: buildTeamSnapshot(
        existing,
        existing.members.map((m) => m.employeeId)
      ),
    });

    return updated;
  });
}
