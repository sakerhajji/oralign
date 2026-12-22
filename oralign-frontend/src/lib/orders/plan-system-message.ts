/**
 * The lines the server writes in a plan's conversation (treatment-plan
 * service) are stored in English. This reads the known ones so the page can
 * say them in the reader's language; anything else is shown as written.
 */

export type PlanSystemMessage =
  | { kind: 'planReady' | 'planApproved' }
  | { kind: 'planRejected'; reason: string }
  | { kind: 'replacement' | 'draftFromRejected'; name: string };

export function readPlanSystemMessage(
  text: string | null | undefined,
): PlanSystemMessage | null {
  const line = (text ?? '').trim();
  if (line === 'PLAN READY for review') return { kind: 'planReady' };
  if (line === 'PLAN APPROVED') return { kind: 'planApproved' };

  const rejected = /^Treatment plan rejected\.\s*(?:Reason:\s*([\s\S]*))?$/.exec(line);
  if (rejected) return { kind: 'planRejected', reason: (rejected[1] ?? '').trim() };

  const replacement = /^Replacement plan created → (.+)$/.exec(line);
  if (replacement) return { kind: 'replacement', name: replacement[1] };

  const draft = /^(.+) draft created from the rejected plan\./.exec(line);
  if (draft) return { kind: 'draftFromRejected', name: draft[1] };

  return null;
}
