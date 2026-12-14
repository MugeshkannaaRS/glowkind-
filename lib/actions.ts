import { z } from "zod";
import { type Desk, sample, get, states, missing, demoDate, workspaceDate } from "./desk";
const name = z.string().trim().min(1).max(80);
const date = z.string().date();
const order = z.object({
  id: z.string().regex(/^PO-[0-9]{1,10}$/),
  supplier: name,
  item: name,
  qty: z.number().int().min(1).max(99999999),
  due: date,
  state: z.string().refine((s) => states.includes(s)),
  note: z.string().max(500),
  needs: z.array(z.string()).max(30),
});
const vendor = z.object({
  name,
  email: z.union([z.literal(""), z.string().email().max(200)]),
  phone: z.string().regex(/^(?:\+?\d{8,15})?$/),
});
export function change(before: Desk, a: any, boss: boolean, now = new Date()): Desk {
  let d = structuredClone(before);
  const stamp = now.toISOString(),
    who = boss ? "Founder" : "Operations";
  let text = "";
  function check(ok: unknown, msg: string) {
    if (!ok) throw Error(msg);
  }
  if (["reset", "date", "approve", "import"].includes(a.kind))
    check(boss, "Founder approval required.");
  switch (a.kind) {
    case "vendor": {
      const v = vendor.parse(a.value);
      check(
        !d.vendors.some(
          (x) =>
            x.name.toLowerCase() === v.name.toLowerCase() && x.name !== a.old,
        ),
        "Supplier already exists.",
      );
      if (a.old) {
        const prev = d.vendors.find((x) => x.name === a.old);
        check(prev && a.old === v.name, "Supplier name must stay the same.");
        if (prev!.email !== v.email || prev!.phone !== v.phone) {
          for (const m of d.messages)
            if (get(d, m.po).supplier === v.name && m.status === "Approved") {
              m.status = "Draft";
              m.stamp = stamp;
            }
        }
        Object.assign(prev!, v);
      } else d.vendors.push(v);
      text = v.name + (a.old ? " · Contact updated" : " · Supplier added");
      break;
    }
    case "order":
    case "import": {
      const items =
        a.kind === "import"
          ? z.array(order).min(1).max(200).parse(a.value)
          : [order.parse(a.value)];
      for (const x of items) {
        const prev = get(d, x.id);
        if (a.kind === "order" && a.edit) {
          check(prev, "Order missing.");
          if (JSON.stringify(prev) !== JSON.stringify(x)) {
            d.messages = d.messages.filter(
              (m) => m.po !== x.id || m.status === "Sent",
            );
            if (prev.state !== x.state)
              for (const m of d.messages)
                if (
                  m.status === "Approved" &&
                  get(d, m.po).needs.includes(x.id)
                ) {
                  m.status = "Draft";
                  m.stamp = stamp;
                }
          }
          Object.assign(prev, x);
        } else {
          check(!prev, "Duplicate order " + x.id + ". Use a new PO number.");
          d.orders.push(x);
        }
        let v = d.vendors.find(
          (v) => v.name.toLowerCase() === x.supplier.toLowerCase(),
        );
        if (v) get(d, x.id).supplier = v.name;
        else {
          check(a.kind === "import", "Choose a listed supplier.");
          d.vendors.push({ name: x.supplier, email: "", phone: "" });
        }
      }
      check(d.orders.length <= 500, "This pilot supports up to 500 orders.");
      const done = new Set(),
        path = new Set();
      function visit(id: string) {
        check(!path.has(id), "Circular dependency at " + id + ".");
        if (done.has(id)) return;
        path.add(id);
        const o = get(d, id);
        check(o, "Missing input " + id + ".");
        o.needs.forEach(visit);
        check(
          o.state !== "Received" || !missing(d, o).length,
          "Receive the inputs for " + id + " first.",
        );
        path.delete(id);
        done.add(id);
      }
      d.orders.forEach((o) => visit(o.id));
      text =
        a.kind === "import"
          ? items.length + " orders imported"
          : items[0].id +
            " · " +
            (a.edit ? "Updated" : "Created") +
            " · " +
            items[0].state;
      break;
    }
    case "draft": {
      const o = get(d, a.po);
      check(o && o.state !== "Received", "Choose an open order.");
      const body = z.string().trim().min(1).max(1600).parse(a.body);
      d.messages = d.messages.filter(
        (m) => m.po !== a.po || m.status === "Sent",
      );
      d.messages.unshift({
        po: o.id,
        body,
        stamp,
        id: crypto.randomUUID(),
        status: "Draft",
      });
      text = o.id + " · Draft saved";
      break;
    }
    case "approve":
    case "sent": {
      const m = d.messages.find((x) => x.id === a.id);
      check(
        m && m.status === (a.kind === "approve" ? "Draft" : "Approved"),
        "Check message status.",
      );
      m!.status = a.kind === "approve" ? "Approved" : "Sent";
      m!.stamp = stamp;
      text =
        m!.po +
        (a.kind === "approve"
          ? " · Draft approved"
          : " · Marked sent manually");
      break;
    }
    case "time":
      check(a.date === undefined || a.date === d.date, "The workspace date changed. Refresh before logging time.");
      d.minutes.push({
        date: d.date,
        value: z.number().int().min(1).max(1440).parse(a.value),
      });
      text = a.value + " follow-up minutes logged for " + d.date;
      break;
    case "date":
      if (a.mode === "live") {
        d.dateMode = "live";
        d.date = workspaceDate(now);
        text = "Switched to live date (IST)";
      } else {
        d.dateMode = "demo";
        d.date = date.parse(a.value);
        text = "Demo date changed to " + d.date;
      }
      break;
    case "reset":
      d = { ...sample(), dateMode: d.dateMode, date: d.dateMode === "live" ? workspaceDate(now) : demoDate };
      text = "Sample workspace restored";
      break;
    default:
      throw Error("Unknown action.");
  }
  d.log.unshift({ stamp, text, who });
  d.log = d.log.slice(0, 400);
  check(
    new TextEncoder().encode(JSON.stringify(d)).length < 1500000,
    "Pilot storage limit reached. Export before starting a fresh demo.",
  );
  return d;
}
