import { releaseEnrollment } from "@/lib/server/enrollments";

// DELETE /api/enrollments/:id -> gives held spots back when the parent goes back to change something.
export async function DELETE(_request: Request, ctx: RouteContext<"/api/enrollments/[id]">) {
  const { id } = await ctx.params;
  return Response.json(await releaseEnrollment(id));
}
