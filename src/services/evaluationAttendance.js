/** Convert stored attendance codes or labels to P/A; unknown values stay empty. */
export function normalizeEvaluationAttendance(value) {
  const attendance = String(value ?? '').trim().toLowerCase()
  if (attendance === 'p' || attendance === 'present') return 'P'
  if (attendance === 'a' || attendance === 'absent') return 'A'
  return ''
}

/** Resolve attendance for the selected assessment only. Online attempt evidence
 * takes precedence over a roster snapshot; offline attendance remains faculty-owned.
 * @param {{offline:boolean, manual?:string, attached?:string, present?:boolean, live?:boolean}} evidence
 * @returns {'P'|'A'|'-'}
 */
export function resolveEvaluationAttendance({ offline, manual, attached, present = false, live = false }) {
  const roster = normalizeEvaluationAttendance(attached)
  if (offline) return normalizeEvaluationAttendance(manual) || roster || 'P'
  if (present) return 'P'
  return roster || (live ? '-' : 'A')
}
