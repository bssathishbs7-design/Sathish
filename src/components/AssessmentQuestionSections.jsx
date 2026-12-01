import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import './AssessmentQuestionSections.css'

/** Collapsible analytics sections.
 * @param {{sections: Array<{key: string, title: string, questions: Object[], totalMarks: number, averageMarks: number|null, evaluatedCount: number, eligibleCount: number}>, children: function(Object[]): import('react').ReactNode}} props Section summaries and question renderer.
 */
export default function AssessmentQuestionSections({ sections = [], children }) {
  const id = useId()
  const [open, setOpen] = useState({})
  if (!sections.length) return <div className="aoa-empty-inline">No questions available.</div>
  return <div className="assessment-question-sections">
    {sections.map((section, index) => {
      const expanded = open[section.key] ?? index === 0
      const pending = section.averageMarks === null
      const percentage = !pending && section.totalMarks > 0 ? Math.round(section.averageMarks / section.totalMarks * 100) : null
      const panelId = `${id}-${index}`
      return <section className="assessment-question-section" key={section.key}>
        <h3><button type="button" aria-expanded={expanded} aria-controls={panelId} onClick={() => setOpen(current => ({ ...current, [section.key]: !expanded }))}>
          <span className="aqs-title"><strong>{section.title}</strong><small>{section.questions.length} {section.questions.length === 1 ? 'question' : 'questions'} · {section.totalMarks} marks</small></span>
          <span className="aqs-metric"><small>Class average</small><strong>{pending ? 'Pending' : `${section.averageMarks.toFixed(1)} / ${section.totalMarks}`}</strong></span>
          <span className="aqs-metric"><small>Average %</small><strong>{percentage === null ? 'Pending' : `${percentage}%`}</strong></span>
          <span className="aqs-metric aqs-count"><small>Students evaluated</small><strong>{section.evaluatedCount} / {section.eligibleCount}</strong></span>
          <ChevronDown size={18} className={expanded ? 'is-open' : ''} aria-hidden="true" />
        </button></h3>
        <div id={panelId} hidden={!expanded}>{expanded && children(section.questions)}</div>
      </section>
    })}
  </div>
}
