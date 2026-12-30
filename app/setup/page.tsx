import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { prisma } from "@/lib/prisma";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { LanguageSelector } from "@/components/language-selector";
import { SetupForm } from "./setup-form";

export default async function SetupPage() {
  const wardCount = await prisma.ward.count();

  if (wardCount > 0) {
    notFound();
  }
  const t = await getTranslations("setup");

  return (
    <main className="relative flex min-h-svh items-center justify-center px-4 py-16">
      <div className="absolute top-2 right-2">
        <LanguageSelector />
      </div>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-2xl">{t("title")}</CardTitle>
          <CardDescription>
            {t("description")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SetupForm
            timeZones={["UTC", ...Intl.supportedValuesOf("timeZone")]}
          />
        </CardContent>
      </Card>
    </main>
  );
}
