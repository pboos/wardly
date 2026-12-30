"use client";
import { useTranslations } from "next-intl";
import type { SundayMeetingItem } from "@/lib/sunday-meetings/types";
import { updateSundayAgendaItem as updateSundayAgendaItemAction } from "./actions";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import { SundayHymnPicker } from "./sunday-hymn-picker";
import { ItemContentDialog } from "./sunday-item-content-dialog";
import { contentLabel } from "./sunday-item-editors";

export function SundayItemContentEditor({
  item,
  inline = false,
}: {
  item: SundayMeetingItem;
  inline?: boolean;
}) {
  const { execute: updateSundayAgendaItem } = useAppMutation(
    updateSundayAgendaItemAction,
  );
  const t = useTranslations("sundayMeetings");

  if (item.type === "hymn" || item.type === "musical_number") {
    return (
      <SundayHymnPicker
        item={item}
        inline={inline}
        allowMusicalNumber={
          item.type === "musical_number" ||
          item.slot === "interlude" ||
          (!item.slot && item.section === "program")
        }
        onSave={(input) => updateSundayAgendaItem(item.id, input)}
      />
    );
  }
  const label = contentLabel(item.type, t);
  return label ? (
    <ItemContentDialog
      label={label}
      inline={inline}
      triggerLabel={
        inline
          ? item.content ||
            item.task?.title ||
            (item.type === "talk" ? t("editors.addTopic") : t("editors.addDetails"))
          : t("editors.editDetails")
      }
      initialValue={item.content ?? ""}
      onSave={(content) => updateSundayAgendaItem(item.id, { content })}
    />
  ) : null;
}
