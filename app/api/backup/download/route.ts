import { getSessionUser } from "@/lib/auth/dal";
import { BackupError } from "@/lib/backup/errors";
import { createBackupArchive, withWorkDirectory } from "@/lib/backup/service";
import { getServerTranslator } from "@/lib/i18n/server-translator";

export const dynamic = "force-dynamic";

/** Streams a fresh backup of the live database to the signed-in user. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return new Response(null, { status: 401 });
  try {
    const archive = await withWorkDirectory(createBackupArchive);
    return new Response(new Uint8Array(archive.data), {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${archive.fileName}"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const t = await getServerTranslator("admin.backup.errors");
    const message =
      error instanceof BackupError ? t(error.code) : t("targetFailed");
    return Response.json({ error: message }, { status: 500 });
  }
}
