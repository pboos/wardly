"use client";

import { useOptimistic, useTransition } from "react";
import { Fragment } from "react";
import { Badge } from "@/components/ui/badge";
import { IconDoorExit } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { setMemberTag as setMemberTagAction } from "./actions";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import { TagBadge } from "./tag-badge";
import { TagPicker } from "./tag-picker";
import type { MemberTag } from "./tags";

export function MemberTags({
  memberId,
  name,
  tagIds,
  tags,
  movedOut = false,
  compact = false,
  disabled = false,
}: {
  memberId: string;
  name: string;
  tagIds: string[];
  tags: MemberTag[];
  movedOut?: boolean;
  compact?: boolean;
  disabled?: boolean;
}) {
  const t = useTranslations("members.memberTags");
  const { execute: setMemberTag } = useAppMutation(setMemberTagAction);

  const [pending, startTransition] = useTransition();
  const [selected, update] = useOptimistic(
    tagIds,
    (ids, change: { id: string; assigned: boolean }) =>
      change.assigned
        ? [...new Set([...ids, change.id])]
        : ids.filter((id) => id !== change.id),
  );
  const assignedTags = tags.filter((tag) => selected.includes(tag.id));
  const summary = [
    ...(movedOut ? [t("movedOutSummary")] : []),
    ...assignedTags.map((tag) => tag.name),
  ].join(", ");
  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-1",
        compact ? "w-1/2 shrink-0 justify-end" : "w-full",
      )}
    >
      <div
        className={cn(
          "min-w-0",
          compact
            ? "truncate text-right"
            : "flex flex-wrap items-center gap-1.5",
        )}
        title={summary || undefined}
      >
        {movedOut && (
          <>
            <Badge variant="secondary" title={t("movedOutTitle")}>
              <IconDoorExit data-icon="inline-start" />
              {t("movedOut")}
            </Badge>
            {compact && " "}
          </>
        )}
        {assignedTags.map((tag) => (
          <Fragment key={tag.id}>
            <TagBadge tag={tag} />
            {compact && " "}
          </Fragment>
        ))}
      </div>
      <TagPicker
        iconOnly
        label={t("editFor", { name })}
        tags={tags}
        selected={selected}
        disabled={pending || disabled}
        onChange={(id, assigned) =>
          startTransition(async () => {
            update({ id, assigned });
            try {
              await setMemberTag(memberId, id, assigned);
            } catch {
              toast.error(t("saveFailed"));
            }
          })
        }
      />
    </div>
  );
}
