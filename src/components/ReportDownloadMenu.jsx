import { useLayoutEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, Download, FileText, Sheet } from 'lucide-react'
import './ReportDownloadMenu.css'

/** Shared asynchronous report format chooser.
 * @param {{onDownload:(format:'pdf'|'excel')=>Promise<void>, className?:string}} props
 */
export default function ReportDownloadMenu({ onDownload, className = '' }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const trigger = useRef(null)
  const menu = useRef(null)
  const id = useId()
  useLayoutEffect(() => {
    if (!open) return undefined
    const position = () => {
      const rect = trigger.current.getBoundingClientRect()
      const box = menu.current
      // Body portals do not inherit the assessment page's scoped theme tokens.
      const styles = getComputedStyle(trigger.current)
      for (const property of styles) {
        if (property.startsWith('--')) box.style.setProperty(property, styles.getPropertyValue(property))
      }
      box.style.left = `${Math.max(8, Math.min(rect.right - box.offsetWidth, window.innerWidth - box.offsetWidth - 8))}px`
      box.style.top = `${rect.bottom + box.offsetHeight + 8 < window.innerHeight ? rect.bottom + 4 : Math.max(8, rect.top - box.offsetHeight - 4)}px`
    }
    position()
    menu.current.querySelector('button')?.focus()
    const outside = event => { if (!menu.current?.contains(event.target) && !trigger.current?.contains(event.target)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    return () => { document.removeEventListener('pointerdown', outside); window.removeEventListener('resize', position); window.removeEventListener('scroll', position, true) }
  }, [open])
  const choose = async format => {
    setOpen(false)
    setBusy(true)
    setError('')
    try { await onDownload(format) } catch { setError('Download failed. Please try again.') }
    finally { setBusy(false); trigger.current?.focus() }
  }
  const keyboard = event => {
    const buttons = [...menu.current.querySelectorAll('button')]
    const current = buttons.indexOf(document.activeElement)
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : event.key === 'ArrowDown' ? (current + 1) % 2 : event.key === 'ArrowUp' ? (current + 1) % 2 : null
    if (index !== null) { event.preventDefault(); buttons[index].focus() }
    if (event.key === 'Escape' || event.key === 'Tab') { event.preventDefault(); setOpen(false); trigger.current.focus() }
  }
  return <span className="report-download">
    <button ref={trigger} type="button" className={`report-download-trigger ${className}`} disabled={busy} aria-busy={busy} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(value => !value)} onKeyDown={event => { if (['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); setOpen(true) } }}>
      <Download size={16} aria-hidden="true" />{busy ? 'Preparing report...' : 'Download report'}<ChevronDown size={14} aria-hidden="true" />
    </button>
    {error && <span className="report-download-error" role="alert">{error}</span>}
    {open && createPortal(<div ref={menu} id={id} role="menu" aria-label="Report format" className="report-download-options" onKeyDown={keyboard}>
      <button type="button" role="menuitem" onClick={() => choose('pdf')}><FileText size={16} aria-hidden="true" />Download PDF</button>
      <button type="button" role="menuitem" onClick={() => choose('excel')}><Sheet size={16} aria-hidden="true" />Download Excel</button>
    </div>, document.body)}
  </span>
}
