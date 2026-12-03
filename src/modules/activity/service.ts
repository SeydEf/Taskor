import type { EntityType, Prisma, PrismaClient } from "@prisma/client";

type DbClient = PrismaClient | Prisma.TransactionClient;

export interface LogActivityInput {
  actorId?: string | null;
  entityType: EntityType;
  entityId: string;
  action: string;
  description: string;
  oldData?: Prisma.InputJsonValue;
  newData?: Prisma.InputJsonValue;
}

export async function logActivity(
  tx: DbClient,
  input: LogActivityInput
): Promise<void> {
  await tx.activityLog.create({
    data: {
      actorId: input.actorId ?? null,
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      description: input.description,
      oldData: input.oldData,
      newData: input.newData,
    },
  });
}
