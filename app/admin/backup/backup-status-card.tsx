"use client";

import { useTransition } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import type { BackupRun } from "@/lib/backup/state";
import { runBackupNow as runBackupNowAction } from "./actions";

export function BackupStatusCard({
  runs,
  encryption,
  hasTargets,
}: {
  runs: BackupRun[];
  encryption: "on" | "off" | "invalid";
  hasTargets: boolean;
}) {
  const t = useTranslations("admin.backup");
  const format = useFormatter();
  const router = useRouter();
  const { execute: runBackupNow } = useAppMutation(runBackupNowAction);
  const [pending, startTransition] = useTransition();

  // Run history stores "code" or "code: detail"; show the translated message for known codes.
  const describe = (message: string | undefined) => {
    if (!message) return message;
    const [, code, detail] = /^(\w+)(?::\s*([\s\S]*))?$/.exec(message) ?? [];
    const key = `errors.${code}` as Parameters<typeof t>[0];
    if (!code || !t.has(key)) return message;
    return detail ? `${t(key)} (${detail})` : t(key);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("statusTitle")}</CardTitle>
        <CardDescription>
          {encryption === "on" ? t("encryptionOn") : t("encryptionOff")}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {encryption === "invalid" && (
          <Alert variant="destructive">
            <AlertDescription>{t("encryptionInvalid")}</AlertDescription>
          </Alert>
        )}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button
            disabled={pending || !hasTargets}
            onClick={() =>
              startTransition(async () => {
                try {
                  const result = await runBackupNow();
                  if (result.ok) toast.success(t("backupDone"));
                  else toast.error(t("backupPartial"));
                } catch (error) {
                  toast.error(error instanceof Error ? error.message : t("backupPartial"));
                }
                router.refresh();
              })
            }
          >
            {pending ? t("backingUp") : t("backupNow")}
          </Button>
          <Button variant="outline" asChild>
            <a href="/api/backup/download" download>
              {t("download")}
            </a>
          </Button>
        </div>
        <h3 className="text-sm font-medium">{t("history")}</h3>
        {runs.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noRuns")}</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("at")}</TableHead>
                  <TableHead>{t("reason")}</TableHead>
                  <TableHead>{t("result")}</TableHead>
                  <TableHead className="hidden sm:table-cell">{t("file")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {runs.map((run) => {
                  const errors = [
                    describe(run.error),
                    ...run.targets
                      .filter((target) => !target.ok)
                      .map((target) => `${target.location}: ${describe(target.error)}`),
                  ].filter(Boolean);
                  return (
                    <TableRow key={`${run.at}-${run.reason}`}>
                      <TableCell className="whitespace-nowrap">
                        {format.dateTime(new Date(run.at), {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </TableCell>
                      <TableCell>{t(`reasons.${run.reason}`)}</TableCell>
                      <TableCell>
                        <Badge variant={run.ok ? "secondary" : "destructive"}>
                          {run.ok ? t("ok") : t("failed")}
                        </Badge>
                        {errors.length > 0 && (
                          <p className="mt-1 max-w-xs text-xs break-words text-muted-foreground">
                            {errors.join(" · ")}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="hidden font-mono text-xs sm:table-cell">
                        {run.fileName}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
