import test from "node:test";
import assert from "node:assert/strict";
import { change } from "../lib/actions";
import {
  sample,
  match,
  answer,
  missing,
  priority,
  get,
  status,
  classify,
  draft,
} from "../lib/desk";
import { sheetRows, book, readFile } from "../lib/sheets";
import { writeFileSync } from "node:fs";
const d = sample(),
  o = d.orders[0];
function edited(i: number, state: string, desk = d) {
  return change(
    desk,
    { kind: "order", edit: true, value: { ...desk.orders[i], state } },
    false,
  );
}
for (const [q, ids] of Object.entries({
  bottles: ["PO-101"],
  " LABELS ": ["PO-104"],
  packco: ["PO-101", "PO-102"],
  "po-103": ["PO-103"],
  "3,000": [],
  proof: [],
}))
  test("search " + q, () =>
    assert.deepEqual(
      d.orders.filter((x) => match(x, q)).map((x) => x.id),
      ids,
    ),
  );
for (const [q, ids] of Object.entries({
  "Which orders are delayed?": ["PO-104"],
  "Who should I contact first?": ["PO-104", "PO-101", "PO-102", "PO-103"],
  "What is blocking Filling?": ["PO-103", "PO-104", "PO-101"],
  "Show open orders": ["PO-104", "PO-101", "PO-102", "PO-103", "PO-105"],
  "Show overdue orders": ["PO-104"],
  "PO-888": [],
}))
  test("assistant " + q, () =>
    assert.deepEqual(
      answer(d, q).rows.map((x) => x.id),
      ids,
    ),
  );
test("delivery sequence", () => {
  assert.equal(status(d, o), "Confirm receipt");
  let a = edited(3, "Received");
  assert.deepEqual(
    missing(a, a.orders[2]).map((x) => x.id),
    [o.id],
  );
  let b = edited(0, "Received", a);
  assert.equal(status(b, b.orders[2]), "Confirm slot");
  assert.equal(edited(2, "Received", b).orders[2].state, "Received");
});
test("premature receipt", () =>
  assert.throws(() => edited(2, "Received"), /inputs/));
test("circular", () =>
  assert.throws(
    () =>
      change(
        d,
        { kind: "order", edit: true, value: { ...o, needs: ["PO-103"] } },
        false,
      ),
    /Circular/,
  ));
test("no duplicates or partial imports", () => {
  assert.throws(
    () =>
      change(d, { kind: "import", value: [{ ...o, id: "PO-120" }, o] }, true),
    /Duplicate/,
  );
  assert.equal(d.orders.length, 5);
});
test("reject impossible date", () =>
  assert.throws(() =>
    change(
      d,
      { kind: "order", edit: true, value: { ...o, due: "2027-02-29" } },
      true,
    ),
  ));
test("negation", () =>
  assert.match(classify("Not delivered yet"), /Uncertain/));
test("dispatch", () =>
  assert.match(classify("Courier dispatched"), /Dispatch/));
test("approval", () => {
  const a = change(d, { kind: "draft", po: o.id, body: draft(d, o) }, false),
    id = a.messages[0].id;
  assert.throws(() => change(a, { kind: "approve", id }, false));
  assert.throws(() => change(a, { kind: "sent", id }, false));
  const b = change(a, { kind: "approve", id }, true);
  assert.equal(
    change(b, { kind: "sent", id }, false).messages[0].status,
    "Sent",
  );
  assert.equal(edited(0, "Delayed", b).messages.length, 0);
});
for (const kind of ["reset", "date", "import"])
  test("restricted " + kind, () =>
    assert.throws(() => change(d, { kind }, false), /Founder/),
  );
test("supplier addition", () =>
  assert.equal(
    change(
      d,
      { kind: "vendor", value: { name: "CapCo", email: "", phone: "" } },
      true,
    ).vendors.length,
    5,
  ));
test("time log", () =>
  assert.equal(
    change(d, { kind: "time", value: 30 }, false).minutes[0].value,
    30,
  ));
test("CSV", async () => {
  const list = await readFile(
    new File(
      [
        'PO,Supplier,Item,Quantity,Due,Status,Notes,Inputs\r\nPO-109,PackCo,"blue, caps",10,2027-02-02,On track,,PO-101',
      ],
      "data.csv",
    ),
  );
  assert.equal(list[0].item, "blue, caps");
  assert.equal(
    change(d, { kind: "import", value: list }, true).orders.length,
    6,
  );
});
test("Excel", () => {
  const bytes = book(sheetRows(d.orders));
  assert.equal(bytes[0], 80);
  if (process.env.TEST_XLSX) writeFileSync(process.env.TEST_XLSX, bytes);
});
test("changed destination needs approval again", () => {
  const a = change(d, { kind: "draft", po: o.id, body: draft(d, o) }, false);
  const b = change(a, { kind: "approve", id: a.messages[0].id }, true);
  const c = change(
    b,
    {
      kind: "vendor",
      old: o.supplier,
      value: { name: o.supplier, email: "team@example.org", phone: "" },
    },
    false,
  );
  assert.equal(c.messages[0].status, "Draft");
});

test("live date rolls over at midnight IST and ignores legacy demo dates", async () => {
  const { syncWorkspaceDate } = await import("../lib/desk");
  const before = new Date("2026-12-14T18:29:59Z");
  const midnight = new Date("2026-12-14T18:30:00Z");
  const legacy = { ...sample(), date: "2027-01-15" };
  const live = syncWorkspaceDate(legacy, before);
  assert.equal(live.date, "2026-12-14");
  assert.equal(syncWorkspaceDate(live, midnight).date, "2026-12-15");
  const demo = change(live, {kind:"date", mode:"demo", value:"2027-01-14"}, true, midnight);
  assert.equal(syncWorkspaceDate(demo, midnight).date, "2027-01-14");
  const resumed = change(demo, {kind:"date", mode:"live"}, true, midnight);
  assert.equal(resumed.date, "2026-12-15");
  assert.throws(() => change(resumed, {kind:"time", value:12, date:live.date}, true, midnight), /date changed/);
  const logged = change(resumed, {kind:"time", value:12, date:resumed.date}, true, midnight);
  assert.equal(logged.minutes[0].date, "2026-12-15");
  assert.equal(logged.log[0].stamp, midnight.toISOString());
});
