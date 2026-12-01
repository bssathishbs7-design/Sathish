/** Results awaiting review or already published cannot be edited. */
export function evaluationLocked(assessment = {}) {
  return assessment.resultApproval?.status === 'Pending Approval'
    || [assessment.resultStatus, assessment.evaluationStatus, assessment.resultApproval?.status].some(status => String(status).toLowerCase() === 'published')
}

/** Validate integer attainment bands covering 0–100 and all thinking thresholds.
 * @param {Object} config Draft attainmentLevels, lotThreshold, hotThreshold and bloomsThresholds.
 * @returns {string} A correction message, or an empty string when valid.
 */
export function validateEvaluationThresholds(config) {
  const levels = config.attainmentLevels || []
  if (!levels.length) return 'Add attainment levels covering 0–100%.'
  const ids = new Set()
  for (const [index, row] of levels.entries()) {
    const values = [row.level, row.minPercentage, row.maxPercentage]
    if (values.some(value => String(value ?? '').trim() === '' || !Number.isInteger(Number(value)))) return `Level ${index + 1}: enter whole numbers in all three fields.`
    const [level, min, max] = values.map(Number)
    if (level < 0 || ids.has(level)) return `Level ${index + 1}: use a unique, non-negative level number.`
    ids.add(level)
    if (min < 0 || max > 100 || min > max) return `Level ${index + 1}: minimum and maximum must be within 0–100%, with minimum no greater than maximum.`
  }
  const sorted = [...levels].sort((a, b) => Number(a.minPercentage) - Number(b.minPercentage))
  let next = 0
  for (const row of sorted) {
    if (Number(row.minPercentage) !== next) return 'Attainment ranges must cover every whole percentage from 0 to 100 without gaps or overlaps.'
    next = Number(row.maxPercentage) + 1
  }
  if (next !== 101) return 'Attainment ranges must end at 100%.'
  const thresholds = { LoT: config.lotThreshold, HoT: config.hotThreshold, ...config.bloomsThresholds }
  for (const [name, value] of Object.entries(thresholds)) {
    if (String(value ?? '').trim() === '' || !Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 100) return `${name}: enter a threshold between 0 and 100%.`
  }
  return ''
}

/** Write a small local transaction; restore prior values on any failed write.
 * @param {Array<{storage: Storage, key: string, value: Object}>} writes Persistent and session updates.
 */
export function saveEvaluationTransaction(writes) {
  const snapshots = writes.map(write => ({ ...write, previous: write.storage.getItem(write.key) }))
  let applied = 0
  try {
    for (const write of snapshots) {
      write.storage.setItem(write.key, JSON.stringify(write.value))
      applied++
    }
  } catch (error) {
    for (const write of snapshots.slice(0, applied).reverse()) {
      try { if (write.previous === null) write.storage.removeItem(write.key); else write.storage.setItem(write.key, write.previous) } catch { /* Report failed persistence to the caller. */ }
    }
    throw error
  }
}
