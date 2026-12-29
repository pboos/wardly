"use client";

import { FieldChangeList } from "./field-change-list";
import { ExistingMemberRow } from "./existing-member-row";
import { MemberRow } from "./member-row";
import { PreviewSection } from "./preview-section";

import { useTransition, useState } from "react";
import { useTranslations } from "next-intl";
import { IconCopy, IconCheck } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldLabel } from "@/components/ui/field";
import { LCR_SCRIPT } from "./lcr-script";
import {
  parseSync as parseSyncAction,
  commitSync as commitSyncAction,
  type SyncDiff,
  type ResolvedPlan,
} from "./actions";
import { useAppMutation } from "@/lib/actions/use-app-mutation";

type Plan =
  | { step: "idle" }
  | { step: "preview"; diff: SyncDiff }
  | {
      step: "done";
      summary: { added: number; moved: number; updated: number };
    };

export function SyncForm() {
  const { execute: parseSync } = useAppMutation(parseSyncAction);
  const { execute: commitSync } = useAppMutation(commitSyncAction);

  const t = useTranslations("admin.sync");
  const tCommon = useTranslations("common");
  const [plan, setPlan] = useState<Plan>({ step: "idle" });
  const [rawText, setRawText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();
  function handleSync() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await parseSync(rawText);
        if ("error" in result) {
          setError(result.error);
          return;
        }
        setPlan({ step: "preview", diff: result });
      } catch (error) {
        setError(error instanceof Error ? error.message : t("previewError"));
      }
    });
  }

  function buildResolvedPlan(): ResolvedPlan {
    if (plan.step !== "preview") return { inserts: [], moves: [], updates: [] };
    return {
      inserts: plan.diff.new,
      moves: plan.diff.moved.map((member) => member.id),
      updates: plan.diff.updated.map(({ existing, incoming, reactivate }) => ({
        ...incoming,
        id: existing.id,
        reactivate,
      })),
    };
  }

  function handleConfirm() {
    if (plan.step !== "preview") return;
    const resolvedPlan = buildResolvedPlan();
    startTransition(async () => {
      try {
        const summary = await commitSync(resolvedPlan);
        setPlan({ step: "done", summary });
      } catch (e) {
        setError(e instanceof Error ? e.message : t("commitError"));
      }
    });
  }

  function handleCancel() {
    setPlan({ step: "idle" });
    setError(null);
  }

  function handleSyncAgain() {
    setPlan({ step: "idle" });
    setRawText("");
    setError(null);
  }

  function handleCopyScript() {
    navigator.clipboard.writeText(LCR_SCRIPT);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  // --- Idle state ---
  if (plan.step === "idle") {
    return (
      <div className="flex flex-col gap-4">
        <Field>
          <FieldLabel htmlFor="json-input">{t("jsonLabel")}</FieldLabel>
          <Textarea
            id="json-input"
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder='[{"externalUuid":"member-uuid","firstName":"John","lastName":"Doe","gender":"male","birthDate":"1990-01-15","email":"john@example.com","isBaptized":true}]'
            className="h-48 resize-none overflow-y-auto font-mono text-xs"
          />
        </Field>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={handleSync} disabled={isPending || !rawText.trim()}>
            {isPending ? t("syncing") : t("sync")}
          </Button>
          <Button variant="outline" onClick={handleCopyScript}>
            {copied ? (
              <IconCheck data-icon="inline-start" />
            ) : (
              <IconCopy data-icon="inline-start" />
            )}
            {copied ? t("copied") : t("copyScript")}
          </Button>
        </div>
      </div>
    );
  }

  // --- Preview state ---
  if (plan.step === "preview") {
    const { diff } = plan;
    return (
      <div className="flex flex-col gap-6">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <PreviewSection
          title={t("newMembers")}
          badgeText={diff.new.length}
          badgeVariant="default"
          emptyText={t("noNewMembers")}
        >
          <div className="flex flex-col gap-1">
            {diff.new.map((m, i) => (
              <MemberRow key={i} member={m} />
            ))}
          </div>
        </PreviewSection>

        <PreviewSection
          title={t("movedOut")}
          badgeText={diff.moved.length}
          badgeVariant="destructive"
          emptyText={t("noMovedOut")}
        >
          <div className="flex flex-col gap-1">
            {diff.moved.map((m) => (
              <ExistingMemberRow key={m.id} member={m} />
            ))}
          </div>
        </PreviewSection>

        <PreviewSection
          title={t("updated")}
          badgeText={diff.updated.length}
          badgeVariant="secondary"
          emptyText={t("noUpdates")}
        >
          <div className="flex flex-col gap-3">
            {diff.updated.map((u, i) => (
              <div key={i} className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">
                    {u.incoming.firstName} {u.incoming.lastName}
                  </span>
                  {u.reactivate && (
                    <Badge variant="outline">{t("returning")}</Badge>
                  )}
                </div>
                <FieldChangeList changes={u.changes} />
              </div>
            ))}
          </div>
        </PreviewSection>

        {diff.unchanged.length > 0 && (
          <PreviewSection
            title={t("unchanged")}
            badgeText={diff.unchanged.length}
            badgeVariant="outline"
            emptyText=""
          >
            <p className="text-sm text-muted-foreground">
              {diff.unchanged
                .map((u) => `${u.first_name} ${u.last_name}`)
                .join(", ")}
            </p>
          </PreviewSection>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={handleConfirm} disabled={isPending}>
            {isPending ? t("committing") : t("confirm")}
          </Button>
          <Button variant="outline" onClick={handleCancel} disabled={isPending}>
            {tCommon("cancel")}
          </Button>
        </div>
      </div>
    );
  }

  // --- Done state ---
  const { summary } = plan;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">
            {t("addedCount", { count: summary.added })}
          </Badge>
          <Badge variant="destructive">
            {t("movedCount", { count: summary.moved })}
          </Badge>
          <Badge variant="secondary">
            {t("updatedCount", { count: summary.updated })}
          </Badge>
        </div>
      </div>
      <Button onClick={handleSyncAgain} variant="outline">
        {t("syncAgain")}
      </Button>
    </div>
  );
}
