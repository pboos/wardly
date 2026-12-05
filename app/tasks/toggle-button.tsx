"use client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
export function ToggleButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={onClick}
      aria-pressed={active}
      className={cn("h-8 text-muted-foreground", active && "bg-background text-foreground shadow-xs")}
    >
      {children}
    </Button>
  );
}
