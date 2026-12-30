import { useId } from "react";
import { useTranslations } from "next-intl";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function TaskDetailSelect<Value extends string>({
  label,
  options,
  value,
  onChange,
  autoFocus,
}: {
  label: string;
  options: readonly { value: Value; label: string; color?: string }[];
  value: Value | "";
  onChange: (value: Value) => void;
  autoFocus?: boolean;
}) {
  const id = useId();
  const t = useTranslations("tasks.details");
  return (
    <Field className="gap-1.5">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        value={value}
        onValueChange={(value) => {
          const selected = options.find((option) => option.value === value);
          if (selected) onChange(selected.value);
        }}
      >
        <SelectTrigger
          id={id}
          className="min-h-11 w-full text-left whitespace-normal data-[size=default]:h-auto *:data-[slot=select-value]:line-clamp-none"
          autoFocus={autoFocus}
        >
          <SelectValue placeholder={t("select")} />
        </SelectTrigger>
        <SelectContent position="popper" className="w-(--radix-select-trigger-width)">
          <SelectGroup>
            {options.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.color ? (
                  <span className="inline-flex items-center gap-2 align-middle">
                    <span aria-hidden className="size-3 shrink-0 rounded-sm ring-1 ring-foreground/10"
                      style={{ backgroundColor: option.color }} />
                    {option.label}
                  </span>
                ) : option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </Field>
  );
}
