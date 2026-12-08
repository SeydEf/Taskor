"use client";

import { useActionState, useEffect, useState, type ReactNode } from "react";
import { ChevronDown, CopyPlus, Plus, Trash2 } from "lucide-react";
import type { EquipmentStatus } from "@prisma/client";
import { EQUIPMENT_STATUS_LABELS } from "@/lib/labels";
import { parseNormalizedInt, toPersianDigits } from "@/lib/persian";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/modules/auth/actions";
import { saveEquipmentAction } from "@/modules/equipment/actions";
import { SPLIT_QUANTITY_LIMIT } from "@/modules/equipment/validators";
import { JalaliDatePicker } from "@/components/jalali/JalaliDatePicker";
import type { LookupOption } from "@/components/shared/TaskFormModal";
import { Button, Input, Select, Textarea } from "@/components/ui/primitives";
import { ResponsiveSheet } from "@/components/ui/ResponsiveSheet";
import { SearchableSelect } from "@/components/ui/SearchableSelect";

export interface EditableEquipment {
  id: string;
  trackingCode: string;
  name: string;
  category: string | null;
  brand: string | null;
  model: string | null;
  serialNumber: string | null;
  quantity: number;
  appearanceCondition: string | null;
  deliveredBy: string | null;
  receivedBy: string | null;
  receivedAtJalali: string;
  storageLocation: string | null;
  faultDescription: string | null;
  status: EquipmentStatus;
  projectId: string | null;
  taskId: string | null;
}

interface EquipmentFormModalProps {
  open: boolean;
  editing?: EditableEquipment;
  duplicating?: EditableEquipment;
  readOnly?: boolean;
  readOnlyHeader?: ReactNode;
  onClose: () => void;
  projects: LookupOption[];
  tasks: LookupOption[];
  categories: string[];
  todayJalali: string;
}

interface UnitDraft {
  receivedAt: string;
  serialNumber: string;
  status: EquipmentStatus;
  deliveredBy: string;
  receivedBy: string;
  storageLocation: string;
}

interface ItemDraft {
  key: string;
  name: string;
  trackingCode: string;
  category: string;
  brand: string;
  model: string;
  quantityInput: string;
  isBulk: boolean;
  appearanceCondition: string;
  faultDescription: string;
  projectId: string;
  taskId: string;
  units: UnitDraft[];
}

const INITIAL_STATE: ActionState = {};

function syncUnits(current: UnitDraft[], targetCount: number): UnitDraft[] {
  if (targetCount <= current.length) {
    return current.slice(0, targetCount);
  }
  const template = current[current.length - 1] ?? current[0];
  const added = Array.from(
    { length: targetCount - current.length },
    (): UnitDraft => ({
      ...template,
      serialNumber: "",
    })
  );
  return [...current, ...added];
}

function getTargetUnitCount(
  quantityInput: string,
  isBulk: boolean,
  editingBaseQty?: number
): number {
  if (isBulk) return 1;
  const qty = Math.max(1, parseNormalizedInt(quantityInput) ?? 1);
  if (editingBaseQty !== undefined) {
    const added = Math.max(0, qty - editingBaseQty);
    return 1 + Math.min(added, SPLIT_QUANTITY_LIMIT);
  }
  return Math.min(qty, SPLIT_QUANTITY_LIMIT);
}

function createInitialItems(
  todayJalali: string,
  editing?: EditableEquipment,
  duplicating?: EditableEquipment
): ItemDraft[] {
  const source = editing ?? duplicating;
  const isDuplicate = Boolean(duplicating && !editing);
  const initialQty = source?.quantity ?? 1;

  return [
    {
      key: "item-0",
      name: source?.name ?? "",
      trackingCode: editing ? source?.trackingCode ?? "" : "",
      category: source?.category ?? "",
      brand: source?.brand ?? "",
      model: source?.model ?? "",
      quantityInput: String(initialQty),
      isBulk: initialQty > 1,
      appearanceCondition: source?.appearanceCondition ?? "",
      faultDescription: source?.faultDescription ?? "",
      projectId: source?.projectId ?? "",
      taskId: source?.taskId ?? "",
      units: [
        {
          receivedAt: isDuplicate
            ? todayJalali
            : (source?.receivedAtJalali ?? todayJalali),
          serialNumber: isDuplicate ? "" : (source?.serialNumber ?? ""),
          status: source?.status ?? "REGISTERED",
          deliveredBy: source?.deliveredBy ?? "",
          receivedBy: source?.receivedBy ?? "",
          storageLocation: source?.storageLocation ?? "",
        },
      ],
    },
  ];
}

export function EquipmentFormModal(props: EquipmentFormModalProps) {
  if (!props.open) return null;

  const modalKey = props.editing
    ? `edit-${props.editing.id}`
    : props.duplicating
      ? `dup-${props.duplicating.id}`
      : "create";

  return <EquipmentFormModalContent key={modalKey} {...props} />;
}

function EquipmentFormModalContent({
  editing,
  duplicating,
  readOnly = false,
  readOnlyHeader,
  onClose,
  projects,
  tasks,
  categories,
  todayJalali,
}: EquipmentFormModalProps) {
  const [state, formAction, pending] = useActionState(
    saveEquipmentAction,
    INITIAL_STATE
  );

  const [items, setItems] = useState<ItemDraft[]>(() =>
    createInitialItems(todayJalali, editing, duplicating)
  );
  const [nextItemSeq, setNextItemSeq] = useState(1);

  const source = editing ?? duplicating;
  const [openDeliverySections, setOpenDeliverySections] = useState<
    Record<string, boolean>
  >(() => ({
    "item-0": Boolean(
      readOnly ||
        source?.deliveredBy ||
        source?.receivedBy ||
        source?.appearanceCondition
    ),
  }));
  const [openTechnicalSections, setOpenTechnicalSections] = useState<
    Record<string, boolean>
  >(() => ({
    "item-0": Boolean(
      readOnly ||
        source?.category ||
        source?.brand ||
        source?.model ||
        source?.taskId ||
        source?.faultDescription
    ),
  }));

  useEffect(() => {
    if (state.success) {
      onClose();
    }
  }, [state, onClose]);

  const isEditMode = Boolean(editing);
  const editingBaseQty = editing?.quantity;

  const totalCreateRecords = items.reduce(
    (sum, item) => sum + getTargetUnitCount(item.quantityInput, item.isBulk),
    0
  );
  const showSingleTrackingInput = isEditMode || totalCreateRecords === 1;

  function updateItem(
    index: number,
    updater: (prev: ItemDraft) => ItemDraft
  ) {
    setItems((prev) =>
      prev.map((item, idx) => (idx === index ? updater(item) : item))
    );
  }

  function handleQuantityOrBulkChange(
    index: number,
    nextQuantityInput: string,
    nextIsBulk: boolean
  ) {
    updateItem(index, (item) => {
      const targetCount = getTargetUnitCount(
        nextQuantityInput,
        nextIsBulk,
        editingBaseQty
      );
      return {
        ...item,
        quantityInput: nextQuantityInput,
        isBulk: nextIsBulk,
        units: syncUnits(item.units, targetCount),
      };
    });
  }

  function updateUnit(
    itemIndex: number,
    unitIndex: number,
    patch: Partial<UnitDraft>
  ) {
    updateItem(itemIndex, (item) => ({
      ...item,
      units: item.units.map((u, uIdx) =>
        uIdx === unitIndex ? { ...u, ...patch } : u
      ),
    }));
  }

  function handleAddItem() {
    const last = items[items.length - 1];
    const lastUnit = last?.units[0];
    const newKey = `item-${nextItemSeq}`;
    setItems((prev) => [
      ...prev,
      {
        key: newKey,
        name: "",
        trackingCode: "",
        category: "",
        brand: "",
        model: "",
        quantityInput: "1",
        isBulk: false,
        appearanceCondition: "",
        faultDescription: "",
        projectId: last?.projectId ?? "",
        taskId: last?.taskId ?? "",
        units: [
          {
            receivedAt: lastUnit?.receivedAt ?? todayJalali,
            serialNumber: "",
            status: lastUnit?.status ?? "REGISTERED",
            deliveredBy: lastUnit?.deliveredBy ?? "",
            receivedBy: lastUnit?.receivedBy ?? "",
            storageLocation: lastUnit?.storageLocation ?? "",
          },
        ],
      },
    ]);
    setNextItemSeq((n) => n + 1);
  }

  function handleRemoveItem(index: number) {
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  }

  const editItem = items[0];
  const editUnit0 = editItem.units[0];
  const editExtraUnits = editItem.units.slice(1);

  const batchPayload = !isEditMode
    ? items.map((item) => ({
        trackingCode: totalCreateRecords === 1 ? item.trackingCode : "",
        name: item.name,
        category: item.category,
        brand: item.brand,
        model: item.model,
        quantity: parseNormalizedInt(item.quantityInput) ?? 0,
        isBulk: item.isBulk,
        appearanceCondition: item.appearanceCondition,
        faultDescription: item.faultDescription,
        projectId: item.projectId || null,
        taskId: item.taskId || null,
        units: item.units,
      }))
    : null;

  const modalTitle = readOnly
    ? "نسخه قبلی تجهیز (فقط خواندنی)"
    : isEditMode
      ? "ویرایش اطلاعات تجهیز"
      : duplicating
        ? "داپلیکیت و ثبت تجهیز جدید"
        : "ثبت تجهیز یا کالای جدید";

  const formId = "equipment-form-modal-form";

  return (
    <ResponsiveSheet
      open
      onClose={onClose}
      title={modalTitle}
      headerBadge={
        !isEditMode && totalCreateRecords > 1 ? (
          <span className="rounded-lg bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
            {toPersianDigits(totalCreateRecords)} ردیف ثبت می‌شود
          </span>
        ) : undefined
      }
      maxWidthClass="sm:max-w-3xl"
      footer={
        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-11 flex-1 sm:flex-none"
            onClick={onClose}
          >
            {readOnly ? "بستن" : "انصراف"}
          </Button>
          {!readOnly && (
            <Button
              type="submit"
              form={formId}
              disabled={pending}
              className="h-11 flex-[2] sm:flex-none sm:min-w-36"
            >
              {pending ? (
                "در حال ذخیره..."
              ) : !isEditMode && totalCreateRecords > 1 ? (
                <>
                  <CopyPlus className="h-4 w-4" />
                  <span>ذخیره {toPersianDigits(totalCreateRecords)} تجهیز</span>
                </>
              ) : (
                "ذخیره تجهیز"
              )}
            </Button>
          )}
        </div>
      }
    >
      <datalist id="equipment-categories">
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>

      {readOnly && readOnlyHeader && (
        <div className="mb-3">{readOnlyHeader}</div>
      )}

      <form id={formId} action={formAction} className="space-y-4">
        <fieldset
          disabled={readOnly}
          className="space-y-4 disabled:opacity-90"
        >
          {isEditMode && editing ? (
            <>
              <input type="hidden" name="id" value={editing.id} />
              <input type="hidden" name="name" value={editItem.name} />
              <input
                type="hidden"
                name="trackingCode"
                value={editItem.trackingCode}
              />
              <input type="hidden" name="category" value={editItem.category} />
              <input type="hidden" name="brand" value={editItem.brand} />
              <input type="hidden" name="model" value={editItem.model} />
              <input
                type="hidden"
                name="quantity"
                value={editItem.quantityInput}
              />
              <input
                type="hidden"
                name="appearanceCondition"
                value={editItem.appearanceCondition}
              />
              <input
                type="hidden"
                name="faultDescription"
                value={editItem.faultDescription}
              />
              <input
                type="hidden"
                name="projectId"
                value={editItem.projectId}
              />
              <input type="hidden" name="taskId" value={editItem.taskId} />
              <input
                type="hidden"
                name="serialNumber"
                value={editUnit0.serialNumber}
              />
              <input type="hidden" name="status" value={editUnit0.status} />
              <input
                type="hidden"
                name="receivedAt"
                value={editUnit0.receivedAt}
              />
              <input
                type="hidden"
                name="deliveredBy"
                value={editUnit0.deliveredBy}
              />
              <input
                type="hidden"
                name="receivedBy"
                value={editUnit0.receivedBy}
              />
              <input
                type="hidden"
                name="storageLocation"
                value={editUnit0.storageLocation}
              />
              {editExtraUnits.length > 0 && (
                <input
                  type="hidden"
                  name="extraUnits"
                  value={JSON.stringify(editExtraUnits)}
                />
              )}
            </>
          ) : (
            <input
              type="hidden"
              name="batchPayload"
              value={JSON.stringify(batchPayload)}
            />
          )}

          <div className="space-y-4">
            {items.map((item, itemIdx) => {
              const parsedQty = parseNormalizedInt(item.quantityInput) ?? 1;
              const splitRequested = isEditMode
                ? Math.max(0, parsedQty - (editingBaseQty ?? 1))
                : parsedQty;
              const exceedsSplitCap =
                !item.isBulk && splitRequested > SPLIT_QUANTITY_LIMIT;
              const isDeliveryOpen = Boolean(openDeliverySections[item.key]);
              const isTechnicalOpen = Boolean(openTechnicalSections[item.key]);

              return (
                <div
                  key={item.key}
                  className={
                    items.length > 1
                      ? "rounded-2xl border border-slate-200 p-3.5 space-y-3.5 dark:border-slate-700"
                      : "space-y-3.5"
                  }
                >
                  {items.length > 1 && (
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        تجهیز {toPersianDigits(itemIdx + 1)}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-rose-500 hover:text-rose-600"
                        onClick={() => handleRemoveItem(itemIdx)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>حذف ردیف</span>
                      </Button>
                    </div>
                  )}

                  {/* Essential Information */}
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="space-y-1 sm:col-span-2">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          نام تجهیز *
                        </label>
                        <Input
                          required
                          placeholder="مثلاً سوییچ ۲۴ پورت سیسکو / دوربین داهوا"
                          value={item.name}
                          onChange={(e) =>
                            updateItem(itemIdx, (prev) => ({
                              ...prev,
                              name: e.target.value,
                            }))
                          }
                        />
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-1 gap-2">
                        <div className="space-y-1 sm:hidden">
                          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            تعداد *
                          </label>
                          <Input
                            dir="ltr"
                            inputMode="numeric"
                            className="text-left"
                            required
                            value={item.quantityInput}
                            onChange={(e) =>
                              handleQuantityOrBulkChange(
                                itemIdx,
                                e.target.value,
                                item.isBulk
                              )
                            }
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                            کد رهگیری (خودکار)
                          </label>
                          {showSingleTrackingInput ? (
                            <Input
                              dir="ltr"
                              autoCapitalize="none"
                              autoCorrect="off"
                              className="text-left uppercase"
                              placeholder="EQ-..."
                              value={item.trackingCode}
                              onChange={(e) =>
                                updateItem(itemIdx, (prev) => ({
                                  ...prev,
                                  trackingCode: e.target.value,
                                }))
                              }
                            />
                          ) : (
                            <div className="flex h-10 items-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 text-[11px] text-slate-500 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400">
                              خودکار برای هر ردیف
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                      <div className="hidden sm:block space-y-1">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          تعداد *
                        </label>
                        <Input
                          dir="ltr"
                          inputMode="numeric"
                          className="text-left"
                          required
                          value={item.quantityInput}
                          onChange={(e) =>
                            handleQuantityOrBulkChange(
                              itemIdx,
                              e.target.value,
                              item.isBulk
                            )
                          }
                        />
                      </div>

                      <div className="sm:col-span-3 space-y-1">
                        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          پروژه مرتبط
                        </label>
                        <SearchableSelect
                          options={projects}
                          disabled={readOnly}
                          value={item.projectId}
                          emptyLabel="بدون پروژه"
                          placeholder="جست‌وجو و انتخاب پروژه..."
                          onChange={(val) =>
                            updateItem(itemIdx, (prev) => ({
                              ...prev,
                              projectId: val,
                            }))
                          }
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none py-1">
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          checked={item.isBulk}
                          onChange={(e) =>
                            handleQuantityOrBulkChange(
                              itemIdx,
                              item.quantityInput,
                              e.target.checked
                            )
                          }
                        />
                        <span>
                          ثبت تعدادی/یکجا بدون تفکیک (برای اقلام مصرفی مثل کابل)
                        </span>
                      </label>
                      {isEditMode &&
                        !item.isBulk &&
                        editExtraUnits.length > 0 && (
                          <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
                            تجهیز فعلی حفظ و{" "}
                            {toPersianDigits(editExtraUnits.length)} واحد جدید
                            اضافه می‌شود
                          </span>
                        )}
                    </div>

                    {exceedsSplitCap && (
                      <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                        در حالت تفکیک واحدها حداکثر{" "}
                        {toPersianDigits(SPLIT_QUANTITY_LIMIT)} عدد مجاز است؛ برای
                        تعداد بیشتر گزینه «ثبت تعدادی/یکجا» را فعال کنید.
                      </div>
                    )}

                    {/* Per-unit Essential Fields */}
                    <div className="space-y-2.5">
                      {item.units.map((unit, unitIdx) => {
                        const isMultiUnit = item.units.length > 1;
                        const unitTitle = isEditMode
                          ? unitIdx === 0
                            ? "مشخصات تجهیز فعلی"
                            : `واحد جدید ${toPersianDigits(unitIdx)}`
                          : `مشخصات واحد ${toPersianDigits(unitIdx + 1)}`;

                        return (
                          <div
                            key={unitIdx}
                            className={
                              isMultiUnit
                                ? "rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2.5 dark:border-slate-800 dark:bg-slate-800/40"
                                : "space-y-3"
                            }
                          >
                            {isMultiUnit && (
                              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                {unitTitle}
                              </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div className="space-y-1">
                                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                  وضعیت فعلی
                                </label>
                                <Select
                                  value={unit.status}
                                  onChange={(e) =>
                                    updateUnit(itemIdx, unitIdx, {
                                      status: e.target.value as EquipmentStatus,
                                    })
                                  }
                                >
                                  {Object.entries(EQUIPMENT_STATUS_LABELS).map(
                                    ([k, v]) => (
                                      <option key={k} value={k}>
                                        {v.label}
                                      </option>
                                    )
                                  )}
                                </Select>
                              </div>

                              <div className="space-y-1">
                                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                  شماره سریال
                                </label>
                                <Input
                                  dir="ltr"
                                  autoCapitalize="none"
                                  autoCorrect="off"
                                  className="text-left"
                                  value={unit.serialNumber}
                                  onChange={(e) =>
                                    updateUnit(itemIdx, unitIdx, {
                                      serialNumber: e.target.value,
                                    })
                                  }
                                />
                              </div>

                              <div className="space-y-1">
                                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                  محل نگهداری
                                </label>
                                <Input
                                  placeholder="انبار، میز تعمیرات..."
                                  value={unit.storageLocation}
                                  onChange={(e) =>
                                    updateUnit(itemIdx, unitIdx, {
                                      storageLocation: e.target.value,
                                    })
                                  }
                                />
                              </div>
                            </div>

                            {/* Extra per-unit delivery fields inside unit card when multi-unit */}
                            {isMultiUnit && (
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                                <div className="space-y-1">
                                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                    تاریخ ورود
                                  </label>
                                  <JalaliDatePicker
                                    disabled={readOnly}
                                    value={unit.receivedAt}
                                    onChange={(val) =>
                                      updateUnit(itemIdx, unitIdx, {
                                        receivedAt: val,
                                      })
                                    }
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                    تحویل‌دهنده
                                  </label>
                                  <Input
                                    value={unit.deliveredBy}
                                    onChange={(e) =>
                                      updateUnit(itemIdx, unitIdx, {
                                        deliveredBy: e.target.value,
                                      })
                                    }
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                    دریافت‌کننده
                                  </label>
                                  <Input
                                    value={unit.receivedBy}
                                    onChange={(e) =>
                                      updateUnit(itemIdx, unitIdx, {
                                        receivedBy: e.target.value,
                                      })
                                    }
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Collapsible Section 1: Delivery & Appearance */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenDeliverySections((prev) => ({
                          ...prev,
                          [item.key]: !isDeliveryOpen,
                        }))
                      }
                      className="flex min-h-11 w-full items-center justify-between gap-2 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100/70 dark:bg-slate-800/50 dark:text-slate-200"
                    >
                      <span>تحویل، تاریخ ورود و وضعیت ظاهری</span>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 text-slate-400 transition-transform duration-150",
                          isDeliveryOpen && "rotate-180"
                        )}
                      />
                    </button>
                    {isDeliveryOpen && (
                      <div className="p-3.5 space-y-3 border-t border-slate-100 dark:border-slate-800">
                        {item.units.length === 1 && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="space-y-1">
                              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                تاریخ ورود
                              </label>
                              <JalaliDatePicker
                                disabled={readOnly}
                                value={item.units[0].receivedAt}
                                onChange={(val) =>
                                  updateUnit(itemIdx, 0, {
                                    receivedAt: val,
                                  })
                                }
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                تحویل‌دهنده
                              </label>
                              <Input
                                value={item.units[0].deliveredBy}
                                onChange={(e) =>
                                  updateUnit(itemIdx, 0, {
                                    deliveredBy: e.target.value,
                                  })
                                }
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                دریافت‌کننده
                              </label>
                              <Input
                                value={item.units[0].receivedBy}
                                onChange={(e) =>
                                  updateUnit(itemIdx, 0, {
                                    receivedBy: e.target.value,
                                  })
                                }
                              />
                            </div>
                          </div>
                        )}
                        <div className="space-y-1">
                          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                            وضعیت ظاهری هنگام تحویل
                          </label>
                          <Input
                            placeholder="سالم، خط و خش، بدون آداپتور..."
                            value={item.appearanceCondition}
                            onChange={(e) =>
                              updateItem(itemIdx, (prev) => ({
                                ...prev,
                                appearanceCondition: e.target.value,
                              }))
                            }
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Collapsible Section 2: Technical Specs, Task & Fault */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setOpenTechnicalSections((prev) => ({
                          ...prev,
                          [item.key]: !isTechnicalOpen,
                        }))
                      }
                      className="flex min-h-11 w-full items-center justify-between gap-2 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100/70 dark:bg-slate-800/50 dark:text-slate-200"
                    >
                      <span>مشخصات فنی (برند/مدل/دسته)، تسک و شرح خرابی</span>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 text-slate-400 transition-transform duration-150",
                          isTechnicalOpen && "rotate-180"
                        )}
                      />
                    </button>
                    {isTechnicalOpen && (
                      <div className="p-3.5 space-y-3 border-t border-slate-100 dark:border-slate-800">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                              دسته‌بندی
                            </label>
                            <Input
                              list="equipment-categories"
                              placeholder="دوربین، شبکه، سرور..."
                              value={item.category}
                              onChange={(e) =>
                                updateItem(itemIdx, (prev) => ({
                                  ...prev,
                                  category: e.target.value,
                                }))
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                              برند
                            </label>
                            <Input
                              value={item.brand}
                              onChange={(e) =>
                                updateItem(itemIdx, (prev) => ({
                                  ...prev,
                                  brand: e.target.value,
                                }))
                              }
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                              مدل
                            </label>
                            <Input
                              value={item.model}
                              onChange={(e) =>
                                updateItem(itemIdx, (prev) => ({
                                  ...prev,
                                  model: e.target.value,
                                }))
                              }
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                            تسک مرتبط
                          </label>
                          <Select
                            value={item.taskId}
                            onChange={(e) =>
                              updateItem(itemIdx, (prev) => ({
                                ...prev,
                                taskId: e.target.value,
                              }))
                            }
                          >
                            <option value="">بدون تسک</option>
                            {tasks.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.label}
                              </option>
                            ))}
                          </Select>
                        </div>

                        <div className="space-y-1">
                          <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                            شرح خرابی یا توضیحات
                          </label>
                          <Textarea
                            value={item.faultDescription}
                            onChange={(e) =>
                              updateItem(itemIdx, (prev) => ({
                                ...prev,
                                faultDescription: e.target.value,
                              }))
                            }
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {!isEditMode && !readOnly && (
            <Button
              type="button"
              variant="outline"
              className="w-full h-11 border-dashed"
              onClick={handleAddItem}
            >
              <Plus className="h-4 w-4" />
              <span>افزودن تجهیز دیگر</span>
            </Button>
          )}
        </fieldset>

        {state.error && (
          <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
            {state.error}
          </div>
        )}
      </form>
    </ResponsiveSheet>
  );
}
