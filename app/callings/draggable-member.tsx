import type { ReactNode } from "react";
import { useDraggable } from "@dnd-kit/core";
import { cn } from "@/lib/utils";
import { useDragPlan } from "./drag-plan-context";

export function DraggableMember({
  memberId,
  children,
}: {
  memberId: string;
  children: ReactNode;
}) {
  const { enabled } = useDragPlan();
  const { setNodeRef, listeners, isDragging } = useDraggable({
    id: "member:" + memberId,
    data: { type: "member", memberId },
    disabled: !enabled,
  });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      className={cn(
        enabled && "cursor-grab touch-manipulation",
        isDragging && "opacity-50",
      )}
    >
      {children}
    </div>
  );
}
