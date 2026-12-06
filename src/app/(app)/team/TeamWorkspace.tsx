"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import {
  Edit2,
  Phone,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserX,
  Users,
  X,
} from "lucide-react";
import {
  PERSIAN_WEEKDAYS,
  minutesToTimeString,
} from "@/lib/labels";
import { toPersianDigits } from "@/lib/persian";
import { useLiveFilters } from "@/lib/use-live-filters";
import type { ActionState } from "@/modules/auth/actions";
import {
  archiveEmployeeAction,
  archiveTeamAction,
  saveEmployeeAction,
  saveTeamAction,
  toggleEmployeeActiveAction,
} from "@/modules/people/actions";
import {
  Badge,
  Button,
  Card,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { Pagination } from "@/components/shared/Pagination";

export interface EmployeeRow {
  id: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  jobTitle: string | null;
  notes: string | null;
  isActive: boolean;
  workingDays: number[];
  workStartMin: number;
  workEndMin: number;
  teamMemberships: { team: { id: string; name: string } }[];
}

export interface TeamRow {
  id: string;
  name: string;
  description: string | null;
  lead: { id: string; firstName: string; lastName: string } | null;
  members: {
    employee: {
      id: string;
      firstName: string;
      lastName: string;
      jobTitle: string | null;
      isActive: boolean;
    };
  }[];
}

export interface EmployeeOption {
  id: string;
  firstName: string;
  lastName: string;
  jobTitle: string | null;
}

interface TeamWorkspaceProps {
  activeTab: "employees" | "teams";
  search: string;
  activeFilter: "all" | "active" | "inactive";
  page: number;
  pageSize: number;
  totalEmployees: number;
  employees: EmployeeRow[];
  teams: TeamRow[];
  activeEmployeeOptions: EmployeeOption[];
}

const INITIAL_STATE: ActionState = {};

export function TeamWorkspace({
  activeTab,
  search,
  activeFilter,
  page,
  pageSize,
  totalEmployees,
  employees,
  teams,
  activeEmployeeOptions,
}: TeamWorkspaceProps) {
  const [employeeModal, setEmployeeModal] = useState<{
    open: boolean;
    editing?: EmployeeRow;
  }>({ open: false });

  const [teamModal, setTeamModal] = useState<{
    open: boolean;
    editing?: TeamRow;
  }>({ open: false });

  const [selectedDays, setSelectedDays] = useState<number[]>([6, 0, 1, 2, 3]);
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);

  const [empState, empAction, empPending] = useActionState(
    saveEmployeeAction,
    INITIAL_STATE
  );
  const [teamState, teamAction, teamPending] = useActionState(
    saveTeamAction,
    INITIAL_STATE
  );

  const liveFilters = useLiveFilters({
    basePath: "/team",
    initialFilters: { q: search, active: activeFilter },
    fixedParams: { tab: "employees" },
    defaults: { active: "all" },
  });

  useEffect(() => {
    if (empState.success) {
      setEmployeeModal({ open: false });
    }
  }, [empState]);

  useEffect(() => {
    if (teamState.success) {
      setTeamModal({ open: false });
    }
  }, [teamState]);

  function openNewEmployee() {
    setSelectedDays([6, 0, 1, 2, 3]);
    setEmployeeModal({ open: true });
  }

  function openEditEmployee(emp: EmployeeRow) {
    setSelectedDays(emp.workingDays);
    setEmployeeModal({ open: true, editing: emp });
  }

  function openNewTeam() {
    setSelectedMembers([]);
    setTeamModal({ open: true });
  }

  function openEditTeam(team: TeamRow) {
    setSelectedMembers(team.members.map((m) => m.employee.id));
    setTeamModal({ open: true, editing: team });
  }

  function toggleDay(day: number) {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  }

  function toggleMember(id: string) {
    setSelectedMembers((prev) =>
      prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
    );
  }

  function buildPageHref(nextPage: number) {
    const params = new URLSearchParams();
    params.set("tab", "employees");
    if (search) params.set("q", search);
    if (activeFilter !== "all") params.set("active", activeFilter);
    params.set("page", String(nextPage));
    return `/team?${params.toString()}`;
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            مدیریت افراد و تیم‌ها
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            پروفایل پرسنلی، روزها و ساعات کاری برای برنامه‌ریزی و محاسبه ظرفیت
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" onClick={openNewEmployee}>
            <Plus className="h-4 w-4" />
            <span>افزودن نیرو</span>
          </Button>
          <Button type="button" variant="outline" onClick={openNewTeam}>
            <Users className="h-4 w-4" />
            <span>تیم جدید</span>
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <Link
          href="/team?tab=employees"
          className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === "employees"
              ? "bg-blue-600 text-white"
              : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          }`}
        >
          نیروها ({toPersianDigits(totalEmployees)})
        </Link>
        <Link
          href="/team?tab=teams"
          className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === "teams"
              ? "bg-blue-600 text-white"
              : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          }`}
        >
          تیم‌ها ({toPersianDigits(teams.length)})
        </Link>
      </div>

      {activeTab === "employees" ? (
        <div className="space-y-4">
          {/* Search & Filters */}
          <Card className="p-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                liveFilters.applyNow();
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute start-3 top-3 h-4 w-4 text-slate-400" />
                <Input
                  name="q"
                  value={liveFilters.values.q}
                  onChange={(e) =>
                    liveFilters.setDebounced("q", e.target.value)
                  }
                  placeholder="جست‌وجو بر اساس نام، شماره تماس یا سمت..."
                  className="ps-9"
                />
              </div>
              <Select
                name="active"
                value={liveFilters.values.active}
                onChange={(e) =>
                  liveFilters.setImmediate(
                    "active",
                    e.target.value as "all" | "active" | "inactive"
                  )
                }
                className="sm:w-44"
              >
                <option value="all">همه وضعیت‌ها</option>
                <option value="active">فقط فعال</option>
                <option value="inactive">فقط غیرفعال</option>
              </Select>
            </form>
            {liveFilters.hasActiveFilters && (
              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={liveFilters.clearFilters}
                  className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
                >
                  پاک‌کردن فیلترها
                </button>
              </div>
            )}
          </Card>

          {employees.length === 0 ? (
            <EmptyState
              title="هنوز نیروی اجرایی ثبت نشده است"
              description="برای اختصاص تسک‌ها و برنامه‌های روزانه، ابتدا نیروهای فنی را ثبت کنید."
              action={
                <Button type="button" onClick={openNewEmployee}>
                  <Plus className="h-4 w-4" />
                  <span>ثبت اولین نیرو</span>
                </Button>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {employees.map((emp) => (
                  <Card key={emp.id} className="p-4 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-slate-900 dark:text-white">
                            {emp.firstName} {emp.lastName}
                          </h3>
                          {emp.jobTitle && (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {emp.jobTitle}
                            </p>
                          )}
                        </div>
                        <Badge
                          className={
                            emp.isActive
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                              : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                          }
                        >
                          {emp.isActive ? "فعال" : "غیرفعال"}
                        </Badge>
                      </div>

                      {emp.phone && (
                        <p className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          <span dir="ltr">{toPersianDigits(emp.phone)}</span>
                        </p>
                      )}

                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        ساعت کاری:{" "}
                        {toPersianDigits(minutesToTimeString(emp.workStartMin))}{" "}
                        تا {toPersianDigits(minutesToTimeString(emp.workEndMin))}
                      </p>

                      <div className="flex flex-wrap gap-1">
                        {PERSIAN_WEEKDAYS.map((w) => {
                          const on = emp.workingDays.includes(w.day);
                          return (
                            <span
                              key={w.day}
                              title={w.label}
                              className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-[11px] font-medium ${
                                on
                                  ? "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300"
                                  : "bg-slate-100 text-slate-300 dark:bg-slate-800 dark:text-slate-600"
                              }`}
                            >
                              {w.short}
                            </span>
                          );
                        })}
                      </div>

                      {emp.teamMemberships.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {emp.teamMemberships.map((m) => (
                            <Badge key={m.team.id} className="text-[11px]">
                              {m.team.name}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditEmployee(emp)}
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                          <span>ویرایش</span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleEmployeeActiveAction(emp.id)}
                          title={emp.isActive ? "غیرفعال کردن" : "فعال کردن"}
                        >
                          {emp.isActive ? (
                            <UserX className="h-3.5 w-3.5 text-amber-600" />
                          ) : (
                            <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                          )}
                        </Button>
                      </div>

                      <ConfirmDialog
                        triggerLabel="حذف"
                        triggerIcon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
                        triggerVariant="ghost"
                        title="حذف نیرو"
                        description={`آیا از حذف «${emp.firstName} ${emp.lastName}» مطمئن هستید؟ سوابق قبلی حفظ می‌شوند و امکان بازیابی از سطل زباله وجود دارد.`}
                        confirmLabel="حذف شود"
                        onConfirm={() => archiveEmployeeAction(emp.id)}
                      />
                    </div>
                  </Card>
                ))}
              </div>

              <Pagination
                page={page}
                pageSize={pageSize}
                total={totalEmployees}
                buildHref={buildPageHref}
              />
            </>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {teams.length === 0 ? (
            <EmptyState
              title="هنوز تیمی تعریف نشده است"
              description="تیم‌های اجرایی (مانند تیم نصب دوربین یا شبکه) را بسازید."
              action={
                <Button type="button" onClick={openNewTeam}>
                  <Plus className="h-4 w-4" />
                  <span>ایجاد اولین تیم</span>
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {teams.map((team) => (
                <Card key={team.id} className="p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-slate-900 dark:text-white">
                          {team.name}
                        </h3>
                        {team.description && (
                          <p className="text-xs text-slate-500 mt-0.5">
                            {team.description}
                          </p>
                        )}
                      </div>
                      <Badge>
                        {toPersianDigits(team.members.length)} عضو
                      </Badge>
                    </div>

                    {team.lead && (
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        سرپرست: {team.lead.firstName} {team.lead.lastName}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {team.members.map((m) => (
                        <Badge
                          key={m.employee.id}
                          className={
                            m.employee.isActive
                              ? ""
                              : "opacity-60 line-through"
                          }
                        >
                          {m.employee.firstName} {m.employee.lastName}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditTeam(team)}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      <span>ویرایش تیم</span>
                    </Button>
                    <ConfirmDialog
                      triggerLabel="حذف"
                      triggerIcon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
                      triggerVariant="ghost"
                      title="حذف تیم"
                      description={`آیا از حذف تیم «${team.name}» مطمئن هستید؟ (قابل بازیابی از سطل زباله)`}
                      confirmLabel="حذف شود"
                      onConfirm={() => archiveTeamAction(team.id)}
                    />
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Employee Modal */}
      {employeeModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setEmployeeModal({ open: false })}
          />
          <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {employeeModal.editing ? "ویرایش اطلاعات نیرو" : "ثبت نیروی جدید"}
              </h2>
              <button
                type="button"
                onClick={() => setEmployeeModal({ open: false })}
                className="text-slate-400 hover:text-slate-600"
                aria-label="بستن"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form action={empAction} className="space-y-3">
              {employeeModal.editing && (
                <input
                  type="hidden"
                  name="id"
                  value={employeeModal.editing.id}
                />
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    نام *
                  </label>
                  <Input
                    name="firstName"
                    required
                    defaultValue={employeeModal.editing?.firstName ?? ""}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    نام خانوادگی *
                  </label>
                  <Input
                    name="lastName"
                    required
                    defaultValue={employeeModal.editing?.lastName ?? ""}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    شماره تماس
                  </label>
                  <Input
                    name="phone"
                    dir="ltr"
                    className="text-left"
                    placeholder="0912..."
                    defaultValue={employeeModal.editing?.phone ?? ""}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    سمت / تخصص
                  </label>
                  <Input
                    name="jobTitle"
                    placeholder="مثلاً تکنسین شبکه"
                    defaultValue={employeeModal.editing?.jobTitle ?? ""}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  روزهای کاری
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PERSIAN_WEEKDAYS.map((w) => {
                    const checked = selectedDays.includes(w.day);
                    return (
                      <button
                        key={w.day}
                        type="button"
                        onClick={() => toggleDay(w.day)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          checked
                            ? "bg-blue-600 text-white"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                        }`}
                      >
                        {w.label}
                      </button>
                    );
                  })}
                </div>
                {selectedDays.map((d) => (
                  <input key={d} type="hidden" name="workingDays" value={d} />
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    ساعت شروع کار
                  </label>
                  <Input
                    name="workStart"
                    dir="ltr"
                    className="text-left"
                    defaultValue={
                      employeeModal.editing
                        ? minutesToTimeString(employeeModal.editing.workStartMin)
                        : "08:00"
                    }
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    ساعت پایان کار
                  </label>
                  <Input
                    name="workEnd"
                    dir="ltr"
                    className="text-left"
                    defaultValue={
                      employeeModal.editing
                        ? minutesToTimeString(employeeModal.editing.workEndMin)
                        : "17:00"
                    }
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  وضعیت فعالیت
                </label>
                <Select
                  name="isActive"
                  defaultValue={
                    employeeModal.editing
                      ? String(employeeModal.editing.isActive)
                      : "true"
                  }
                >
                  <option value="true">فعال (قابل انتخاب در برنامه‌ها)</option>
                  <option value="false">غیرفعال (حفظ در سوابق)</option>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  توضیحات
                </label>
                <Textarea
                  name="notes"
                  defaultValue={employeeModal.editing?.notes ?? ""}
                />
              </div>

              {empState.error && (
                <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                  {empState.error}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEmployeeModal({ open: false })}
                >
                  انصراف
                </Button>
                <Button type="submit" disabled={empPending}>
                  {empPending ? "در حال ذخیره..." : "ذخیره"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Team Modal */}
      {teamModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setTeamModal({ open: false })}
          />
          <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {teamModal.editing ? "ویرایش تیم" : "ایجاد تیم جدید"}
              </h2>
              <button
                type="button"
                onClick={() => setTeamModal({ open: false })}
                className="text-slate-400 hover:text-slate-600"
                aria-label="بستن"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form action={teamAction} className="space-y-3">
              {teamModal.editing && (
                <input type="hidden" name="id" value={teamModal.editing.id} />
              )}

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  نام تیم *
                </label>
                <Input
                  name="name"
                  required
                  defaultValue={teamModal.editing?.name ?? ""}
                  placeholder="مثلاً تیم نصب و کابل‌کشی"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  سرپرست تیم
                </label>
                <Select
                  name="leadId"
                  defaultValue={teamModal.editing?.lead?.id ?? ""}
                >
                  <option value="">بدون سرپرست مشخص</option>
                  {activeEmployeeOptions.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.firstName} {emp.lastName}
                      {emp.jobTitle ? ` (${emp.jobTitle})` : ""}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  اعضای تیم
                </label>
                <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200 p-2 space-y-1 dark:border-slate-700">
                  {activeEmployeeOptions.length === 0 ? (
                    <p className="text-xs text-slate-400 p-2">
                      ابتدا افراد فعال را ثبت کنید.
                    </p>
                  ) : (
                    activeEmployeeOptions.map((emp) => {
                      const checked = selectedMembers.includes(emp.id);
                      return (
                        <label
                          key={emp.id}
                          className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleMember(emp.id)}
                            className="rounded border-slate-300"
                          />
                          <span>
                            {emp.firstName} {emp.lastName}
                          </span>
                          {emp.jobTitle && (
                            <span className="text-xs text-slate-400">
                              ({emp.jobTitle})
                            </span>
                          )}
                        </label>
                      );
                    })
                  )}
                </div>
                {selectedMembers.map((id) => (
                  <input key={id} type="hidden" name="memberIds" value={id} />
                ))}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  توضیحات
                </label>
                <Textarea
                  name="description"
                  defaultValue={teamModal.editing?.description ?? ""}
                />
              </div>

              {teamState.error && (
                <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                  {teamState.error}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setTeamModal({ open: false })}
                >
                  انصراف
                </Button>
                <Button type="submit" disabled={teamPending}>
                  {teamPending ? "در حال ذخیره..." : "ذخیره تیم"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
