import type { ReactNode } from "react";
import { useDroppable } from "@dnd-kit/core";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { poolDropId, type DragSource } from "./drag-drop";
import { useDragPlan } from "./drag-plan-context";

/** The member list accepts dragged calling rows to withdraw a person from the plan. */
export function PoolDropZone({
  className,
  label,
  children,
}: {
  className: string;
  label: string;
  children: ReactNode;
}) {
  const t = useTranslations("callings.members");
  const { accepts } = useDragPlan();
  const { setNodeRef, isOver, active } = useDroppable({
    id: poolDropId,
    data: { type: "pool" },
  });
  const source = active?.data.current as DragSource | undefined;
  const accepted = !!source && accepts(source, { type: "pool" });
  return (
    <aside
      ref={setNodeRef}
      aria-label={label}
      className={cn(
        className,
        accepted &&
          "outline-2 outline-offset-2 outline-dashed outline-primary/60",
      )}
    >
      {accepted && (
        <div
          className={cn(
            "pointer-events-none sticky top-0 z-20 rounded-md border border-dashed border-primary/60 bg-background p-3 text-center text-sm font-medium",
            isOver && "bg-primary/10 text-primary",
          )}
        >
          {t("dropToRemove")}
        </div>
      )}
      {children}
    </aside>
  );
}
