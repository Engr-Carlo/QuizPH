import { auth } from "@/lib/auth";
import { getTeacherWalletSummary } from "@/lib/teacher-wallet";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "TEACHER") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const summary = await getTeacherWalletSummary(session.user.id);
    return NextResponse.json(summary, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("Failed to load teacher wallet", error);
    return NextResponse.json(
      { error: "Wallet could not be loaded" },
      { status: 500 },
    );
  }
}
