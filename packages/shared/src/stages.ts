export const STAGES = ['inbox', 'ready', 'running', 'blocked', 'review', 'done'] as const;
export type Stage = (typeof STAGES)[number];

/** Allowed stage transitions. Key = from, values = valid destinations. */
export const VALID_TRANSITIONS: Record<Stage, Stage[]> = {
  inbox: ['ready'],
  ready: ['inbox', 'running'],
  running: ['blocked', 'review'],
  blocked: ['ready', 'inbox'],
  review: ['done', 'ready'],
  done: [],
};

export function isValidTransition(from: Stage, to: Stage): boolean {
  return VALID_TRANSITIONS[from].includes(to);
}

export const STAGE_LABELS: Record<Stage, string> = {
  inbox: 'Inbox',
  ready: 'Ready',
  running: 'Running',
  blocked: 'Blocked',
  review: 'Review',
  done: 'Done',
};
