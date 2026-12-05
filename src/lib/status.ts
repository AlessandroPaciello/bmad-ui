export type StatusGroup = 'backlog' | 'ready' | 'in-progress' | 'review' | 'done' | 'blocked' | 'dropped'

export const STATUS_GROUPS: StatusGroup[] = ['backlog', 'ready', 'in-progress', 'review', 'done', 'blocked', 'dropped']

export const STATUS_LABEL: Record<StatusGroup, string> = {
  backlog: 'Backlog',
  ready: 'Pronto',
  'in-progress': 'In corso',
  review: 'In review',
  done: 'Fatto',
  blocked: 'Bloccato',
  dropped: 'Abbandonato',
}

const MAP: Record<string, StatusGroup> = {
  done: 'done', complete: 'done', completed: 'done', closed: 'done', shipped: 'done', merged: 'done', approved: 'done',
  'in-progress': 'in-progress', in_progress: 'in-progress', inprogress: 'in-progress', doing: 'in-progress', wip: 'in-progress', active: 'in-progress', implementing: 'in-progress',
  review: 'review', 'in-review': 'review', built: 'review', in_review: 'review', 'ready-for-review': 'review', reviewing: 'review',
  ready: 'ready', 'ready-for-dev': 'ready', ready_for_dev: 'ready', planned: 'ready', 'ready-for-development': 'ready',
  blocked: 'blocked', 'on-hold': 'blocked', paused: 'blocked',
  dropped: 'dropped', cancelled: 'dropped', canceled: 'dropped', 'wont-do': 'dropped',
  backlog: 'backlog', todo: 'backlog', draft: 'backlog', new: 'backlog', open: 'backlog', proposed: 'backlog',
}

export function normalizeStatus(raw: string | undefined): StatusGroup {
  if (!raw) return 'backlog'
  const k = raw.trim().toLowerCase().replace(/\s+/g, '-')
  return MAP[k] ?? (k.includes('done') ? 'done' : k.includes('progress') ? 'in-progress' : k.includes('review') ? 'review' : 'backlog')
}
