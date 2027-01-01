import { createContext, useContext } from "react";
import type { DragSource, DropTarget } from "./drag-drop";

export type DragPlan = {
  enabled: boolean;
  accepts: (source: DragSource, target: DropTarget) => boolean;
};

export const DragPlanContext = createContext<DragPlan>({
  enabled: false,
  accepts: () => false,
});

export function useDragPlan() {
  return useContext(DragPlanContext);
}
