/** Average only complete section scores; absent students must be excluded by the caller.
 * @param {Array<{key: string, maxMarks: number}>} units Individually marked questions or subquestions.
 * @param {Object[]} states Evaluation maps keyed by unit key, with status, marks and optional error.
 * @returns {{averageMarks: number|null, evaluatedCount: number, eligibleCount: number}}
 */
export function getEvaluatedScores(units, states) {
  const totals = states.flatMap(state => {
    if (!units.length) return []
    let total = 0
    for (const unit of units) {
      const result = state[unit.key]
      if (!result || result.error || !['evaluated', 'correct', 'wrong', 'not-attempted'].includes(result.status)) return []
      const score = ['wrong', 'not-attempted'].includes(result.status) ? 0
        : result.status === 'correct' ? unit.maxMarks
          : result.marks === '' || result.marks == null ? NaN : Number(result.marks)
      if (!Number.isFinite(score) || score < 0 || score > unit.maxMarks) return []
      total += score
    }
    return [total]
  })
  return totals
}

export function getSectionScoreSummary(units, states) {
  const totals = getEvaluatedScores(units, states)
  return { averageMarks: totals.length ? totals.reduce((sum, value) => sum + value, 0) / totals.length : null, evaluatedCount: totals.length, eligibleCount: states.length }
}

/** Resolve the displayed integer percentage against configured inclusive ranges. */
export function getAnalyticsLevel(percentage, levels) {
  if (percentage == null) return null
  return levels.find(row => percentage >= Number(row.minPercentage) && percentage <= Number(row.maxPercentage))?.level ?? null
}

/** Escape spreadsheet formulas as well as CSV punctuation in user-provided text. */
export function analyticsCsv(rows) {
  return '\uFEFF' + rows.map(row => row.map(value => {
    const text = value == null ? 'Pending' : String(value)
    const safe = /^[=+@\-\t\r]/.test(text) ? "'" + text : text
    return '"' + safe.replaceAll('"', '""') + '"'
  }).join(',')).join('\n')
}
