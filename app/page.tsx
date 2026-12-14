"use client";
import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  LayoutDashboard,
  Package,
  Truck,
  Sparkles,
  Mail,
  ChartNoAxesCombined,
  History,
  Plus,
  Download,
  Upload,
  Search,
  X,
  CalendarDays,
  ChevronRight,
  Clock,
  CheckCircle2,
  CircleAlert,
  ClipboardList,
  RefreshCw,
  Leaf,
  LogOut,
  Copy,
  Link2,
  MessageCircle,
  FileText,
} from "lucide-react";
import {
  type Desk, demoDate, workspaceTimeZone,
  type Order,
  type Message,
  day,
  days,
  states,
  group,
  priority,
  status,
  missing,
  get,
  draft,
  classify,
  match,
  answer,
} from "@/lib/desk";
import { download, readFile, sheetRows, fields } from "@/lib/sheets";
const pages = [
  "Dashboard",
  "Purchase Orders",
  "Suppliers",
  "AI Assistant",
  "Follow-ups",
  "Reports",
];
const icons = [
  LayoutDashboard,
  Package,
  Truck,
  Sparkles,
  Mail,
  ChartNoAxesCombined,
];
const labels = [
  "All orders",
  "Delayed",
  "Needs review",
  "Received",
  "On track",
];
const marks = [ClipboardList, CircleAlert, Clock, CheckCircle2];
const slugs = pages.map((p) => p.toLowerCase().replaceAll(" ", "-"));
type Data = { d: Desk; rev: number; owner: boolean };
const datetime = (v: string) =>
  new Date(v).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeZone: workspaceTimeZone,
    timeStyle: "short",
  });
const num = (v: number) => v.toLocaleString("en-IN");
function Form({
  children,
  submit,
  label = "Save",
}: {
  children: ReactNode;
  submit: (f: FormData) => void;
  label?: string;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget));
      }}
    >
      {children}
      <button className="primary wide">{label}</button>
    </form>
  );
}
function Popup({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <header>
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export default function DeskApp() {
  const [legacy, Legacy] = useState<string[]>([]);
  const [data, set] = useState<Data>(),
    [error, err] = useState(""),
    [busy, wait] = useState(false),
    [toast, say] = useState(""),
    [page, P] = useState(0),
    [mode, M] = useState(false),
    [q, Q] = useState(""),
    [filter, F] = useState(0),
    [popup, H] = useState(""),
    [id, I] = useState(""),
    [body, B] = useState(""),
    [reply, R] = useState(""),
    [result, T] = useState(""),
    [question, A] = useState(""),
    [prompt, U] = useState(""),
    [batch, J] = useState<Order[]>([]),
    [tab, W] = useState("All");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function notice(s: string) {
    say(s);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => say(""), 3500);
  }
  function close() {
    H("");
    err("");
  }
  function nav(p: number) {
    close();
    P(p);
    history.pushState(null, "", "#" + slugs[p]);
    Q("");
    F(0);
    W("All");
    window.scrollTo(0, 0);
  }
  async function load() {
    err("");
    wait(true);
    try {
      const r = await fetch("/api/desk", { cache: "no-store" });
      if (!r.ok)
        throw Error(
          r.status === 401
            ? "Sign in to access the private workspace."
            : "Could not load workspace. Try again.",
        );
      set(await r.json());
    } catch (e) {
      err((e as Error).message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    function hash() {
      P(Math.max(0, slugs.indexOf(location.hash.slice(1))));
      Q("");
      F(0);
      close();
    }
    hash();
    load();
    try {
      const old = JSON.parse(localStorage.getItem("glowV1") || "{}");
      if (Array.isArray(old.log))
        Legacy(old.log.map((x: string[]) => x.join(" · ")));
    } catch {}
    window.addEventListener("hashchange", hash);
    return () => window.removeEventListener("hashchange", hash);
  }, []);
  useEffect(() => {
    if (!data || busy || popup || data.d.dateMode !== "live") return;
    const refresh = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch("/api/desk", {cache: "no-store"});
        if (!response.ok) return;
        const next = (await response.json()) as Data;
        if (!active) return;
        set(current => current && current.rev <= next.rev ? next : current);
      } catch { /* The next refresh can recover from a temporary connection issue. */ }
    };
    let active = true;
    const interval = window.setInterval(refresh, 30_000);
    window.addEventListener("focus", refresh);
    return () => { active = false; window.clearInterval(interval); window.removeEventListener("focus", refresh); };
  }, [data?.d.dateMode, busy, popup]);
  async function save(
    kind: string,
    values: Record<string, unknown> = {},
    success = "Changes saved",
  ) {
    if (busy) return;
    wait(true);
    err("");
    try {
      const r = await fetch("/api/desk", {
        method: "POST",
        headers: { "content-type": "application/json", "x-desk": "1" },
        body: JSON.stringify({
          ...values,
          kind,
          rev: data?.rev,
          restricted: mode,
        }),
      });
      const next = (await r.json()) as Data & { error?: string };
      if (!r.ok)
        throw Error(next.error || "Save failed. Refresh and try again.");
      set(next);
      close();
      notice(success);
      if (kind === "draft") {
        nav(4);
      }
      if (["order", "import", "reset", "vendor"].includes(kind)) {
        F(0);
        Q("");
      }
      if (kind === "reset") {
        A("");
        U("");
        nav(0);
      }
      if (kind === "approve" || kind === "sent") W("All");
    } catch (e) {
      err((e as Error).message);
    } finally {
      wait(false);
    }
  }
  if (!data)
    return (
      <main className="loading">
        <h1>glowkind</h1>
        {error ? (
          <>
            <p>{error}</p>
            <button onClick={load}>Retry</button>{" "}
            <a href="/signin-with-chatgpt?return_to=/" target="_top">
              Sign in
            </a>
          </>
        ) : (
          <p>Loading supplier desk…</p>
        )}
      </main>
    );
  const { d, owner } = data,
    boss = owner && !mode,
    all = priority(d),
    o = get(d, id),
    vendor = d.vendors.find((v) => v.name === id);
  const filtered = all.filter(
    (x) => (!filter || group(d, x) === filter) && match(x, q),
  );
  const active = all.filter((x) => x.state !== "Received"),
    target = active.find((x) => x.needs.length > 0),
    needs = target ? missing(d, target) : [],
    focus = needs.length
      ? all.find((x) => needs.includes(x))
      : target || active[0];
  const messages = d.messages,
    waiting = messages.filter((m) => m.status === "Draft").length;
  const week = d.minutes.filter(
      (m) => days(d.date, m.date) >= 0 && days(d.date, m.date) < 7,
    ),
    spent = week.reduce((s, m) => s + m.value, 0);
  function open(key: string, item = "") {
    err("");
    I(item);
    H(key);
    R("");
    T("");
    J([]);
  }
  function review(x: Order) {
    open("review", x.id);
  }
  function write(x: Order) {
    open("draft", x.id);
    B(
      messages.find((m) => m.po === x.id && m.status !== "Sent")?.body ||
        draft(d, x),
    );
  }
  function pill(x: Order) {
    return <span className={"badge c" + group(d, x)}>{status(d, x)}</span>;
  }
  function orderList(list: Order[]) {
    return list.length ? (
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                "Supplier / PO",
                "Item",
                "Quantity",
                "Due date",
                "Status",
                "",
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {list.map((x) => (
              <tr key={x.id}>
                <td>
                  <b>{x.supplier}</b>
                  <small>{x.id}</small>
                </td>
                <td>{x.item}</td>
                <td>{num(x.qty)}</td>
                <td>{day(x.due)}</td>
                <td>
                  {pill(x)}
                  {x.state === "Delayed" && days(d.date, x.due) > 0 && (
                    <small>{days(d.date, x.due)} days late</small>
                  )}
                </td>
                <td>
                  <button onClick={() => review(x)}>Review</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <p className="empty">No matching orders. Check the search or filter.</p>
    );
  }
  function stats() {
    return (
      <div className="stats">
        {marks.map((Icon, i) => (
          <button
            key={i}
            className={filter === i ? "selected" : ""}
            onClick={() => {
              F(i);
              Q("");
            }}
          >
            <span className={"symbol c" + i}>
              <Icon />
            </span>
            <div>
              <small>{labels[i]}</small>
              <strong>
                {i ? all.filter((x) => group(d, x) === i).length : all.length}
              </strong>
            </div>
          </button>
        ))}
      </div>
    );
  }
  function search(placeholder: string) {
    return (
      <div className="search">
        <Search />
        <input
          type="search"
          value={q}
          onChange={(e) => Q(e.target.value)}
          aria-label={placeholder}
          placeholder={placeholder}
        />
      </div>
    );
  }
  const orderPanel = (
    <section>
      <header>
        <h2>
          {labels[filter]} <em>{filtered.length}</em>
        </h2>
        {search("Search supplier, item or PO")}
      </header>
      {orderList(filtered)}
    </section>
  );
  function flow(x: Order) {
    return (
      <button className="node" onClick={() => review(x)}>
        <span>
          {x.item} <small>{x.id}</small>
        </span>
        {pill(x)}
      </button>
    );
  }
  const response = answer(d, question);
  function message(m: Message) {
    const x = get(d, m.po),
      v = d.vendors.find((v) => v.name === x.supplier)!;
    return (
      <article key={m.id}>
        <header>
          <h3>
            {x.supplier} · {m.po}
          </h3>
          <span className={"badge c" + (m.status === "Draft" ? 2 : 3)}>
            {m.status}
          </span>
        </header>
        <small>
          {v.email || "Choose email recipient manually"} ·{" "}
          {v.phone || "Choose WhatsApp recipient manually"}
        </small>
        <p className="letter">{m.body}</p>
        <small>{datetime(m.stamp)}</small>
        <div className="actions">
          <button onClick={() => review(x)}>Review order</button>
          {m.status !== "Sent" && (
            <button onClick={() => write(x)}>Edit draft</button>
          )}
          {m.status === "Draft" &&
            (boss ? (
              <button
                className="primary"
                onClick={() =>
                  save(
                    "approve",
                    { id: m.id },
                    "Approved. Send manually when ready.",
                  )
                }
              >
                Approve draft
              </button>
            ) : (
              <small>Awaiting founder approval</small>
            ))}
          {m.status === "Approved" && (
            <>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(m.body);
                    notice("Copied");
                  } catch {
                    notice("Select and copy the message manually.");
                  }
                }}
              >
                <Copy />
                Copy
              </button>
              <a
                className="btn"
                href={
                  "mailto:" +
                  encodeURIComponent(v.email).replace("%40", "@") +
                  "?subject=" +
                  encodeURIComponent(m.po + " follow-up") +
                  "&body=" +
                  encodeURIComponent(m.body)
                }
              >
                <Mail />
                Email
              </a>
              <a
                className="btn"
                href={
                  "https://wa.me/" +
                  v.phone.replace(/\D/g, "") +
                  "?text=" +
                  encodeURIComponent(m.body)
                }
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle />
                WhatsApp
              </a>
              <button className="primary" onClick={() => open("sent", m.id)}>
                Mark sent
              </button>
            </>
          )}
        </div>
      </article>
    );
  }
  const nextId =
    "PO-" + (1 + Math.max(100, ...all.map((x) => Number(x.id.slice(3)))));
  const report = [
    ["Metric", "Value"],
    [d.dateMode === "live" ? "Live date (IST)" : "Demo date", d.date],
    ["All orders", all.length],
    ["Delayed", all.filter((x) => group(d, x) === 1).length],
    ["Received", all.length - active.length],
    ["Drafts", waiting],
    ["Marked sent", messages.filter((m) => m.status === "Sent").length],
    ["Baseline minutes", 360],
    ["Target minutes", 60],
    ["Logged minutes (7 days)", week.length ? spent : "Unmeasured"],
    [],
    ["Supplier", "Total", "Open", "Confirmed delayed", "Received"],
    ...d.vendors.map((v) => {
      const rows = all.filter((x) => x.supplier === v.name);
      return [
        v.name,
        rows.length,
        rows.filter((x) => x.state !== "Received").length,
        rows.filter((x) => x.state === "Delayed").length,
        rows.filter((x) => x.state === "Received").length,
      ];
    }),
  ];
  const alerts = (
    <>
      {error && (
        <div className="error" role="alert">
          {error}{" "}
          {error.includes("efresh") && (
            <button
              onClick={() => {
                close();
                load();
              }}
            >
              Refresh
            </button>
          )}
        </div>
      )}
    </>
  );
  return (
    <div className="shell" aria-busy={busy}>
      <aside>
        <div className="brand">
          <Leaf />
          glowkind
        </div>
        <small className="eyebrow">Supplier desk</small>
        <nav>
          {pages.map((p, i) => {
            const Icon = icons[i];
            return (
              <button
                key={p}
                onClick={() => nav(i)}
                className={page === i ? "on" : ""}
              >
                <Icon />
                {p}
                {i === 4 && waiting > 0 && <em>{waiting}</em>}
              </button>
            );
          })}
        </nav>
        <div className="asideBottom">
          <small>Private workspace</small>
          <b>{boss ? "Founder" : "Operations manager"}</b>
          {owner && (
            <button
              onClick={() => {
                M(!mode);
                close();
                notice("Role view changed. Data is shared.");
              }}
            >
              {mode ? "Return to founder" : "View as operations"}
            </button>
          )}
          <a href="/signout-with-chatgpt?return_to=/" target="_top">
            <LogOut />
            Sign out
          </a>
        </div>
      </aside>
      <main>
        <div className="top">
          <button onClick={() => open("date")}>
            <CalendarDays />
            {day(d.date)} · {d.dateMode === "live" ? "Live · IST" : "Demo"}
          </button>
          <div className="actions">
            <button onClick={load} aria-label="Refresh workspace">
              <RefreshCw />
            </button>
            <button onClick={() => open("log")}>
              <History />
              Activity
            </button>
          </div>
        </div>
        <header className="heading">
          <div>
            <h1>{pages[page]}</h1>
            <p>
              {
                [
                  "Track deliveries and check what could hold up production.",
                  "Review orders, deadlines and required inputs.",
                  "Manage supplier contacts and review their open orders.",
                  "Ask about the orders in this workspace.",
                  "Prepare, approve and send supplier messages manually.",
                  "Measure supplier follow-up time against the 30-day goal.",
                ][page]
              }
            </p>
          </div>
          <div className="actions">
            {page === 1 && (
              <>
                {boss && (
                  <button onClick={() => open("import")}>
                    <Upload />
                    Import
                  </button>
                )}
                <button
                  disabled={!filtered.length}
                  onClick={() => download("orders", sheetRows(filtered))}
                >
                  <Download />
                  Excel
                </button>
              </>
            )}
            {page < 2 && (
              <button className="primary" onClick={() => open("new")}>
                <Plus />
                New order
              </button>
            )}
            {page === 2 && (
              <button className="primary" onClick={() => open("vendor")}>
                <Plus />
                New supplier
              </button>
            )}
            {page === 4 && (
              <button
                disabled={!active.length}
                className="primary"
                onClick={() => open("choose")}
              >
                <Plus />
                New draft
              </button>
            )}
            {page === 5 && (
              <>
                <button onClick={() => download("report", report)}>
                  <Download />
                  Excel report
                </button>
                <button className="primary" onClick={() => open("time")}>
                  <Clock />
                  Log time
                </button>
              </>
            )}
          </div>
        </header>
        {!popup && alerts}
        {page === 0 && (
          <>
            {stats()}
            {focus ? (
              <section className="feature">
                <div>
                  <div className="eyebrow">
                    <Link2 />
                    Production check
                  </div>
                  <h2>
                    {target
                      ? needs.length
                        ? "Waiting for " + needs.map((x) => x.item.toLowerCase()).join(" and ")
                        : "All inputs received"
                      : "Next order to review"}
                  </h2>
                  <p>
                    {target
                      ? target.supplier +
                        " has a " +
                        target.item.toLowerCase() +
                        " order due " +
                        day(target.due) +
                        ". "
                      : ""}
                    {needs.length
                      ? "Follow up with " + focus.supplier + " first."
                      : focus.supplier + " · " + status(d, focus)}
                  </p>
                  <button onClick={() => review(focus)}>
                    Review {focus.id}
                  </button>
                </div>
                {target && (
                  <div className="flow">
                    <div>
                      {target.needs.map((k) => (
                        <div key={k}>{flow(get(d, k))}</div>
                      ))}
                    </div>
                    <ChevronRight />
                    {flow(target)}
                  </div>
                )}
              </section>
            ) : (
              <section className="pad">All orders received.</section>
            )}
            {orderPanel}
          </>
        )}
        {page === 1 && (
          <>
            {stats()}
            {orderPanel}
          </>
        )}
        {page === 2 && (
          <>
            <header>
              <h2>{d.vendors.length} suppliers</h2>
              {search("Search supplier")}
            </header>
            <div className="cards">
              {d.vendors
                .filter((v) =>
                  v.name.toLowerCase().includes(q.trim().toLowerCase()),
                )
                .map((v) => {
                  const list = all.filter((x) => x.supplier === v.name);
                  return (
                    <section key={v.name} className="pad">
                      <header>
                        <h2>{v.name}</h2>
                        <span className="symbol c0">
                          <Truck />
                        </span>
                      </header>
                      <p>
                        {v.email || "No email saved"}
                        <br />
                        {v.phone || "No phone saved"}
                      </p>
                      <p>
                        {list.filter((x) => x.state !== "Received").length} open
                        · {list.filter((x) => x.state === "Delayed").length}{" "}
                        delayed
                      </p>
                      <div className="actions">
                        <button
                          onClick={() => {
                            nav(1);
                            Q(v.name);
                          }}
                        >
                          View orders
                        </button>
                        <button onClick={() => open("vendor", v.name)}>
                          Edit contact
                        </button>
                      </div>
                    </section>
                  );
                })}
            </div>
            {!d.vendors.some((v) =>
              v.name.toLowerCase().includes(q.trim().toLowerCase()),
            ) && <p>No matching suppliers.</p>}
          </>
        )}
        {page === 3 && (
          <>
            <section className="pad">
              <h2>
                <Sparkles /> Order assistant
              </h2>
              <p>
                Local intent classifier and order lookup. Answers use the
                current records. No external AI service.
              </p>
              <form
                className="ask"
                onSubmit={(e) => {
                  e.preventDefault();
                  A(prompt.trim());
                }}
              >
                <input
                  required
                  aria-label="Ask about orders"
                  placeholder="What is blocking Filling?"
                  value={prompt}
                  onChange={(e) => U(e.target.value)}
                  maxLength={300}
                />
                <button className="primary" disabled={!prompt.trim()}>
                  Ask
                </button>
              </form>
              <div className="actions">
                {[
                  "Who should I contact first?",
                  "Which orders are delayed?",
                  "What is blocking Filling?",
                  "Show open orders",
                ].map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      A(s);
                      U(s);
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </section>
            {question && (
              <section>
                <div className="pad">
                  <h3>{question}</h3>
                  <p>{response.text}</p>
                </div>
                {response.rows.length > 0 && orderList(response.rows)}
              </section>
            )}
          </>
        )}
        {page === 4 && (
          <>
            <div className="actions tabs">
              {["All", "Draft", "Approved", "Sent"].map((v) => (
                <button
                  className={tab === v ? "primary" : ""}
                  onClick={() => W(v)}
                  key={v}
                >
                  {v} ·{" "}
                  {messages.filter((x) => v === "All" || x.status === v).length}
                </button>
              ))}
            </div>
            <section>
              {messages
                .filter((x) => tab === "All" || x.status === tab)
                .map(message)}
              {!messages.some((x) => tab === "All" || x.status === tab) && (
                <div className="empty">
                  <Mail />
                  <h2>No messages here yet</h2>
                  <p>Create a draft from an open purchase order.</p>
                </div>
              )}
            </section>
          </>
        )}
        {page === 5 && (
          <>
            <section className="pad">
              <h2>Weekly follow-up time</h2>
              <p>
                Seven days ending {day(d.date)}. Log all supplier work,
                including manual messages.
              </p>
              {(
                [
                  ["Baseline", 360],
                  ["Day 30 target", 60],
                  ["Logged", week.length ? spent : null],
                ] as const
              ).map(([s, n]) => (
                <div className="bar" key={s}>
                  <b>{s}</b>
                  <div>
                    <i
                      style={{
                        width: ((n || 0) / Math.max(360, spent)) * 100 + "%",
                      }}
                    />
                  </div>
                  {n === null ? "No entries" : n + " min"}
                </div>
              ))}
              <small>
                The goal is to save 5 hours per week (83%). Logged entries may
                cover only part of the week.
              </small>
            </section>
            <section>
              <header>
                <h2>Supplier performance</h2>
              </header>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      {report[10].map((x) => (
                        <th key={x}>{x}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {report.slice(11).map((r) => (
                      <tr key={r[0]}>
                        {r.map((v, j) => (
                          <td key={j}>{v}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section className="pad">
              <h2>Follow-ups</h2>
              <p>
                {waiting} drafts ·{" "}
                {messages.filter((m) => m.status === "Approved").length}{" "}
                approved · {messages.filter((m) => m.status === "Sent").length}{" "}
                marked sent
              </p>
            </section>
          </>
        )}
        {toast && (
          <div role="status" className="toast">
            {toast}
          </div>
        )}
        {popup && (
          <Popup
            key={popup + id}
            title={
              (
                {
                  review: id + " · " + (o?.item || ""),
                  new: "New purchase order",
                  edit: "Edit " + id,
                  vendor: id || "New supplier",
                  log: "Workspace activity",
                  date: "Planning date",
                  reset: "Restore sample data?",
                  time: "Log follow-up time",
                  choose: "Choose an open order",
                  sent: "Confirm manual send",
                  draft: "Follow-up · " + id,
                  import: "Import orders",
                } as Record<string, string>
              )[popup]
            }
            close={close}
          >
            {popup === "review" && o && (
              <>
                <header>
                  <b>
                    {o.supplier} · {num(o.qty)} units
                  </b>
                  {pill(o)}
                </header>
                <p>
                  Due {day(o.due)} · {o.state}
                </p>
                {o.note && <p className="note">{o.note}</p>}
                {o.needs.length > 0 && (
                  <>
                    <h3>Required inputs</h3>
                    {o.needs.map((k) => (
                      <button
                        className="wide"
                        key={k}
                        onClick={() => review(get(d, k))}
                      >
                        {k} · {get(d, k).item} {pill(get(d, k))}
                      </button>
                    ))}
                  </>
                )}
                <div className="actions">
                  <button onClick={() => open("edit", id)}>Edit order</button>
                  {o.state !== "Received" && (
                    <button className="primary" onClick={() => write(o)}>
                      <FileText />
                      Prepare follow-up
                    </button>
                  )}
                </div>
                <hr />
                <label>
                  Supplier reply
                  <textarea
                    rows={3}
                    maxLength={1500}
                    value={reply}
                    onChange={(e) => {
                      R(e.target.value);
                      T("");
                    }}
                    placeholder="Paste a reply to analyse locally"
                  />
                </label>
                <button
                  disabled={!reply.trim()}
                  onClick={() => T(classify(reply))}
                >
                  <Sparkles />
                  Analyse reply
                </button>
                {result && <p className="note">{result} No changes made.</p>}
                <Form
                  label="Save verified status"
                  submit={(f) =>
                    save("order", {
                      edit: true,
                      value: { ...o, state: f.get("state") },
                    })
                  }
                >
                  <label>
                    Verified order status
                    <select name="state" defaultValue={o.state}>
                      {states.map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <small>
                    Confirm receipt with your team. Order changes clear unsent
                    drafts for this PO.
                  </small>
                </Form>
              </>
            )}
            {["new", "edit"].includes(popup) && (
              <Form
                label={o ? "Save order" : "Create order"}
                submit={(f) =>
                  save("order", {
                    edit: !!o,
                    value: {
                      ...Object.fromEntries(f),
                      qty: Number(f.get("qty")),
                      needs: f.getAll("needs"),
                    },
                  })
                }
              >
                <div className="pair">
                  <label>
                    PO number
                    <input
                      required
                      name="id"
                      pattern="PO-[0-9]{1,10}"
                      readOnly={!!o}
                      defaultValue={o?.id || nextId}
                    />
                  </label>
                  <label>
                    Supplier
                    <select
                      required
                      name="supplier"
                      defaultValue={o?.supplier || ""}
                    >
                      <option value="">Select supplier</option>
                      {d.vendors.map((v) => (
                        <option key={v.name}>{v.name}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <label>
                  Item
                  <input
                    name="item"
                    required
                    maxLength={80}
                    defaultValue={o?.item}
                  />
                </label>
                <div className="pair">
                  <label>
                    Quantity
                    <input
                      name="qty"
                      required
                      type="number"
                      min={1}
                      max={99999999}
                      defaultValue={o?.qty}
                    />
                  </label>
                  <label>
                    Due date
                    <input
                      type="date"
                      name="due"
                      required
                      defaultValue={o?.due || d.date}
                    />
                  </label>
                </div>
                <label>
                  Status
                  <select name="state" defaultValue={o?.state}>
                    {states.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Notes
                  <textarea
                    name="note"
                    maxLength={500}
                    defaultValue={o?.note}
                  />
                </label>
                <b>Required inputs</b>
                <div className="checks">
                  {all
                    .filter((x) => x.id !== id)
                    .map((x) => (
                      <label key={x.id}>
                        <input
                          type="checkbox"
                          name="needs"
                          value={x.id}
                          defaultChecked={o?.needs.includes(x.id)}
                        />
                        {x.id} · {x.item}
                      </label>
                    ))}
                </div>
                {o && (
                  <small>Changes clear unsent drafts for this order.</small>
                )}
              </Form>
            )}
            {popup === "vendor" && (
              <Form
                submit={(f) =>
                  save("vendor", { old: id, value: Object.fromEntries(f) })
                }
              >
                <label>
                  Supplier name
                  <input
                    name="name"
                    readOnly={!!id}
                    defaultValue={vendor?.name}
                    required
                    maxLength={80}
                  />
                </label>
                <label>
                  Email (optional)
                  <input
                    type="email"
                    name="email"
                    defaultValue={vendor?.email}
                  />
                </label>
                <label>
                  WhatsApp with country code (optional)
                  <input
                    name="phone"
                    type="tel"
                    pattern="[+]?[0-9]{8,15}"
                    placeholder="+919876543210"
                    defaultValue={vendor?.phone}
                  />
                </label>
                {id && (
                  <small>
                    Changing contacts returns approved messages to drafts for
                    review.
                  </small>
                )}
              </Form>
            )}
            {popup === "log" && (
              <>
                {boss && (
                  <button onClick={() => open("reset")}>Reset demo</button>
                )}
                {!d.log.length && <p>No changes yet.</p>}
                {legacy.length > 0 && (
                  <details>
                    <summary>Previous demo history on this device</summary>
                    <p>
                      Only visible in this browser. Review before applying any
                      old updates to the shared orders.
                    </p>
                    {legacy.map((x, i) => (
                      <p key={i}>{x}</p>
                    ))}
                  </details>
                )}
                {d.log.map((x, i) => (
                  <article key={i}>
                    <b>{x.text}</b>
                    <small>
                      {x.who} · {datetime(x.stamp)}
                    </small>
                  </article>
                ))}
              </>
            )}
            {popup === "reset" && (
              <>
                <p>
                  This will replace shared orders, suppliers, messages, time
                  logs and activity with the five sample orders. It cannot be
                  undone.
                </p>
                <button onClick={() => save("reset", {}, "Demo restored")}>
                  Reset shared workspace
                </button>
              </>
            )}
            {popup === "date" && (
              <>
                {boss && d.dateMode !== "live" && (
                  <button onClick={() => save("date", {mode: "live"})}>Use live date (IST)</button>
                )}
                <p>
                  Live mode uses the server’s date in India. Demo mode uses a
                  fixed date for the case study. This setting applies to everyone in the workspace.
                </p>
                {boss && (
                  <Form label="Switch to demo date" submit={(f) => save("date", { mode: "demo", value: f.get("date") })}>
                    <label>
                      Planning date
                      <input
                        required
                        type="date"
                        name="date"
                        defaultValue={d.dateMode === "live" ? demoDate : d.date}
                      />
                    </label>
                  </Form>
                )}
              </>
            )}
            {popup === "time" && (
              <Form
                submit={(f) => save("time", { value: Number(f.get("value")), date: d.date })}
              >
                <label>
                  Minutes worked on {day(d.date)}
                  <input
                    type="number"
                    min={1}
                    max={1440}
                    required
                    name="value"
                  />
                </label>
              </Form>
            )}
            {popup === "choose" &&
              active.map((x) => (
                <button className="wide" key={x.id} onClick={() => write(x)}>
                  {x.id} · {x.item} · {x.supplier}
                </button>
              ))}
            {popup === "draft" && (
              <>
                <p>
                  Review the template and edit before approval. Saving replaces
                  any unsent draft and requires fresh approval.
                </p>
                <label>
                  Message
                  <textarea
                    rows={9}
                    value={body}
                    onChange={(e) => B(e.target.value)}
                    maxLength={1600}
                  />
                </label>
                <button onClick={() => B(draft(d, o))}>Restore template</button>
                <button
                  className="primary wide"
                  disabled={!body.trim()}
                  onClick={() =>
                    save("draft", { po: id, body }, "Draft saved for approval")
                  }
                >
                  Save draft
                </button>
              </>
            )}
            {popup === "sent" && (
              <>
                <p>
                  Only confirm after sending the approved message in your email
                  or WhatsApp app. This records your confirmation.
                </p>
                <button
                  className="primary"
                  onClick={() => save("sent", { id })}
                >
                  I sent this message
                </button>
              </>
            )}
            {popup === "import" && (
              <>
                <p>
                  Use the first worksheet of an Excel file or CSV. New PO
                  numbers only. New suppliers will be added automatically.
                </p>
                <button
                  onClick={() =>
                    download("template", [
                      fields,
                      [
                        "PO-106",
                        "PackCo",
                        "Caps",
                        3000,
                        "2027-01-20",
                        "On track",
                        "",
                        "",
                      ],
                    ])
                  }
                >
                  <Download />
                  Excel template
                </button>
                <label>
                  Orders file
                  <input
                    type="file"
                    accept=".xlsx,.csv"
                    onChange={async (e) => {
                      J([]);
                      err("");
                      const file = e.target.files?.[0];
                      if (file)
                        try {
                          J(await readFile(file));
                        } catch (ex) {
                          err(
                            (ex as Error).message ||
                              "Cannot read file. Use the template.",
                          );
                        }
                    }}
                  />
                </label>
                <small>
                  Up to 200 orders. Use YYYY-MM-DD and separate input IDs with
                  semicolons.
                </small>
                {batch.length > 0 && (
                  <>
                    <div className="checks">
                      {batch.map((x, i) => (
                        <p key={i}>
                          {x.id} · {x.supplier} · {x.item} × {x.qty}
                        </p>
                      ))}
                    </div>
                    <button
                      className="primary wide"
                      onClick={() => save("import", { value: batch })}
                    >
                      Import {batch.length} orders
                    </button>
                  </>
                )}
              </>
            )}
            {alerts}
          </Popup>
        )}
      </main>
    </div>
  );
}
