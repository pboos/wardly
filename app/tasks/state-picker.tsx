"use client";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { StateGroup, TaskState, TaskType } from "@/lib/tasks/types";
import { resolveStateAssignee } from "@/lib/tasks/assignment";
import { findTaskState } from "@/lib/tasks/utils";
import { cn } from "@/lib/utils";
import { IconCheck } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { taskStateLabel } from "@/lib/tasks/labels";
import { TaskStateIcon } from "./status-progress-icon";
const STATE_GROUP_ORDER: StateGroup[] = ["not_started", "active", "closed"];
export function StatePicker({
  id,
  typeDef,
  value,
  ownerUserId = null,
  onSelect,
  align = "start",
  buttonClassName,
  buttonVariant = "outline",
}: {
  id?: string;
  typeDef: TaskType;
  value: string;
  ownerUserId?: string | null;
  onSelect: (
    toState: string,
    isClosed: boolean,
    assignToUserId: string | null | undefined,
  ) => void;
  align?: "start" | "center" | "end";
  buttonClassName?: string;
  buttonVariant?: "outline" | "ghost";
}) {
  const [open, setOpen] = useState(false);
  const current = findTaskState(typeDef, value);
  const t = useTranslations("tasks.statePicker");
  const tRoot = useTranslations();
  const currentLabel = taskStateLabel(typeDef, value, tRoot);

  const grouped: Record<StateGroup, TaskState[]> = {
    not_started: [],
    active: [],
    closed: [],
  };
  for (const s of typeDef.states) {
    grouped[s.state_group].push(s);
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant={buttonVariant}
          size="sm"
          className={cn("w-full justify-start gap-2 font-normal", buttonClassName)}
          aria-label={t("change")}
          aria-description={currentLabel}
          title={currentLabel}
        >
          {current && <TaskStateIcon stateDef={current} size={16} />}
          <span className="truncate">{currentLabel}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-0" align={align}>
        <Command>
          <CommandInput placeholder={t("search")} />
          <CommandList>
            <CommandEmpty>{t("empty")}</CommandEmpty>
            {STATE_GROUP_ORDER.filter((g) => grouped[g].length > 0).map((g) => (
              <CommandGroup key={g} heading={t(`groups.${g}`)}>
                {grouped[g].map((s) => (
                  <CommandItem
                    key={s.state}
                    value={taskStateLabel(typeDef, s.state, tRoot)}
                    onSelect={() => {
                      onSelect(
                        s.state,
                        s.state_group === "closed",
                        s.assign_to_owner && s.state === value
                          ? undefined : resolveStateAssignee(s, ownerUserId),
                      );
                      setOpen(false);
                    }}
                    className="gap-2"
                  >
                    <TaskStateIcon stateDef={s} size={16} />
                    <span>{taskStateLabel(typeDef, s.state, tRoot)}</span>
                    <IconCheck
                      className={cn(
                        "ml-auto",
                        s.state === value ? "opacity-100" : "opacity-0",
                      )}
                    />
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
