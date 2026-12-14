import { env } from "cloudflare:workers";
import { sample, syncWorkspaceDate } from "@/lib/desk";
import { change } from "@/lib/actions";
import { ZodError } from "zod";
export const dynamic = "force-dynamic";
const respond = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
async function handle(req: Request) {
  const db = (env as unknown as { DB: D1Database }).DB;
  const h = req.headers,
    uid = h.get("oai-authenticated-user-id"),
    email = (h.get("oai-authenticated-user-email") || "").toLowerCase();
  const dev = import.meta.env.DEV || (env as { GLOWKIND_LOCAL?: string }).GLOWKIND_LOCAL === "1";
  if (!uid && !dev)
    return respond({ error: "Sign in to open the workspace." }, 401);
  const key = Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email)),
    ),
    (v) => v.toString(16).padStart(2, "0"),
  ).join("");
  const owner =
    dev ||
    key === "4db295454206b47faa774d577fb5227c11ee1807cb5f06a91e3cbe67b5fcb6c5";
  if (
    req.method === "POST" &&
    (!h.get("content-type")?.startsWith("application/json") ||
      h.get("x-desk") !== "1" ||
      h.get("sec-fetch-site") === "cross-site")
  )
    return respond({ error: "Invalid request." }, 403);
  const row = await db
    .prepare("SELECT revision,payload FROM desk WHERE id=1")
    .first<{ revision: number; payload: string }>();
  const now = new Date();
  let rev = row?.revision ?? 0,
    d = syncWorkspaceDate(row ? JSON.parse(row.payload) : sample(), now);
  if (req.method === "POST") {
    const raw = await req.text();
    if (raw.length > 300000)
      return respond({ error: "Import fewer orders at once." }, 413);
    try {
      const a = JSON.parse(raw);
      if (a.rev !== rev)
        return respond(
          { error: "Another session changed the desk. Refresh and try again." },
          409,
        );
      d = change(d, a, owner && !a.restricted, now);
    } catch (e) {
      return respond(
        {
          error:
            e instanceof ZodError
              ? "Check required fields, quantities, dates and contact formats."
              : e instanceof Error
                ? e.message
                : "Invalid update.",
        },
        400,
      );
    }
    const result = await (
      row
        ? db
            .prepare(
              "UPDATE desk SET payload=?,revision=revision+1 WHERE id=1 AND revision=?",
            )
            .bind(JSON.stringify(d), rev)
        : db
            .prepare(
              "INSERT OR IGNORE INTO desk(id,revision,payload) VALUES(1,1,?)",
            )
            .bind(JSON.stringify(d))
    ).run();
    if (!result.meta.changes)
      return respond(
        { error: "Workspace changed. Refresh before saving." },
        409,
      );
    rev++;
  }
  return respond({ d, rev, owner });
}
export { handle as GET, handle as POST };
