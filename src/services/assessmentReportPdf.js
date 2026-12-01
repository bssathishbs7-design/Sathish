/** Convert the full report into readable record tables, avoiding a cramped wide PDF.
 * @param {Array<Array<string|number|null>>} report Assessment title and tables separated by empty rows.
 * @param {string[]} names Table names in source order.
 */
export function buildAssessmentPdfSections(report, names) {
  const blocks = [[]]
  report.slice(1).forEach(row => { if (!row.length) blocks.push([]); else blocks.at(-1).push(row) })
  return [
    { name: 'Assessment report', widths: [6, 18], headers: ['Field', 'Details'], rows: [report[0], ['Scope', 'Full assessment report, independent of screen filters.'], ['Reading the report', 'Pending means not yet evaluated. Zero is an evaluated score. Percentages use a 0–100 scale.']] },
    ...blocks.flatMap(([headers, ...rows], index) => rows.length ? rows.map((row, rowIndex) => ({
      name: `${names[index]} - ${rowIndex + 1}`, widths: [7, 17], headers: ['Field', 'Details'],
      rows: headers.map((header, column) => [header, row[column] == null ? 'Pending' : typeof row[column] === 'number' ? Number(row[column].toFixed(2)) : row[column]]),
    })) : [{ name: names[index], widths: [24], headers: ['Status'], rows: [['No records available.']] }]),
  ]
}

/** Generate a downloadable PDF from the same report data used for Excel. */
export async function downloadAssessmentReportPdf(report, assessmentName, names, suffix) {
  const { createBlueprintPdf } = await import('./blueprintTemplatePdf')
  const blob = await createBlueprintPdf(assessmentName, buildAssessmentPdfSections(report, names))
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${String(assessmentName).replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${suffix}.pdf`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
