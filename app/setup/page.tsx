import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { setupInitialWard } from "./actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { hymnLanguages } from "@/lib/hymns/locales";
import { MeetingFields } from "./meeting-fields";
import { LanguageSelector } from "@/components/language-selector";
import { getTranslations } from "next-intl/server";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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
          <form action={setupInitialWard} className="w-full">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="wardName">{t("wardName")}</FieldLabel>
                <Input
                  id="wardName"
                  name="wardName"
                  type="text"
                  required
                  placeholder={t("wardNamePlaceholder")}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="contentLocale">{t("wardLanguage")}</FieldLabel>
                <Select name="contentLocale" defaultValue="en" required>
                  <SelectTrigger id="contentLocale" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {hymnLanguages.map(({ locale, label }) => (
                        <SelectItem key={locale} value={locale}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
              <MeetingFields
                timeZones={["UTC", ...Intl.supportedValuesOf("timeZone")]}
              />
              <Field>
                <FieldLabel htmlFor="userName">{t("userName")}</FieldLabel>
                <Input
                  id="userName"
                  name="userName"
                  type="text"
                  required
                  placeholder={t("userNamePlaceholder")}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="userEmail">{t("userEmail")}</FieldLabel>
                <Input
                  id="userEmail"
                  name="userEmail"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                />
              </Field>
              <Button type="submit" className="w-full">
                {t("submit")}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
