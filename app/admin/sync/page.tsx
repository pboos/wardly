import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { SyncForm } from "./sync-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const LCR_MEMBER_LIST_URL =
  "https://lcr.churchofjesuschrist.org/mlt/records/member-list?lang=eng";

export default async function MembersSyncPage() {
  await getCurrentUser();
  const t = await getTranslations("admin.sync");
  const steps = [
    t.rich("step1", {
      link: (chunks) => (
        <Link
          href={LCR_MEMBER_LIST_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline-offset-4 hover:underline"
        >
          {chunks}
        </Link>
      ),
    }),
    t("step2"),
    t("step3"),
    t.rich("step4", {
      button: t("copyScript"),
      strong: (chunks) => <strong className="text-foreground">{chunks}</strong>,
    }),
    t("step5"),
    // The quoted console output comes from the English LCR script.
    t("step6", { exported: "Wardly: exported … members", copied: "Copied!" }),
    t("step7"),
  ];

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{t("title")}</CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-4">
            <ol className="flex flex-col gap-3 text-sm text-muted-foreground">
              {steps.map((step, index) => (
                <li key={index} className="flex gap-2">
                  <span className="font-medium text-foreground">
                    {index + 1}.
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>

            <p className="text-xs text-muted-foreground">
              {t.rich("englishSite", {
                param: "?lang=eng",
                code: (chunks) => <code className="font-mono">{chunks}</code>,
              })}
            </p>

            <p className="text-sm text-muted-foreground">
              {t.rich("fallbackHelp", {
                command: "copy(wardlyLcr.json)",
                code: (chunks) => (
                  <code className="font-mono text-xs">{chunks}</code>
                ),
              })}
            </p>

            <SyncForm />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
