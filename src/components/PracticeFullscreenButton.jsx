import { useEffect, useRef, useState } from 'react'
import { Maximize, Minimize } from 'lucide-react'
import SaveChangesDialog from './SaveChangesDialog'
import './PracticeFullscreenButton.css'

/** Optional fullscreen for practice exams. The document root keeps portalled dialogs visible.
 * @param {{theme?: string, initialError?: string}} props Theme and any failed fullscreen request from Start Exam.
 */
export default function PracticeFullscreenButton({ theme, initialError = '' }) {
  const [fullscreen, setFullscreen] = useState(Boolean(document.fullscreenElement))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(initialError)
  const owned = useRef(document.fullscreenElement === document.documentElement)
  const mounted = useRef(false)
  const supported = Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen)
  useEffect(() => {
    mounted.current = true
    const sync = () => {
      setFullscreen(Boolean(document.fullscreenElement))
      if (!document.fullscreenElement) owned.current = false
    }
    document.addEventListener('fullscreenchange', sync)
    return () => {
      mounted.current = false
      document.removeEventListener('fullscreenchange', sync)
      // StrictMode re-runs setup immediately; only leave fullscreen on a real unmount.
      queueMicrotask(() => {
        if (!mounted.current && owned.current && document.fullscreenElement === document.documentElement) {
          document.exitFullscreen().catch(() => {})
        }
      })
    }
  }, [])
  const toggle = async () => {
    if (!supported || busy) return
    setBusy(true)
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else {
        await document.documentElement.requestFullscreen()
        owned.current = true
        if (!mounted.current && document.fullscreenElement) await document.exitFullscreen()
      }
    } catch {
      if (mounted.current) setError('Fullscreen could not be changed. You can continue your practice exam in this window or try again.')
    } finally {
      if (mounted.current) setBusy(false)
    }
  }
  const label = fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'
  const FullscreenIcon = fullscreen ? Minimize : Maximize
  return <>
    <button type="button" className="practice-fullscreen-button" aria-label={label} aria-pressed={fullscreen}
      title={supported ? label : 'Fullscreen is not supported by this browser'} disabled={!supported || busy} aria-busy={busy} onClick={toggle}>
      <FullscreenIcon size={16} aria-hidden="true" />
    </button>
    {error && <SaveChangesDialog theme={theme} title="Fullscreen unavailable" description={error} onCancel={() => setError('')} cancelLabel="Continue exam" />}
  </>
}
