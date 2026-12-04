export type EvaluationPrintAudience = "pastor" | "member";

// Each print job gets its own snapshot. The on-screen document is never changed.
export function createEvaluationPrintContent(
  source: HTMLDivElement | null,
  audience: EvaluationPrintAudience,
): HTMLDivElement | null {
  if (!source) return null;

  const content = source.cloneNode(true) as HTMLDivElement;
  if (audience === "member") {
    content.querySelectorAll("[data-evaluation-member-summary]").forEach(node => node.remove());
  }
  return content;
}
