import { createEnrollment } from "@/lib/server/enrollments";

// POST /api/enrollments -> checks everything again, holds the spots for 10 minutes and sets the price.
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, errors: { _form: "Send the enrolment as JSON." } }, { status: 400 });
  }
  const result = await createEnrollment(body);
  return Response.json(result, { status: result.ok ? 201 : 422 });
}
