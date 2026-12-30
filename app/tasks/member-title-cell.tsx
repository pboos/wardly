"use client";
import { useTranslations } from "next-intl";
export function MemberTitleCell({
  title,
  showTitle,
  memberName,
}: {
  title: string | null;
  showTitle: boolean;
  memberName: string | null;
}) {
  const t = useTranslations("tasks.row");
  const hasTitle = showTitle && title;
  const hasMember = !!memberName;

  if (hasTitle && hasMember) {
    return (
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <span className="break-words text-sm font-medium">{memberName}</span>
        <span className="ml-1 break-words text-xs text-muted-foreground">{title}</span>
      </span>
    );
  }
  if (hasTitle) {
    return <span className="break-words text-sm font-medium">{title}</span>;
  }
  if (hasMember) {
    return <span className="break-words text-sm font-medium">{memberName}</span>;
  }
  return <span className="break-words text-sm text-muted-foreground">{t("untitled")}</span>;
}
