import { getCurrentUser } from "@/lib/auth/dal";
import { loadBoard } from "@/lib/callings/load";
import { prisma } from "@/lib/prisma";
import { CallingsView } from "./callings-view";

export default async function CallingsPage() {
  const user = await getCurrentUser();
  const board = await prisma.$transaction((tx) => loadBoard(tx, user.ward_id));
  return <CallingsView board={board} />;
}
