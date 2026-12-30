import { getTranslations } from "next-intl/server";
import { getCurrentUser } from "@/lib/auth/dal";

export default async function LoginCompletePage() {
  await getCurrentUser();
  const t = await getTranslations("session");
  return (
    <div className="mx-auto flex max-w-md flex-col gap-3 py-12">
      <h1 className="text-2xl font-semibold">{t("completeTitle")}</h1>
      <p className="text-muted-foreground">{t("completeDescription")}</p>
    </div>
  );
}
