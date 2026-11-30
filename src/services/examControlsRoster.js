import { assessmentRoster } from './assessmentRoster.js'

/** Resolve tracking identities from assignment and persisted exam activity.
 * @param {Object} assessment Published assessment with any supported roster field.
 * @param {Object[]} records Assessment-scoped session, control and submission maps keyed by student ID.
 * @param {Object[]} fallback Legacy sample roster, used only when no real identities exist.
 * @returns {Array<{id:string,name:string}>} Deduplicated tracking students.
 */
export function examControlsRoster(assessment, records = [], fallback = []) {
  const students = new Map()
  for (const student of assessmentRoster(assessment || {})) {
    const id = String(student.id || student.studentId || student.registerId || student.registrationId || '')
    if (id) students.set(id, { ...student, id, name: student.name || student.studentName || id })
  }
  for (const record of records) {
    for (const [id, value] of Object.entries(record || {})) {
      if (!students.has(id)) students.set(id, { id, name: value?.name || value?.studentName || id })
    }
  }
  return students.size ? [...students.values()] : fallback
}
