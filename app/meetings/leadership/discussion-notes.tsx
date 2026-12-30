"use client";
import { useTranslations } from "next-intl";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function DiscussionNotes({
  notes, sharedNotes, hasSharedNotes, pending, dirty, onNotes, onSharedNotes,
}: {
  notes: string;
  sharedNotes: string;
  hasSharedNotes: boolean;
  pending: boolean;
  dirty: boolean;
  onNotes: (value: string) => void;
  onSharedNotes: (value: string) => void;
}) {
  const t = useTranslations("leadershipMeetings.notes");
  const meetingField = (
    <Field>
      <FieldLabel htmlFor="discussion-notes" className="sr-only">{t("meetingLabel")}</FieldLabel>
      <Textarea id="discussion-notes" disabled={pending} rows={5} maxLength={4000}
        placeholder={t("meetingPlaceholder")}
        value={notes} onChange={(event) => onNotes(event.target.value)} />
      <FieldDescription>{t("meetingHint")}</FieldDescription>
    </Field>
  );
  return (
    <section aria-label={t("label")} className="flex min-w-0 flex-col gap-2">
      {hasSharedNotes ? (
        <Tabs defaultValue="meeting" className="min-w-0 gap-3">
          <TabsList className="w-full sm:w-auto">
            <TabsTrigger value="meeting">{t("thisMeeting")}</TabsTrigger>
            <TabsTrigger value="shared">{t("shared")}</TabsTrigger>
          </TabsList>
          <TabsContent value="meeting">{meetingField}</TabsContent>
          <TabsContent value="shared">
            <Field>
              <FieldLabel htmlFor="shared-discussion-notes" className="sr-only">{t("shared")}</FieldLabel>
              <Textarea id="shared-discussion-notes" disabled={pending} rows={5} maxLength={4000}
                placeholder={t("sharedPlaceholder")}
                value={sharedNotes} onChange={(event) => onSharedNotes(event.target.value)} />
              <FieldDescription>{t("sharedHint")}</FieldDescription>
            </Field>
          </TabsContent>
        </Tabs>
      ) : (
        <div className="flex flex-col gap-3">
          <h2 className="text-sm font-medium">{t("thisMeeting")}</h2>
          {meetingField}
        </div>
      )}
      <span role="status" className="text-xs text-muted-foreground">
        {pending ? t("saving") : dirty ? t("unsaved") : t("saved")}
      </span>
    </section>
  );
}
