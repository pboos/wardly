import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { Toaster } from "@/components/ui/sonner";
import { SiteHeader } from "@/components/site-header";
import { SessionProvider } from "@/components/session-provider";
import { getSessionUser } from "@/lib/auth/dal";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("metadata");
  return {
    title: t("title"),
    description: t("description"),
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getSessionUser();
  const userName = user?.name;
  const locale = await getLocale();

  return (
    <html lang={locale} className={cn("h-full", "antialiased", geistSans.variable)}>
      <body className="min-h-svh flex flex-col has-[[data-sunday-schedule]]:h-dvh has-[[data-callings]]:h-dvh">
        <NextIntlClientProvider>
          <SessionProvider
            key={user ? `${user.id}:${user.ward_id}` : "anonymous"}
            identity={
              user
                ? {
                    userId: user.id,
                    wardId: user.ward_id,
                  }
                : null
            }
          >
            {userName && <SiteHeader userName={userName} />}
            {userName ? (
              <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 has-[[data-callings]]:min-h-0 has-[[data-callings]]:overflow-hidden has-[[data-callings]]:max-w-none has-[[data-callings]]:py-4 has-[[data-sunday-schedule]]:min-h-0 has-[[data-sunday-schedule]]:max-w-none has-[[data-sunday-schedule]]:p-2 sm:has-[[data-sunday-schedule]]:p-4">
                {children}
              </main>
            ) : (
              children
            )}
            <Toaster position="bottom-center" />
          </SessionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
