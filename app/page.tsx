import { getTranslations } from "next-intl/server";
import { getSessionUser } from "@/lib/auth/dal";

export default async function Home() {
  const user = await getSessionUser();
  const t = await getTranslations("home");

  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-2xl font-semibold">
        {user ? t("greeting", { name: user.name }) : t("welcome")}
      </h1>
      <p className="text-muted-foreground">{t("tagline")}</p>
    </div>
  );
}
