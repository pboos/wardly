"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { IconFileImport, IconPlus } from "@tabler/icons-react";
import { toast } from "sonner";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAppMutation } from "@/lib/actions/use-app-mutation";
import type { Board, Command } from "@/lib/callings/types";
import { updatePlan } from "./actions";
import { ImportDialog } from "./import-dialog";
import { OrganisationBoard } from "./organisation-board";
import { VariantDialog } from "./variant-dialog";

function revealActiveTab(tab: HTMLButtonElement | null) {
  tab?.scrollIntoView({ block: "nearest", inline: "nearest" });
}

function selectVariant(id: string) {
  window.history.replaceState(
    null,
    "",
    id === "current" ? "/callings" : "/callings?variant=" + encodeURIComponent(id),
  );
}

export function CallingsView({ board }: { board: Board }) {
  const search = useSearchParams();
  const variant = board.variants.find((v) => v.id === search.get("variant")) ?? null;
  const [dialog, setDialog] = useState<"import" | "variant" | null>(null);
  const { execute, isPending } = useAppMutation(updatePlan);
  const count = board.current.filter((r) => r.memberId).length;

  async function run(command: Command) {
    try {
      const result = await execute(board.revision, command);
      if (!result.ok) {
        toast.error(result.error);
        return false;
      }
      if (result.variantId) selectVariant(result.variantId);
      if (command.action === "deleteVariant") {
        selectVariant("current");
        toast.success("Variant deleted.");
      }
      if (command.action === "import") {
        selectVariant("current");
        toast.success("Current callings updated for all variants.");
      }
      if (command.action === "task") toast.success("Task created.");
      setDialog(null);
      return true;
    } catch {
      toast.error("Could not save. Refresh to check the latest callings before retrying.");
      return false;
    }
  }

  return (
    <div data-callings className="flex min-w-0 flex-col gap-3 h-full">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Callings</h1>
          <p className="text-sm text-muted-foreground">
            {board.current.length
              ? `${count} current assignments · ${board.current.length - count} vacancies`
              : board.ward}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={board.current.length ? "outline" : "default"}
            disabled={isPending}
            onClick={() => setDialog("import")}
          >
            <IconFileImport data-icon="inline-start" /> Import PDF
          </Button>
          <Button
            variant={board.current.length ? "default" : "outline"}
            disabled={isPending}
            onClick={() => setDialog("variant")}
          >
            <IconPlus data-icon="inline-start" /> New variant
          </Button>
        </div>
      </header>
      {!board.current.length && (
        <Alert>
          <AlertTitle>Start with the ward’s current callings</AlertTitle>
          <AlertDescription>
            Import the Organizations and Callings PDF from LCR. You can also start a variant now and add callings
            to it. Every variant uses the same current callings.
          </AlertDescription>
        </Alert>
      )}
      <OrganisationBoard
        key={variant?.id ?? board.revision}
        board={board}
        variant={variant}
        run={run}
        pending={isPending}
        tabs={
          board.variants.length > 0 && (
            <Tabs className="min-w-0 max-w-full" value={variant?.id ?? "current"} onValueChange={selectVariant}>
              <TabsList
                aria-label="Calling plans"
                className="max-w-full justify-start overflow-x-auto overflow-y-hidden [scrollbar-width:none] *:h-full *:after:hidden"
              >
                <TabsTrigger value="current" disabled={isPending} className="flex-none px-3">
                  Current
                </TabsTrigger>
                {board.variants.map((v) => (
                  <TabsTrigger
                    key={v.id}
                    value={v.id}
                    ref={variant?.id === v.id ? revealActiveTab : undefined}
                    disabled={isPending}
                    className="max-w-full flex-none px-3"
                  >
                    <span className="truncate">{v.name}</span> · {v.year}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          )
        }
      />
      {dialog === "variant" && (
        <VariantDialog board={board} pending={isPending} run={run} close={() => setDialog(null)} />
      )}
      {dialog === "import" && (
        <ImportDialog
          board={board}
          pending={isPending}
          save={(rows) => run({ action: "import", rows })}
          close={() => setDialog(null)}
        />
      )}
    </div>
  );
}
