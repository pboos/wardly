import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { IconCopy, IconGripVertical } from "@tabler/icons-react";
import { useTranslations } from "next-intl";
import type { Run } from "@/lib/callings/types";
import { fullName, type BoardView } from "./board-view";
import {
  acceptsDrop,
  dropCommand,
  type DragSource,
  type DropTarget,
} from "./drag-drop";
import { DragPlanContext } from "./drag-plan-context";

function copyKey(
  event: { ctrlKey?: boolean; altKey?: boolean; metaKey?: boolean } | null,
) {
  return !!(event?.ctrlKey || event?.altKey || event?.metaKey);
}

export function DragPlanProvider({
  data,
  today,
  variantId,
  pending,
  submit,
  children,
}: {
  data: BoardView;
  today: string;
  variantId?: string;
  pending: boolean;
  submit: Run;
  children: ReactNode;
}) {
  const t = useTranslations("callings");
  const [source, setSource] = useState<DragSource | null>(null);
  const [copy, setCopy] = useState(false);
  const copying = useRef(false);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
  );
  const enabled = !!variantId && !pending;
  const plan = useMemo(
    () => ({
      enabled,
      accepts: (from: DragSource, target: DropTarget) =>
        enabled && acceptsDrop(data, today, from, target),
    }),
    [enabled, data, today],
  );

  useEffect(() => {
    if (!source) return;
    const track = (event: KeyboardEvent) => {
      copying.current = copyKey(event);
      setCopy(copying.current);
    };
    window.addEventListener("keydown", track);
    window.addEventListener("keyup", track);
    return () => {
      window.removeEventListener("keydown", track);
      window.removeEventListener("keyup", track);
    };
  }, [source]);

  function start({ active, activatorEvent }: DragStartEvent) {
    copying.current = copyKey(activatorEvent as MouseEvent);
    setCopy(copying.current);
    setSource((active.data.current as DragSource) ?? null);
  }

  function end({ active, over }: DragEndEvent) {
    setSource(null);
    const from = active.data.current as DragSource | undefined;
    const target = over?.data.current as DropTarget | undefined;
    if (!variantId || !from || !target) return;
    const command = dropCommand(
      data,
      today,
      variantId,
      from,
      target,
      copying.current,
    );
    if (command) void submit(command);
  }

  const memberId =
    source?.type === "member" ? source.memberId : source?.row.memberId;
  return (
    <DragPlanContext.Provider value={plan}>
      <DndContext
        sensors={sensors}
        onDragStart={start}
        onDragEnd={end}
        onDragCancel={() => setSource(null)}
      >
        {children}
        <DragOverlay dropAnimation={null}>
          {source && (
            <div className="flex max-w-64 cursor-grabbing items-center gap-1.5 rounded-md border bg-card px-2 py-1.5 text-sm font-medium shadow-lg">
              <IconGripVertical
                aria-hidden
                className="size-4 text-muted-foreground"
              />
              <span className="min-w-0 truncate">
                {fullName(
                  memberId ? data.members.get(memberId) : undefined,
                  t("unknownMember"),
                )}
              </span>
              {copy && source.type === "row" && (
                <IconCopy
                  aria-label={t("members.copy")}
                  className="size-4 text-primary"
                />
              )}
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </DragPlanContext.Provider>
  );
}
