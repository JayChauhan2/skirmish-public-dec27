/**
 * Sovereign Brief cause→effect — grounded display lines from validated mind.
 * Projection only: never authors board, deals, or terms.
 */

export type CauseEffectBrief = {
  doctrine: string;
  aim: string;
  status: "forming" | "committed";
  because?: string;
  move?: string;
  target?: string;
};

const ACTION_LABEL: Record<string, string> = {
  move_troops: "MARCH",
  wait: "HOLD",
  conjure: "CONJURE",
};

export const actionBriefLabel = (action?: string): string | undefined => {
  if (!action) return undefined;
  return ACTION_LABEL[action] ?? action.replace(/_/g, " ").toUpperCase().slice(0, 18);
};

export const composeCauseEffect = (input: {
  doctrine: string;
  goal?: string;
  reason?: string;
  target?: string;
  observations?: string[];
  action?: string;
}): CauseEffectBrief => {
  const doctrine =
    typeof input.doctrine === "string" && input.doctrine.trim()
      ? input.doctrine.trim().slice(0, 220)
      : "No doctrine declared.";
  const goal =
    typeof input.goal === "string" && input.goal.trim()
      ? input.goal.trim().slice(0, 160)
      : undefined;
  const reason =
    typeof input.reason === "string" && input.reason.trim()
      ? input.reason.trim().slice(0, 220)
      : undefined;
  const because = (input.observations ?? [])
    .map((note) => (typeof note === "string" ? note.trim() : ""))
    .find(Boolean)
    ?.slice(0, 160);
  const target =
    typeof input.target === "string" && input.target.trim()
      ? input.target.trim().slice(0, 96)
      : undefined;
  return {
    doctrine,
    aim: goal ?? reason ?? "No multi-turn aim declared yet.",
    status: goal ? "committed" : "forming",
    ...(because ? { because } : {}),
    ...(actionBriefLabel(input.action)
      ? { move: actionBriefLabel(input.action) }
      : {}),
    ...(target ? { target } : {}),
  };
};
