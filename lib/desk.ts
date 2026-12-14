export type Order = {
  id: string;
  supplier: string;
  item: string;
  qty: number;
  due: string;
  state: string;
  note: string;
  needs: string[];
};
export type Supplier = { name: string; email: string; phone: string };
export type Message = {
  id: string;
  po: string;
  body: string;
  status: string;
  stamp: string;
};
export type Desk = {
  date: string;
  dateMode?: "live" | "demo";
  orders: Order[];
  vendors: Supplier[];
  messages: Message[];
  log: { stamp: string; who: string; text: string }[];
  minutes: { date: string; value: number }[];
};
export const workspaceTimeZone = "Asia/Kolkata";
export const demoDate = "2027-01-14";

export function workspaceDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: workspaceTimeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return [values.year, values.month, values.day].join("-");
}

export function syncWorkspaceDate(desk: Desk, now: Date): Desk {
  if (desk.dateMode === "demo") return desk;
  return { ...desk, dateMode: "live", date: workspaceDate(now) };
}

export const states = [
  "On track",
  "Needs review",
  "Delayed",
  "Dispatched",
  "Received",
];
export function sample(): Desk {
  const names = ["PackCo", "FillPro", "LabelHub", "BoxWorks"];
  return {
    date: demoDate,
    vendors: names.map((name) => ({ name, email: "", phone: "" })),
    messages: [],
    log: [],
    minutes: [],
    orders: [
      {
        id: "PO-101",
        supplier: names[0],
        item: "Bottles",
        qty: 3000,
        due: "2027-01-12",
        state: "On track",
        note: "Original supplier status: On track.",
        needs: [],
      },
      {
        id: "PO-102",
        supplier: names[0],
        item: "SPF tubes",
        qty: 3000,
        due: "2027-01-15",
        state: "Needs review",
        note: "Artwork query open",
        needs: [],
      },
      {
        id: "PO-103",
        supplier: names[1],
        item: "Filling",
        qty: 3000,
        due: "2027-02-02",
        state: "On track",
        note: "No update. Needs bottles and labels.",
        needs: ["PO-101", "PO-104"],
      },
      {
        id: "PO-104",
        supplier: names[2],
        item: "Labels",
        qty: 11000,
        due: "2027-01-10",
        state: "Delayed",
        note: "Four days late at the initial snapshot.",
        needs: [],
      },
      {
        id: "PO-105",
        supplier: names[3],
        item: "Cartons",
        qty: 11000,
        due: "2027-01-18",
        state: "On track",
        note: "Proof approved",
        needs: [],
      },
    ],
  };
}
export const day = (d: string) =>
  new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
    year: "numeric",
  });
export const days = (a: string, b: string) =>
  Math.round((Date.parse(a) - Date.parse(b)) / 86400000);
export const get = (d: Desk, id: string) => d.orders.find((o) => o.id === id)!;
export const missing = (d: Desk, o: Order) =>
  o.needs.map((id) => get(d, id)).filter((x) => x.state !== "Received");
export function status(d: Desk, o: Order) {
  if (o.state === "Received") return "Received";
  if (o.state === "Delayed") return "Delayed";
  if (days(d.date, o.due) > 0) return "Confirm receipt";
  if (missing(d, o).length) return "Inputs pending";
  if (o.needs.length && o.state === "On track") return "Confirm slot";
  return o.state;
}
export const group = (d: Desk, o: Order) => {
  let s = status(d, o);
  return s === "Received"
    ? 3
    : s === "Delayed"
      ? 1
      : ["On track", "Dispatched"].includes(s)
        ? 4
        : 2;
};
export const priority = (d: Desk) =>
  [...d.orders].sort(
    (a, b) =>
      [0, 1, 2, 5, 4][group(d, a)] - [0, 1, 2, 5, 4][group(d, b)] ||
      a.due.localeCompare(b.due),
  );
export const match = (o: Order, q: string) =>
  [o.id, o.item, o.supplier].some((s) =>
    s.toLowerCase().includes(q.trim().toLowerCase()),
  );
export function draft(d: Desk, o: Order) {
  const inputs = missing(d, o),
    s = status(d, o);
  const ask =
    s === "Delayed"
      ? "Please share the reason for the delay, the revised delivery date and whether a partial dispatch is possible."
      : s === "Confirm receipt"
        ? "Can you confirm delivery with proof of receipt, or provide a revised arrival date?"
        : inputs.length
          ? "Please confirm the slot and when you need " +
            inputs.map((x) => x.item).join(" and ") +
            "."
          : s === "Confirm slot"
            ? "All required inputs are accounted for. Please reconfirm the production slot."
            : s === "Dispatched"
              ? "Please share tracking details and the expected arrival date."
              : /artwork/i.test(o.note)
                ? "Please clarify the artwork question and confirm whether the deadline is achievable."
                : "Please confirm the dispatch plan and expected delivery date.";
  return (
    "Hi " +
    o.supplier +
    " team,\n\nFollowing up on " +
    o.id +
    " for " +
    o.qty.toLocaleString("en-IN") +
    " units of " +
    o.item +
    ", due " +
    day(o.due) +
    ". " +
    ask +
    "\n\nThanks,\nGlowkind"
  );
}
const words = (s: string) => s.toLowerCase().match(/[a-z0-9]+/g) || [];
function predict(s: string, classes: Record<string, string>) {
  const examples = Object.entries(classes).map(([label, text]) => ({
    label,
    v: words(text),
  }));
  const vocab = new Set(examples.flatMap((x) => x.v)),
    tokens = words(s).filter((w) => vocab.has(w));
  const scores = examples
    .map(({ v, label }) => ({
      label,
      n: tokens.reduce(
        (n, t) =>
          n +
          Math.log(
            (1 + v.filter((x) => x === t).length) / (v.length + vocab.size),
          ),
        0,
      ),
    }))
    .sort((a, b) => b.n - a.n);
  return scores[0].n - scores[1].n > 0.4 ? scores[0].label : "";
}
export function classify(s: string) {
  const unsure = "Uncertain. Verify the reply manually.";
  if (
    /\b(not|no|never|cannot|yet|maybe|if|t|might|could|will be delivered)\b|\?/i.test(
      s,
    )
  )
    return unsure;
  const label = predict(s, {
    Delay:
      "delay delayed late rescheduled postponed delayed shortage missed behind overdue",
    Dispatch:
      "shipped dispatch tracking courier transit sent departed dispatched dispatched shipment",
    "Delivery claim":
      "delivered received signed arrived receipt delivered unloaded",
    Clarification:
      "artwork approval proof clarify question clarification design file need pending",
  });
  return label
    ? label + " suggested. Verify before changing the order."
    : unsure;
}
export function answer(d: Desk, question: string) {
  const q = question.toLowerCase().trim(),
    list = priority(d);
  let rows = list.filter((o) =>
    [o.id, o.supplier, o.item].some((x) => q.includes(x.toLowerCase())),
  );
  const intent = /\b(delays?|delayed|overdue|late|behind)\b/.test(q)
    ? "late"
    : /\b(blocked|blocks?|blocking|depends|dependency|dependencies|inputs|risk|stuck|waiting)\b/.test(
          q,
        )
      ? "blocked"
      : /\b(received|completed|delivered)\b/.test(q)
        ? "received"
        : /\b(attention|review|urgent|priority|chase|first|next|follow|contact)\b/.test(
              q,
            )
          ? "review"
          : predict(q, {
              late: "delayed overdue delay late behind delays",
              blocked:
                "blocked blocks blocking depends dependency dependencies inputs risk stuck waiting",
              received: "received completed delivered",
              review:
                "attention review urgent priority chase first next follow contact today",
              all: "all orders summary overview list open suppliers",
            });
  if (/\bpo-\d+/i.test(q) && !rows.length)
    return { text: "I could not find that PO. Check the number.", rows: [] };
  let text = "";
  if (rows.length) {
    const source = rows.slice();
    const related = list.filter((o) =>
      source.some((x) => x.needs.includes(o.id) || o.needs.includes(x.id)),
    );
    rows = [...new Set([...rows, ...related])];
    text = source
      .map(
        (o) =>
          o.id +
          " · " +
          o.item +
          " · " +
          status(d, o) +
          ". " +
          (missing(d, o).length
            ? "Waiting for " +
              missing(d, o)
                .map((x) => x.item + " (" + x.id + ")")
                .join(" and ") +
              ". "
            : "") +
          (o.state !== "Received" && list.some((x) => x.needs.includes(o.id))
            ? "Needed by " +
              list
                .filter((x) => x.needs.includes(o.id))
                .map((x) => x.id)
                .join(", ") +
              ". "
            : ""),
      )
      .join(" ");
  } else if (intent === "late") {
    rows = list.filter((o) => group(d, o) === 1);
    text =
      rows.length +
      (rows.length === 1 ? " confirmed delay. " : " confirmed delays. ") +
      list.filter((o) => status(d, o) === "Confirm receipt").length +
      (list.filter((o) => status(d, o) === "Confirm receipt").length === 1
        ? " past-due order needs a receipt check."
        : " past-due orders still need receipt checks.");
  } else if (intent === "blocked") {
    rows = list.filter((o) => missing(d, o).length);
    text =
      rows
        .map(
          (o) =>
            o.id +
            " needs " +
            missing(d, o)
              .map((x) => x.item + " from " + x.supplier)
              .join(" and ") +
            ".",
        )
        .join(" ") || "No pending dependencies.";
  } else if (intent === "received") {
    rows = list.filter((o) => group(d, o) === 3);
    text = rows.length + " orders marked received.";
  } else if (intent === "review") {
    rows = list.filter((o) => group(d, o) <= 2);
    text = rows.length
      ? "Start with " +
        rows[0].supplier +
        " for " +
        rows[0].id +
        ". " +
        status(d, rows[0]) +
        "."
      : "No urgent follow-ups.";
  } else if (intent === "all") {
    rows = list.filter((o) => !q.includes("open") || o.state !== "Received");
    text =
      rows.length +
      " orders across " +
      new Set(rows.map((o) => o.supplier)).size +
      " suppliers.";
  } else
    text =
      "Try a PO number, item or supplier, or ask about delays, pending inputs or follow-ups.";
  return { text, rows };
}
