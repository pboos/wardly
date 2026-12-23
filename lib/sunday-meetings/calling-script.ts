import type { ScriptCopy, ScriptParagraph, ScriptSpan } from "./leading-copy.ts";

export function callingSustainParagraphs(
  copy: ScriptCopy,
  rows: readonly (readonly ScriptSpan[])[],
): ScriptParagraph[] {
  const spoken = (text: string): ScriptParagraph => ({ kind: "spoken", spans: [{ kind: "text", text }] });
  return [
    spoken(copy.callingSustainIntro),
    { kind: "list", rows },
    spoken(copy.sustainVote),
    spoken(copy.opposed),
    spoken(copy.voteThanks),
  ];
}
