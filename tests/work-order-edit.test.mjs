import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { createServer } from "vite";
import { getPlatformProxy, unstable_splitSqlQuery } from "wrangler";

let vite, platform, app, workOrderEdit;
before(async () => {
  vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, hmr: false }, appType: "custom" });
  ({ workOrderEdit } = await vite.ssrLoadModule("/src/client/lib/work-order-edit.ts"));
  ({ default: app } = await vite.ssrLoadModule("/src/server/index.ts"));
  platform = await getPlatformProxy({ persist: false });
  const sql = await readFile(new URL("../src/server/schema.sql", import.meta.url), "utf8");
  const db = platform.env.DB;
  await db.batch(unstable_splitSqlQuery(sql).map((statement) => db.prepare(statement)));
});
after(async () => { await platform?.dispose(); await vite?.close(); });

function request(method, path, body) {
  return app.request(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, platform.env);
}

test("untouched form values preserve full timestamps and untrimmed stored text", () => {
  const order = { title: " Pump ", scheduled_at: "2026-12-03T11:00:00Z", description: "", notes: " invoice " };
  const draft = { title: "Pump", scheduled_at: "2026-12-03", description: null, notes: "invoice" };
  assert.deepEqual(workOrderEdit(order, draft), { patch: {}, expected: {} });
  assert.deepEqual(workOrderEdit(order, { ...draft, notes: null }), { patch: { notes: null }, expected: { notes: " invoice " } });
});

test("changing a unit protects the property and unit together", () => {
  assert.deepEqual(workOrderEdit({ title: "Pump", property_id: 1, unit_id: null }, { property_id: 1, unit_id: 1 }), {
    patch: { unit_id: 1 }, expected: { property_id: 1, unit_id: null },
  });
});

test("guarded writes merge independent edits, reject a stale write atomically, and preserve legacy PUT", async () => {
  const created = await request("POST", "/api/work-orders", { title: "Pump" });
  assert.equal(created.status, 201);
  const { work_order: order } = await created.json();
  const path = `/api/work-orders/${order.id}`;
  assert.equal((await request("PUT", path, { notes: "Friday", expected: { notes: null } })).status, 200);
  const updated = await request("PUT", path, { cost: 85, expected: { cost: null } });
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).work_order.notes, "Friday");
  assert.equal((await request("PUT", path, { notes: "Tuesday", cost: 0, expected: { notes: null, cost: 85 } })).status, 409);
  assert.equal((await request("PUT", path, { notes: "Tuesday", expected: {} })).status, 400);
  const legacy = await request("PUT", path, { priority: "urgent" });
  assert.equal(legacy.status, 200);
  const { work_order: saved } = await legacy.json();
  assert.equal(saved.notes, "Friday");
  assert.equal(saved.cost, 85);
  await request("DELETE", path);
  assert.equal((await request("PUT", path, { notes: null, expected: { notes: "Friday" } })).status, 404);
});
