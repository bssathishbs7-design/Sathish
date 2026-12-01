import { canvasReportPdf } from './canvasReportPdf.js'

/** Render the complete student result with readable, paginated question reviews.
 * @param {Object} report Same data contract as buildStudentResultReport.
 * @returns {Promise<Blob>}
 */
export async function createStudentResultPdf(report) {
  await document.fonts.ready
  const width = 612, height = 792, margin = 40, content = width - margin * 2, bottom = 744
  const pages = []
  // Fixed light print palette from Medsy; independent of the active screen theme.
  const ink = '#333333', forest = '#0F6844', mist = '#F5F5F5', white = '#FFFFFF'
  let ctx, y, continuation = ''
  const font = (size = 11, bold = false) => { ctx.font = `${bold ? 700 : 400} ${size}px Inter, Arial` }
  const lines = (value, available, size = 11, bold = false) => {
    font(size, bold)
    const result = []
    for (const paragraph of String(value ?? '').split('\n')) {
      let line = ''
      for (const word of paragraph.split(/\s+/)) {
        if (line && ctx.measureText(`${line} ${word}`).width > available) { result.push(line); line = '' }
        for (const char of (line ? ' ' : '') + word) {
          if (ctx.measureText(line + char).width > available) { result.push(line); line = '' }
          line += char
        }
      }
      result.push(line)
    }
    return result
  }
  const page = (continued = true) => {
    const canvas = document.createElement('canvas')
    canvas.width = width * 2; canvas.height = height * 2
    ctx = canvas.getContext('2d'); ctx.scale(2, 2)
    ctx.fillStyle = white; ctx.fillRect(0, 0, width, height)
    pages.push(canvas)
    font(11, true); ctx.fillStyle = forest; ctx.fillText('Student result report', margin, 28)
    ctx.fillRect(margin, 36, content, 1)
    y = 56
    if (continued && continuation) {
      for (const line of lines(`${continuation} · continued`, content, 11, true)) {
        ctx.fillText(line, margin, y); y += 16
      }
      y += 8
    }
  }
  const ensure = amount => { if (y + amount > bottom) page() }
  const text = (value, { size = 11, bold = false, colour = ink, indent = 0, gap = 8 } = {}) => {
    const wrapped = lines(value, content - indent, size, bold)
    for (const line of wrapped) {
      ensure(size + 5); font(size, bold); ctx.fillStyle = colour
      ctx.fillText(line, margin + indent, y + size); y += size + 5
    }
    y += gap
  }
  const band = title => {
    const wrapped = lines(title, content - 24, 12, true)
    ensure(wrapped.length * 17 + 44)
    ctx.fillStyle = mist; ctx.fillRect(margin, y, content, wrapped.length * 17 + 16)
    ctx.fillStyle = forest; font(12, true)
    wrapped.forEach((line, index) => ctx.fillText(line, margin + 12, y + 20 + index * 17))
    y += wrapped.length * 17 + 28
  }
  page()
  text(report.assessmentName, { size: 20, bold: true, colour: forest })
  text(`${report.studentName}  |  Student ID: ${report.studentId}`, { bold: true })
  text(`${report.score} / ${report.maximum} marks   ·   ${report.percentage}%`, { size: 22, bold: true })
  text(`Outcome: ${report.outcome}`, { bold: true })
  text(`${report.questions.length} questions. Subquestion marks are included in each question total.`)
  const groups = new Map()
  report.questions.forEach((question, index) => {
    const section = question.section || 'Questions'
    if (!groups.has(section)) groups.set(section, [])
    groups.get(section).push({ ...question, number: index + 1 })
  })
  band('Section summary')
  for (const [section, questions] of groups) {
    const awarded = questions.reduce((sum, q) => sum + Number(q.marks || 0), 0)
    const maximum = questions.reduce((sum, q) => sum + Number(q.maximum || 0), 0)
    ensure(lines(section, content, 11, true).length * 16 + 44)
    text(section, { bold: true, gap: 0 })
    text(`${questions.length} questions  ·  ${Number(awarded.toFixed(2))} / ${maximum} marks  ·  ${maximum ? Math.round(awarded / maximum * 100) + '%' : 'Not applicable'}`)
  }
  for (const [section, questions] of groups) {
    continuation = section
    page(false)
    band(section)
    for (const question of questions) {
      continuation = section
      const blockHeight = 24 + lines(question.title, content, 11, true).length * 16 + 8
        + lines(`${question.status}  ·  ${question.threshold}`, content).length * 16 + 8
        + (question.details || []).reduce((total, [label, value]) => total
          + lines(label, content, 11, true).length * 16
          + lines(value || 'Not provided', content - 12).length * 16 + 8, 0) + 20
      // Keep ordinary questions together. Only answers longer than a page split.
      if (blockHeight < bottom - 112) ensure(blockHeight)
      else ensure(112)
      continuation = `${section} · Question ${question.number}`
      text(`Question ${question.number}   ·   ${question.marks} / ${question.maximum} marks`, { bold: true, colour: forest })
      text(question.title, { bold: true })
      text(`${question.status}  ·  ${question.threshold}`)
      for (const [label, value] of question.details || []) {
        ensure(52)
        text(label, { bold: true, gap: 0 })
        text(value || 'Not provided', { indent: 12 })
      }
      ensure(12); ctx.fillStyle = forest; ctx.fillRect(margin, y, content, .5); y += 20
    }
  }
  if (report.coverage?.length) {
    continuation = 'Assessment question coverage'; page(false); band('Assessment question coverage')
    text('These counts describe the exam content, not student performance.')
    for (const [category, tag, count] of report.coverage) text(`${category} · ${tag}: ${count} questions`)
  }
  pages.forEach((canvas, index) => {
    const footer = canvas.getContext('2d')
    footer.font = '11px Inter, Arial'; footer.fillStyle = ink
    footer.fillText(`Student ID: ${report.studentId}`, margin, height - 24)
    const label = `Page ${index + 1} of ${pages.length}`
    footer.fillText(label, width - margin - footer.measureText(label).width, height - 24)
  })
  return canvasReportPdf(pages, width, height)
}
