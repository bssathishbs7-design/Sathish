/** Describe scored items without treating partial marks as fully correct.
 * @param {Object[]} results Saved evaluation entries for all question parts.
 * @param {number} marks Total awarded marks.
 * @param {number} maximum Total available marks.
 */
export function studentQuestionStatus(results, marks, maximum) {
  if (!results.length || results.some(result => !result || result.error || !['correct', 'wrong', 'evaluated', 'not-attempted'].includes(result.status))) return 'Pending'
  if (results.every(result => result.status === 'not-attempted')) return 'Not attempted'
  if (maximum > 0 && marks >= maximum) return 'Correct'
  if (marks > 0) return 'Partially correct'
  return 'Incorrect'
}

/** Complete, collapse-independent report sections for the shared paginated PDF renderer.
 * @param {{assessmentName:string, studentName:string, studentId:string, score:number, maximum:number, percentage:number, outcome:string, questions:Array<{section:string,title:string,marks:number,maximum:number,status:string,threshold:string,details:Array<Array<string>>}>, coverage:Array<Array<string|number>>}} report
 */
export function buildStudentResultReport(report) {
  return [
    { name: 'Student result', widths: [7, 17], headers: ['Field', 'Details'], rows: [
      ['Assessment', report.assessmentName], ['Student', `${report.studentName} (${report.studentId})`],
      ['Score', `${report.score} / ${report.maximum} (${report.percentage}%)`], ['Outcome', report.outcome],
      ['Review', `${report.questions.length} questions. Scored subquestions are included in question totals.`],
    ] },
    ...report.questions.map((question, index) => ({ name: `Question ${index + 1}`, widths: [6, 18], headers: ['Field', 'Details'], rows: [
      ['Section', question.section], ['Question', question.title], ['Marks', `${question.marks} / ${question.maximum}`],
      ['Status', question.status], ['Threshold', question.threshold], ...question.details,
    ] })),
    { name: 'Assessment question coverage', widths: [7, 12, 5], headers: ['Category', 'Tag', 'Question count'], rows: report.coverage },
  ]
}

/** Download all report sections directly as a PDF, independently of screen expansion. */
export async function downloadStudentResultReport(report) {
  const { createStudentResultPdf } = await import('./studentResultPdf')
  const blob = await createStudentResultPdf(report)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${`${report.assessmentName}-${report.studentId}`.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-result.pdf`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
