"use client";

import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { TaskType } from "@/lib/tasks/types";
import { TaskTypeIcon } from "../task-type-icon";

export function SustainSettingRow({
  typeDef,
  disabled,
  onSave,
}: {
  typeDef: TaskType;
  disabled: boolean;
  onSave: (sustainBy: string) => void;
}) {
  const triggerId = `${typeDef.type}-sustain-by`;

  return (
    <Field orientation="responsive" data-disabled={disabled}>
      <FieldLabel htmlFor={triggerId}>
        <TaskTypeIcon type={typeDef.type} />
        {typeDef.name}
        <span className="sr-only">Sustained by</span>
      </FieldLabel>
      <Select
        value={typeDef.configuration.sustainBy}
        onValueChange={onSave}
        disabled={disabled}
      >
        <SelectTrigger id={triggerId} className="min-w-32">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value="quorum">Quorum</SelectItem>
            <SelectItem value="ward">Ward</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  );
}
