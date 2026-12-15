import type { WorkOrder } from "../types";

type EditableField = "property_id" | "unit_id" | "vendor_id" | "title" | "description" |
  "priority" | "status" | "scheduled_at" | "cost" | "notes";
type Draft = Pick<WorkOrder, EditableField>;

export function workOrderEdit(order: WorkOrder, draft: Draft) {
  // Compare what the form can display, but guard writes with the exact stored values.
  const baseline: Draft = {
    ...order,
    title: order.title.trim(),
    description: order.description?.trim() || null,
    notes: order.notes?.trim() || null,
    scheduled_at: order.scheduled_at?.slice(0, 10) || null,
  };
  const patch: Partial<Draft> = {};
  const expected: Partial<Draft> = {};
  function compare<K extends EditableField>(key: K) {
    if (baseline[key] === draft[key]) return;
    patch[key] = draft[key];
    expected[key] = order[key];
  }
  for (const key of Object.keys(draft) as EditableField[]) compare(key);
  // Moving a work order and assigning its unit are one location change.
  if ("property_id" in patch || "unit_id" in patch) {
    expected.property_id = order.property_id;
    expected.unit_id = order.unit_id;
  }
  return { patch, expected };
}
