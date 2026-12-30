"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ChoiceField } from "./choice-field";

export function RemovalChoice({
  repeating,
  pending,
  onRemove,
}: {
  repeating: boolean;
  pending: boolean;
  onRemove: (scope: "this" | "future") => Promise<void>;
}) {
  const t = useTranslations("leadershipMeetings.removal");
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<"this" | "future">("this");
  if (!open)
    return (
      <Button
        variant="ghost"
        size="sm"
        disabled={pending}
        onClick={() => setOpen(true)}
      >
        {t("remove")}
      </Button>
    );
  return (
    <div className="flex w-full flex-col gap-3 rounded-md border p-3">
      <ChoiceField
        id="removal-scope"
        label={t("scope")}
        value={scope}
        onChange={(value) => setScope(value === "future" ? "future" : "this")}
        options={[
          { value: "this", label: t("thisMeeting") },
          ...(repeating
            ? [{ value: "future", label: t("future") }]
            : []),
        ]}
      />
      <p className="text-sm text-muted-foreground">
        {scope === "future"
          ? t("futureHint")
          : t("thisHint")}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="destructive"
          size="sm"
          disabled={pending}
          onClick={() => void onRemove(scope)}
        >
          {t("confirm")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={pending}
          onClick={() => setOpen(false)}
        >
          {t("keep")}
        </Button>
      </div>
    </div>
  );
}
