"use client";
import { useTranslations } from "next-intl";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  type SundayMeetingItem,
  type SundayMeetingMemberHistory,
  type SundayMeetingSupportText,
} from "@/lib/sunday-meetings/types";
import type { SundayAgendaMove } from "@/lib/sunday-meetings/agenda";
import {
  PERSON_EDITORS,
  personTitle,
  contentLabel,
} from "./sunday-item-editors";
import { SundayItemPersonEditor } from "./sunday-item-person-editor";
import { SundayItemContentEditor } from "./sunday-item-content-editor";
import { SundayTaskText } from "./sunday-task-text";
import { SundayItemActions } from "./sunday-item-actions";
import type { SundayMutationRunner } from "./use-sunday-mutation";

export function SundayLeadingItemRow({
  item,
  people,
  members,
  showSupportText,
  supportText,
  moveUp,
  moveDown,
  pending,
  run,
}: {
  item: SundayMeetingItem;
  people?: SundayMeetingItem[];
  members: SundayMeetingMemberHistory[];
  showSupportText: boolean;
  supportText: SundayMeetingSupportText[];
  moveUp: SundayAgendaMove | null;
  moveDown: SundayAgendaMove | null;
  pending: boolean;
  run: SundayMutationRunner;
}) {
  const t = useTranslations("sundayMeetings");
  const actions = (
    <SundayItemActions
      item={item}
      moveUp={moveUp}
      moveDown={moveDown}
      showSupportText={showSupportText}
      pending={pending}
      run={run}
    />
  );
  if (item.type === "transition") {
    return (
      <li
        className="flex flex-wrap items-center gap-2 py-3"
        aria-label={t("leading.transition")}
      >
        <Separator className="flex-1" />
        {actions}
      </li>
    );
  }
  if (item.metadata?.welcomed) {
    return (
      <li className="flex min-w-0 flex-wrap items-center gap-2 rounded-md border px-3 py-1.5 text-sm">
        <span className="font-medium">{t("items.member_welcome")}</span>
        <Badge variant="secondary">{t("leading.welcomed")}</Badge>
        <span className="[overflow-wrap:anywhere]">{item.personNameResolved}</span>
        {item.metadata.welcomeReason && (
          <span className="text-muted-foreground">
            {t(`welcomeReasons.${item.metadata.welcomeReason}`)}
          </span>
        )}
      </li>
    );
  }
  if (item.task) {
    return (
      <li className="flex flex-col gap-1">
        {item.type === "sustain" && item.task.ordinationIneligible && (
          <Alert variant="destructive">
            <AlertDescription>
              {t("leading.tooYoung")}
            </AlertDescription>
          </Alert>
        )}
        {showSupportText &&
          supportText.map((block) => (
            <p
              key={block.id}
              className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground"
            >
              {block.text}
            </p>
          ))}
        <div className="flex flex-wrap items-center gap-2 rounded-md border px-3 py-1.5">
          <SundayTaskText
            task={item.task}
            text={
              contentLabel(item.type, t) ? (
                <SundayItemContentEditor item={item} inline />
              ) : undefined
            }
          />
          {actions}
        </div>
      </li>
    );
  }
  const compact = [
    "hymn",
    "musical_number",
    "prayer",
    "talk",
    "sacrament_blessing",
    "sacrament_passing",
    "convert_confirmation",
    "member_welcome",
    "child_naming_blessing",
  ].includes(item.type);
  const textBelow =
    item.type === "ward_business" || item.type === "conductor_text";
  const emojis: Partial<Record<SundayMeetingItem["type"], string>> = {
    hymn: "🎵",
    musical_number: "🎶",
    prayer: "🙏",
    talk: "🎤",
  };
  const emoji = emojis[item.type];
  const title = (
    <CardTitle className="min-w-0 break-words">
      {emoji && (
        <>
          <span aria-hidden="true">{emoji}</span>{" "}
        </>
      )}
      {item.slot ? t(`slots.${item.slot}`) : t(`items.${item.type}`)}
    </CardTitle>
  );
  const detail =
    item.type === "hymn"
      ? item.metadata?.hymnNumber
        ? t("leading.hymnNumber", { number: String(item.metadata.hymnNumber) })
        : t("leading.noHymn")
      : item.type === "musical_number"
        ? [item.content || t("items.musical_number"), item.personNameResolved]
            .filter(Boolean)
            .join(" — ")
        : item.content || null;
  return (
    <li className="flex flex-col gap-2">
      {showSupportText &&
        supportText.map((block) => (
          <p
            key={block.id}
            className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground"
          >
            {block.text}
          </p>
        ))}
      <Card size="sm" className="gap-2 py-2">
        <CardHeader className="gap-2">
          {/* Compact headers have one row; spanning two adds an empty row gap. */}
          <CardAction className={cn(compact && "row-span-1")}>
            {actions}
          </CardAction>
          {compact ? (
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              {title}
              {PERSON_EDITORS[item.type] && (
                <SundayItemPersonEditor
                  item={item}
                  people={people}
                  members={members}
                  compact
                />
              )}
              <SundayItemContentEditor item={item} inline />
            </div>
          ) : textBelow ? (
            <>
              {title}
              <div className="col-span-full min-w-0">
                <SundayItemContentEditor item={item} inline />
              </div>
            </>
          ) : (
            <>
              {title}
              {detail && <CardDescription>{detail}</CardDescription>}
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <SundayItemContentEditor item={item} />
              </div>
            </>
          )}
        </CardHeader>
        {!compact && !item.task && PERSON_EDITORS[item.type] && (
          <CardContent>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">
                {personTitle(item.type, t)}
              </span>
              <div className="flex flex-wrap gap-2">
                <SundayItemPersonEditor item={item} members={members} />
              </div>
            </div>
          </CardContent>
        )}
      </Card>
    </li>
  );
}
