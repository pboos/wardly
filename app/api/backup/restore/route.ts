import { getSessionUser } from "@/lib/auth/dal";
import { MAX_BACKUP_BYTES } from "@/lib/backup/config";
import { RESTORE_CONFIRM_HEADER } from "@/lib/backup/constants";
import { BackupError } from "@/lib/backup/errors";
import { restoreBackup } from "@/lib/backup/restore";
import { isBackupBusy } from "@/lib/backup/service";
import { getServerTranslator } from "@/lib/i18n/server-translator";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const uploadGlobal = globalThis as typeof globalThis & {
  wardlyRestoreUploading?: boolean;
};

async function readCapped(request: Request): Promise<Buffer | null> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BACKUP_BYTES) return null;
  if (!request.body) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let total = 0;
  const reader = request.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BACKUP_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

/**
 * Restores an uploaded backup. The raw file is the body (server actions cap
 * bodies at 1 MB); the custom header and octet-stream type force a CORS
 * preflight, so other sites cannot submit it with the user's cookie.
 */
async function handleRestore(request: Request) {
  const t = await getServerTranslator("admin.backup");
  const fail = (message: string, status: number) =>
    Response.json({ error: message }, { status });

  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin") return fail("Forbidden", 403);
  if (request.headers.get("content-type") !== "application/octet-stream") {
    return fail("Unsupported Media Type", 415);
  }
  const user = await getSessionUser();
  if (!user) return fail("Unauthorized", 401);

  const ward = await prisma.ward.findUniqueOrThrow({
    where: { id: user.ward_id },
    select: { name: true },
  });
  let confirmation = "";
  try {
    confirmation = decodeURIComponent(
      request.headers.get(RESTORE_CONFIRM_HEADER) ?? "",
    );
  } catch {
    // Malformed encoding is treated as a mismatch below.
  }
  if (confirmation.trim() !== ward.name) {
    return fail(t("confirmationMismatch"), 400);
  }

  const data = await readCapped(request);
  if (!data) return fail(t("errors.tooLarge"), 413);
  try {
    await restoreBackup(data, "upload");
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof BackupError) {
      return fail(t(`errors.${error.code}`), error.code === "busy" ? 409 : 400);
    }
    return fail(t("errors.targetFailed"), 500);
  }
}

/** Buffers at most one upload at a time so parallel requests cannot exhaust memory. */
export async function POST(request: Request) {
  if (uploadGlobal.wardlyRestoreUploading || isBackupBusy()) {
    const t = await getServerTranslator("admin.backup");
    return Response.json({ error: t("errors.busy") }, { status: 409 });
  }
  uploadGlobal.wardlyRestoreUploading = true;
  try {
    return await handleRestore(request);
  } finally {
    uploadGlobal.wardlyRestoreUploading = false;
  }
}
