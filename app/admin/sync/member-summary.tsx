"use client";

import { useTranslations } from "next-intl";
import { useFormatDate } from "@/components/use-format-date";

export function MemberSummary({
  firstName,
  lastName,
  birthDate,
  gender,
}: {
  firstName: string;
  lastName: string;
  birthDate: string | null;
  gender: string;
}) {
  const t = useTranslations("admin.sync");
  const { calendar } = useFormatDate();
  return (
    <div className="text-sm">
      {firstName} {lastName}
      {birthDate && (
        <span className="text-muted-foreground">
          {" "}
          — {t("born", { date: calendar(birthDate) })}
        </span>
      )}
      {gender && (
        <span className="text-muted-foreground">
          {" "}
          ({gender === "m" || gender === "f" ? t(`gender.${gender}`) : gender})
        </span>
      )}
    </div>
  );
}
