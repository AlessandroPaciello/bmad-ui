import type { IssuesState } from '../../state'

/** Perché le milestone non si vedono. I dati letti dai file restano visibili nel resto dell'app. */
export function whyNoMilestones(issues: Exclude<IssuesState, { kind: 'ready' }>): string {
  switch (issues.kind) {
    case 'off': return `Le milestone vengono da GitHub, ma lo store dei ticket è «${issues.store}».`
    case 'no-token': return 'Le milestone vengono dalle issue GitHub: senza token non si vedono.'
    case 'error': return `Le issue non si leggono: ${issues.message}`
    default: return 'Lettura delle milestone…'
  }
}
