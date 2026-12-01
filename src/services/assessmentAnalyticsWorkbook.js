/** Build four consistently formatted sheets from the analytics report's tabular blocks.
 * @param {Array<Array<string|number|null>>} report Assessment row, then four tables separated by empty rows.
 * @returns {Object[]} write-excel-file worksheet definitions.
 */
export function buildAnalyticsWorksheets(report, options = {}) {
  const assessmentName = String(report[0]?.[1] || 'Assessment')
  const blocks = [[]]
  report.slice(1).forEach(row => {
    if (!row.length) blocks.push([])
    else blocks.at(-1).push(row)
  })
  const names = options.names || ['Students', 'Section summary', 'Question analysis', 'Attainment']
  const widths = options.widths || [[20, 30, 25, 18, 18], [32, 14, 16, 18, 18, 20, 20], [30, 65, 16, 14, 18, 16, 20, 20, 18], [20, 48, 18, 16, 18, 14, 20]]
  return blocks.map((block, index) => {
    const [headers, ...rows] = block
    const columns = widths[index].map(width => ({ width }))
    const merged = (value, extra) => [{ value, type: String, columnSpan: headers.length, wrap: true, ...extra }, ...Array(headers.length - 1).fill(null)]
    return {
      sheet: names[index], columns, stickyRowsCount: 4, showGridLines: false,
      data: [
        merged(`${assessmentName} — ${names[index]}`, { fontWeight: 'bold', fontSize: 16, textColor: '#0F6844', height: 32 }),
        merged('Pending = not yet evaluated. Zero = evaluated with no marks. Percentages use a 0–100 scale.', { fontSize: 11, textColor: '#333333', height: 30 }),
        merged(options.note || (index === 2 ? 'Question averages use the same evaluated students as their section summary.' : 'Each row represents one record. Headers remain visible when scrolling.'), { fontSize: 11, height: 28 }),
        headers.map(value => ({ value, type: String, fontWeight: 'bold', backgroundColor: '#0F6844', textColor: '#FFFFFF', wrap: true, height: 32, alignVertical: 'center' })),
        ...rows.map(row => {
          const lines = Math.max(...row.map((value, column) => Math.ceil(String(value ?? 'Pending').length / Math.max(10, widths[index][column] - 3))))
          return row.map((value, column) => ({
            value: value ?? 'Pending', type: typeof value === 'number' ? Number : String,
            ...(typeof value === 'number' ? { format: /average/i.test(headers[column]) && !/%/.test(headers[column]) ? '0.0' : '0.##' } : {}),
            align: typeof value === 'number' ? 'right' : 'left', alignVertical: 'top', wrap: true,
            height: Math.max(28, lines * 15 + 10), fontSize: 11, textColor: '#333333',
            bottomBorderColor: '#D6E8DF', bottomBorderStyle: 'hair',
          }))
        }),
      ],
    }
  })
}

/** Create the workbook in the browser without changing analytics values. */
export async function downloadAnalyticsWorkbook(report, assessmentName, options = {}) {
  const { default: writeExcel } = await import('write-excel-file/browser')
  const blob = await writeExcel(buildAnalyticsWorksheets(report, options)).toBlob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${String(assessmentName).replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${options.suffix || 'analytics'}.xlsx`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
