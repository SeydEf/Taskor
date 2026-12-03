import { describe, expect, it } from "vitest";
import { evaluatePurgeEligibility } from "@/modules/trash/service";

describe("trash permanent delete eligibility", () => {
  it("allows permanent deletion only when all dependency counts are zero", () => {
    expect(evaluatePurgeEligibility({})).toEqual({
      canPurge: true,
      reason: null,
    });

    expect(
      evaluatePurgeEligibility({
        tasks: 0,
        scheduleEvents: 0,
        equipment: 0,
        invoices: 0,
        attachments: 0,
      })
    ).toEqual({ canPurge: true, reason: null });
  });

  it("blocks permanent deletion with clear Persian reasons when dependencies exist", () => {
    const projectBlocked = evaluatePurgeEligibility({
      tasks: 2,
      invoices: 1,
    });
    expect(projectBlocked.canPurge).toBe(false);
    expect(projectBlocked.reason).toContain("دارای تسک متصل");
    expect(projectBlocked.reason).toContain("دارای فاکتور متصل");

    const employeeBlocked = evaluatePurgeEligibility({
      eventAssignments: 3,
      ledTeams: 1,
    });
    expect(employeeBlocked.canPurge).toBe(false);
    expect(employeeBlocked.reason).toContain("دارای سابقه برنامه");
    expect(employeeBlocked.reason).toContain("سرپرست تیم");
  });
});
