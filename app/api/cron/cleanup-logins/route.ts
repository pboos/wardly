import { NextResponse } from "next/server";
import { deleteExpiredLogins } from "@/lib/auth/cleanup";
import { cronRequestAuthorized } from "@/lib/auth/cron";

export async function GET(req: Request) {
  if (!cronRequestAuthorized(req)) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  await deleteExpiredLogins();
  return NextResponse.json({ ok: true });
}
