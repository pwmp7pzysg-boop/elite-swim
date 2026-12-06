import { payEnrollment } from "@/lib/server/enrollments";

// POST /api/enrollments/:id/pay  { number, exp, cvc }  -> demo payment (test cards only).
export async function POST(request: Request, ctx: RouteContext<"/api/enrollments/[id]/pay">) {
  const { id } = await ctx.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, code: "invalid", errors: { _form: "Send the card as JSON." } }, { status: 400 });
  }
  // Simulate the card network so the "Paying…" state is visible.
  await new Promise((r) => setTimeout(r, 900));
  const result = await payEnrollment(id, body);
  const status = result.ok ? 200 : result.code === "not_found" ? 404 : result.code === "invalid" ? 422 : 402;
  return Response.json(result, { status });
}
