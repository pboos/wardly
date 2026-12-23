"use client";

import { useRef, type ComponentProps } from "react";
import { DialogContent } from "@/components/ui/dialog";

type TaskDialogProps = Pick<ComponentProps<typeof DialogContent>,
  "children" | "className" | "showCloseButton" | "aria-describedby"
>;

export function TaskDialogContent(props: TaskDialogProps) {
  const content = useRef<HTMLDivElement>(null);

  return (
    <DialogContent
      {...props}
      ref={content}
      onPointerDownOutside={(event) => {
        // Radix sends clicks inside the dialog to its overlay while a select is open.
        const bounds = content.current?.getBoundingClientRect();
        if (!bounds) return;
        const { clientX, clientY } = event.detail.originalEvent;
        if (clientX >= bounds.left && clientX < bounds.right &&
            clientY >= bounds.top && clientY < bounds.bottom) {
          event.preventDefault();
        }
      }}
    />
  );
}
