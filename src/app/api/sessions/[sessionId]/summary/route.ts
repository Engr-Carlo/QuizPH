import { auth } from "@/lib/auth";
import { loadSessionSummary } from "@/lib/session-summary";
import { touchUserActivity } from "@/lib/touch-user-activity";
import { NextResponse } from "next/server";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const session = await auth();
  if (!session?.user?.id || session.user.role === "STUDENT") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { sessionId } = await params;
  const result = await loadSessionSummary(
    sessionId,
    session.user.id,
    session.user.role,
  );
  if (result.status !== 200) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  await touchUserActivity(session.user.id);
  return NextResponse.json(result.session, {
    headers: { "Cache-Control": "private, max-age=5" },
  });
}
