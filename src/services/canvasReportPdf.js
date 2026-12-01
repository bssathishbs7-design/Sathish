/** Package 2x-resolution report canvases into a downloadable PDF. */
export function canvasReportPdf(pages, width, height) {
  const jpegPages = pages.map(canvas => Uint8Array.from(atob(canvas.toDataURL('image/jpeg', .95).split(',')[1]), c => c.charCodeAt(0)))
  const encoder = new TextEncoder(), chunks = [], offsets = [0]
  let length = 0
  const append = value => { const bytes = typeof value === 'string' ? encoder.encode(value) : value; chunks.push(bytes); length += bytes.length }
  const object = (id, body, bytes) => { offsets[id] = length; append(`${id} 0 obj\n${body}`); if (bytes) { append('\nstream\n'); append(bytes); append('\nendstream') } append('\nendobj\n') }
  append('%PDF-1.4\n')
  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  object(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`)
  jpegPages.forEach((bytes, i) => {
    const id = 3 + i * 3
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /XObject << /Image ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`)
    object(id + 1, `<< /Type /XObject /Subtype /Image /Width ${width * 2} /Height ${height * 2} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.length} >>`, bytes)
    const command = `q ${width} 0 0 ${height} 0 0 cm /Image Do Q`
    object(id + 2, `<< /Length ${command.length} >>`, encoder.encode(command))
  })
  const xref = length
  append(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`)
  offsets.slice(1).forEach(offset => append(`${String(offset).padStart(10, '0')} 00000 n \n`))
  append(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`)
  return new Blob(chunks, { type: 'application/pdf' })
}
