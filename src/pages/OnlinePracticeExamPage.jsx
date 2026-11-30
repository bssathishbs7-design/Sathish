import { ExamWorkspaceHeader, ExamWorkspaceSummary, ExamQuestionStatusLegend, ExamWorkspaceFooter } from '../components/ExamWorkspaceChrome'
import { getAssessmentStudentId } from '../services/assessmentStudentIdentity'
import DescriptiveAnswerEditor from '../components/DescriptiveAnswerEditor'
import useExamAttemptPersistence from '../services/useExamAttemptPersistence'
import ExamSaveError from '../components/ExamSaveError'
import SaveChangesDialog from '../components/SaveChangesDialog'
import PracticeFullscreenButton from '../components/PracticeFullscreenButton'
import { descriptiveResponseKey, descriptiveProgress, descriptiveQuestionProgress, persistAssessmentAttempt, normalizeDescriptiveResponses } from '../services/descriptiveResponses'
import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ArrowLeft, Award, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock3, FileText, Hash, Info, ListChecks, Moon, Sun, Timer, X } from 'lucide-react'
import { APP_PAGES } from '../config/appPages'
import '../styles/assessment-pages.css'
import './OnlineExamAlignment.css'
import './OnlinePracticeTheme.css'
import './OnlinePracticeExamPage.css'

const ONLINE_PRACTICE_EXAM_STORAGE_KEY = 'vx-online-practice-exam-assessment'
const ASSESSMENT_PUBLISHED_STORAGE_KEY = 'vx-assessment-published'
const CREATE_ASSESSMENT_SECTION_TITLES_KEY = 'vx-create-assessment-section-titles'
const CREATE_ASSESSMENT_SECTION_ORDER_KEY = 'vx-create-assessment-section-order'
const CREATE_ASSESSMENT_CUSTOM_SECTIONS_KEY = 'vx-create-assessment-custom-sections'
const STUDENT_EXAM_TIME_EXTENSIONS_KEY = 'vx-student-exam-time-extensions'
const STUDENT_EXAM_TIME_EXTENSION_EVENT = 'vx-student-exam-time-extension-changed'
const STUDENT_EXAM_SUBMISSION_STATUS_KEY = 'vx-student-exam-submission-status'
const STUDENT_EXAM_SUBMISSION_STATUS_EVENT = 'vx-student-exam-submission-status-changed'
const STUDENT_EXAM_SESSION_KEY = 'vx-student-exam-session'
const STUDENT_EXAM_SESSION_EVENT = 'vx-student-exam-session-changed'
const STUDENT_EXAM_RESET_KEY = 'vx-student-exam-reset-state'
const STUDENT_EXAM_RESET_EVENT = 'vx-student-exam-reset-changed'
const ONLINE_PRACTICE_ATTEMPT_STORAGE_KEY = 'vx-online-practice-exam-attempts'
const ASSESSMENT_PUBLISHED_CHANGED_EVENT = 'vx-assessment-published-changed'

const PREVIEW_SECTION_CONFIG = [
  { key: 'MCQ', defaultTitle: 'Multiple Choice Question' },
  { key: 'SAQs', defaultTitle: 'Short Answer Questions' },
  { key: 'MEQs', defaultTitle: 'Modified Essay Questions' },
  { key: 'LAQs', defaultTitle: 'Long Answer Questions' },
]
const PREVIEW_SECTION_KEY_SET = new Set(PREVIEW_SECTION_CONFIG.map((section) => section.key))

const readSelectedAssessment = () => {
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(ONLINE_PRACTICE_EXAM_STORAGE_KEY) || 'null')
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

const getAssessmentId = (assessment) => (
  assessment?.id || assessment?.assessmentId || assessment?.setup?.assessmentId || 'selected-assessment'
)

const readStudentTimeExtension = (assessment, studentId = getAssessmentStudentId()) => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STUDENT_EXAM_TIME_EXTENSIONS_KEY) || 'null')
    const assessmentExtensions = parsed?.[getAssessmentId(assessment)]
    const studentExtension = assessmentExtensions?.[studentId]
    return studentExtension && typeof studentExtension === 'object' ? studentExtension : {}
  } catch {
    return {}
  }
}

const readStudentExamReset = (assessment, studentId = getAssessmentStudentId()) => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STUDENT_EXAM_RESET_KEY) || 'null')
    const reset = parsed?.[getAssessmentId(assessment)]?.[studentId]
    return reset && typeof reset === 'object' ? reset : null
  } catch {
    return null
  }
}

const readStoredAttempt = (assessment, studentId = getAssessmentStudentId()) => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(ONLINE_PRACTICE_ATTEMPT_STORAGE_KEY) || 'null')
    const attempt = parsed?.[getAssessmentId(assessment)]?.[studentId]
    return attempt && typeof attempt === 'object' ? attempt : null
  } catch {
    return null
  }
}

const getInitialStoredAttempt = (assessment, studentId = getAssessmentStudentId()) => {
  const attempt = readStoredAttempt(assessment, studentId)
  const reset = readStudentExamReset(assessment, studentId)
  if (!reset?.version) return attempt
  if (attempt?.appliedResetVersion === reset.version) return attempt
  if (reset.mode === 'clear') return { appliedResetVersion: reset.version }
  return {
    ...(attempt || {}),
    hasStarted: false,
    examStartedAt: null,
    isMcqSubmitted: false,
    isDescriptiveSubmitted: false,
    isAssessmentSubmitted: false,
    appliedResetVersion: reset.version,
  }
}

const writeStoredAttempt = (assessment, attempt, studentId = getAssessmentStudentId()) => persistAssessmentAttempt(ONLINE_PRACTICE_ATTEMPT_STORAGE_KEY, getAssessmentId(assessment), studentId, attempt)

const writeStudentSubmissionStatus = (assessment, status, studentId = getAssessmentStudentId()) => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STUDENT_EXAM_SUBMISSION_STATUS_KEY) || 'null')
    const statuses = parsed && typeof parsed === 'object' ? parsed : {}
    const assessmentId = getAssessmentId(assessment)
    const assessmentStatuses = statuses[assessmentId] || {}
    const nextStatuses = {
      ...statuses,
      [assessmentId]: {
        ...assessmentStatuses,
        [studentId]: {
          status,
          updatedAt: new Date().toISOString(),
        },
      },
    }

    window.localStorage.setItem(STUDENT_EXAM_SUBMISSION_STATUS_KEY, JSON.stringify(nextStatuses))
    window.dispatchEvent(new CustomEvent(STUDENT_EXAM_SUBMISSION_STATUS_EVENT, {
      detail: { assessmentId, studentId, status },
    }))
  } catch {
    // Submission status sharing is best-effort for the faculty controls page.
  }
}

const writeStudentExamSession = (assessment, loginTime, studentId = getAssessmentStudentId()) => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STUDENT_EXAM_SESSION_KEY) || 'null')
    const sessions = parsed && typeof parsed === 'object' ? parsed : {}
    const assessmentId = getAssessmentId(assessment)
    const assessmentSessions = sessions[assessmentId] || {}
    const nextSessions = {
      ...sessions,
      [assessmentId]: {
        ...assessmentSessions,
        [studentId]: {
          ...(assessmentSessions[studentId] || {}),
          loginTime: new Date(loginTime).toISOString(),
          examType: 'Practice',
          attendance: 'P',
          updatedAt: new Date().toISOString(),
        },
      },
    }

    window.localStorage.setItem(STUDENT_EXAM_SESSION_KEY, JSON.stringify(nextSessions))
    window.dispatchEvent(new CustomEvent(STUDENT_EXAM_SESSION_EVENT, {
      detail: { assessmentId, studentId, loginTime },
    }))
  } catch {
    // Session sharing is best-effort for the faculty controls page.
  }
}

const stripHtml = (value) => String(value ?? '')
  .replace(/<\/?[A-Za-z][^>]*>/g, ' ')
  .replace(/&nbsp;/g, ' ')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ')
  .trim()

const formatDisplayDate = (value) => {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('en-GB').replace(/\//g, '-')
}

const parseAssessmentDate = (value) => {
  if (!value) return null
  const normalized = String(value).trim()
  const isoMatch = normalized.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  const displayMatch = normalized.match(/^(\d{2})-(\d{2})-(\d{4})$/)

  if (isoMatch) return new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]))
  if (displayMatch) return new Date(Number(displayMatch[3]), Number(displayMatch[2]) - 1, Number(displayMatch[1]))

  const parsed = new Date(normalized)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

const applyAssessmentTime = (date, value) => {
  if (!date) return null
  const nextDate = new Date(date)
  const match = String(value || '').trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/i)

  if (!match) {
    nextDate.setHours(0, 0, 0, 0)
    return nextDate
  }

  let hours = Number(match[1])
  const minutes = Number(match[2] || 0)
  const period = String(match[3] || '').toUpperCase()

  if (period === 'PM' && hours < 12) hours += 12
  if (period === 'AM' && hours === 12) hours = 0

  nextDate.setHours(hours, minutes, 0, 0)
  return nextDate
}

const isDescriptiveQuestionType = (type) => (
  type === 'Descriptive Question'
  || String(type ?? '').toLowerCase().includes('descriptive')
  || String(type ?? '').includes('SAQs')
  || String(type ?? '').includes('MEQs')
  || String(type ?? '').includes('LAQs')
)

const getQuestionText = (question) => (
  stripHtml(question?.questionText)
  || stripHtml(question?.text)
  || stripHtml(question?.prompt)
  || stripHtml(question?.title)
  || stripHtml(question?.question)
  || 'Question text not available'
)

const getOptionText = (option) => (
  stripHtml(option?.label ?? option?.text ?? option?.value ?? option) || 'Option'
)

const getMarks = (question) => (
  question?.marks
  ?? question?.totalMarks
  ?? question?.mark
  ?? '-'
)

const hasVisibleMarks = (value) => {
  const text = String(value ?? '').trim()
  return text !== '' && text !== '-' && Number(text) !== 0
}

const parseMarksValue = (value) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

const getQuestionMarksTotal = (question) => {
  if (!isDescriptiveQuestionType(question?.type)) {
    if (question?.type === 'MCQ' && !parseMarksValue(question?.marks)) return 1
    return parseMarksValue(getMarks(question))
  }

  const sections = Array.isArray(question?.descriptiveSections) ? question.descriptiveSections : []
  const sectionMarks = sections.reduce((total, section) => {
    const children = Array.isArray(section.children) ? section.children : []
    const childMarks = children.reduce((sum, child) => sum + parseMarksValue(child.marks), 0)
    const ownMarks = children.length ? 0 : parseMarksValue(section.marks)
    return total + ownMarks + childMarks
  }, 0)

  return (sections.length ? 0 : parseMarksValue(question?.marks)) + sectionMarks
}

const renderQuestionImages = (images, className = '', onPreview) => (
  Array.isArray(images) && images.length ? (
    <div className={`online-practice-question-images ${className}`.trim()} aria-label="Question images">
      {images.map((image, imageIndex) => (
        <figure key={image.id ?? `${image.name || 'image'}-${imageIndex}`}>
          <span>{String.fromCharCode(65 + imageIndex)}</span>
          <button type="button" onClick={() => onPreview?.(images, imageIndex)} aria-label={`Preview question image ${String.fromCharCode(65 + imageIndex)}`}>
            <img src={image.url} alt={image.name || `Question image ${imageIndex + 1}`} />
          </button>
        </figure>
      ))}
    </div>
  ) : null
)

const toRoman = (value) => {
  const numerals = [
    ['X', 10],
    ['IX', 9],
    ['V', 5],
    ['IV', 4],
    ['I', 1],
  ]
  let remaining = Math.max(1, value)
  let output = ''

  numerals.forEach(([symbol, amount]) => {
    while (remaining >= amount) {
      output += symbol
      remaining -= amount
    }
  })

  return output
}

const toLowerRoman = (value) => toRoman(value).toLowerCase()

const isCustomPreviewSectionKey = (key) => String(key ?? '').startsWith('custom-section-')

const getSummaryTypeLabel = (type) => {
  if (type === 'MCQ') return 'MCQ'
  if (String(type).includes('MEQs')) return 'MEQs'
  if (String(type).includes('LAQs')) return 'LAQs'
  if (String(type).includes('SAQs') || type === 'Descriptive Question') return 'SAQs'
  return type || 'Question'
}

const getPreviewSectionKey = (item) => (
  PREVIEW_SECTION_KEY_SET.has(item?.previewSectionKey) || isCustomPreviewSectionKey(item?.previewSectionKey)
    ? item.previewSectionKey
    : getSummaryTypeLabel(item?.type)
)

const getAssessmentStorageSuffix = (setup = {}) => {
  if (setup.assessmentId) return String(setup.assessmentId)
  const signature = [
    setup.collegeName,
    setup.assessmentName,
    setup.academicYear,
    setup.examCategory,
    setup.course,
    setup.year,
  ].filter(Boolean).join('|')
  return signature ? signature.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : 'draft'
}

const readJsonStorage = (key, fallback) => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) || 'null')
    return parsed ?? fallback
  } catch {
    return fallback
  }
}

const getPreviewSectionTitles = (setup = {}) => {
  const suffix = getAssessmentStorageSuffix(setup)
  const defaults = PREVIEW_SECTION_CONFIG.reduce((titles, section) => ({
    ...titles,
    [section.key]: section.defaultTitle,
  }), {})
  const customSections = readJsonStorage(`${CREATE_ASSESSMENT_CUSTOM_SECTIONS_KEY}:${suffix}`, [])
  const customTitles = Array.isArray(customSections)
    ? Object.fromEntries(customSections.map((section) => [
      section.key,
      section.title || section.defaultTitle || 'New Section',
    ]))
    : {}
  const savedTitles = readJsonStorage(`${CREATE_ASSESSMENT_SECTION_TITLES_KEY}:${suffix}`, {})

  return {
    ...defaults,
    ...customTitles,
    ...(savedTitles && typeof savedTitles === 'object' ? savedTitles : {}),
  }
}

const getPreviewSectionOrder = (setup = {}, questions = []) => {
  const suffix = getAssessmentStorageSuffix(setup)
  const defaultOrder = PREVIEW_SECTION_CONFIG.map((section) => section.key)
  const savedOrder = readJsonStorage(`${CREATE_ASSESSMENT_SECTION_ORDER_KEY}:${suffix}`, [])
  const questionKeys = questions.map(getPreviewSectionKey).filter(Boolean)
  const orderedKeys = Array.isArray(savedOrder) ? savedOrder : []

  return [
    ...orderedKeys,
    ...defaultOrder,
    ...questionKeys,
  ].filter((key, index, rows) => rows.indexOf(key) === index)
}

const getPreviewSectionToneClass = (key) => {
  if (key === 'MCQ') return 'type-mcq'
  if (key === 'SAQs') return 'type-saqs'
  if (key === 'MEQs') return 'type-meqs'
  if (key === 'LAQs') return 'type-laqs'
  if (isCustomPreviewSectionKey(key)) return 'type-custom'
  return 'type-custom'
}

const getDescriptiveSectionTitle = (type) => {
  const normalized = String(type || 'Descriptive Questions')
    .replace(/\bSAQs?\b/gi, '')
    .replace(/\bDirect\b/gi, 'Direct')
    .replace(/\bModified\s+Essay\b/gi, 'Essay')
    .replace(/\bDescriptive\s+Question\b/gi, 'Descriptive Questions')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  return normalized || 'Descriptive Questions'
}

const getDescriptiveSubQuestions = (question) => {
  const sections = Array.isArray(question?.descriptiveSections) ? question.descriptiveSections : []
  if (sections.length) return sections
  const subQuestions = Array.isArray(question?.subQuestions) ? question.subQuestions : []
  if (subQuestions.length) return subQuestions
  return []
}

const getInstructionLines = (value) => stripHtml(value)
  .split(/\n+|(?:\s*•\s*)/)
  .map((line) => line.trim())
  .filter(Boolean)

const parseDurationToSeconds = (value) => {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.max(0, Math.round(value * 60))
  const text = String(value ?? '').trim()
  if (!text) return 0
  const parts = text.split(':').map((part) => Number(part.trim()))
  if (parts.some((part) => Number.isNaN(part))) return 0
  if (parts.length === 3) return Math.max(0, (parts[0] * 3600) + (parts[1] * 60) + parts[2])
  if (parts.length === 2) return Math.max(0, (parts[0] * 3600) + (parts[1] * 60))
  return Math.max(0, parts[0] * 60)
}

const formatCountdown = (seconds) => {
  const remaining = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(remaining / 3600)
  const minutes = Math.floor((remaining % 3600) / 60)
  const secs = remaining % 60
  const pad = (value) => String(value).padStart(2, '0')

  if (hours > 0) return `${pad(hours)}:${pad(minutes)}:${pad(secs)}`
  return `${pad(minutes)}:${pad(secs)}`
}

const getDescriptiveSectionDomId = (key) => `online-practice-desc-${String(key || 'section').replace(/[^a-zA-Z0-9_-]/g, '-')}`
const getMcqQuestionKey = (question, index) => String(question?.id ?? `mcq-${index}`)
const isAnswerInputMode = (value) => String(value || '').toLowerCase().includes('answer')
const isOnlinePracticeAssessment = (assessment) => (
  String(assessment?.examMode || '').toLowerCase() === 'online'
  && String(assessment?.supervisionType || '').toLowerCase().includes('practice')
)

function OnlinePracticeExamPage({ onExit, theme = 'light', onToggleTheme }) {
  const [assessment] = useState(readSelectedAssessment)
  const [initialAttempt] = useState(() => getInitialStoredAttempt(assessment) || {})
  const [hasAgreed, setHasAgreed] = useState(false)
  const [isStarting, setIsStarting] = useState(false)
  const [fullscreenEntryError, setFullscreenEntryError] = useState('')
  const [hasStarted, setHasStarted] = useState(Boolean(initialAttempt.hasStarted))
  const [examStartedAt, setExamStartedAt] = useState(initialAttempt.examStartedAt || null)
  const [timerNow, setTimerNow] = useState(Date.now())
  const [activeSection, setActiveSection] = useState(initialAttempt.activeSection || 'mcq')
  const [questionView, setQuestionView] = useState('single')
  const [mobileMapOpen, setMobileMapOpen] = useState(false)
  const [descriptiveIndex, setDescriptiveIndex] = useState(initialAttempt.descriptiveIndex || 0)
  const [descriptiveNavigationStatuses,setDescriptiveNavigationStatuses] = useState(initialAttempt.descriptiveNavigationStatuses || {})
  const [activeDescriptiveGroupKey, setActiveDescriptiveGroupKey] = useState(initialAttempt.activeDescriptiveGroupKey || '')
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(Number(initialAttempt.activeQuestionIndex || 0))
  const [answers, setAnswers] = useState(initialAttempt.answers || {})
  const [mcqQuestionStatuses, setMcqQuestionStatuses] = useState(initialAttempt.mcqQuestionStatuses || {})
  const [descriptiveAnswers, setDescriptiveAnswers] = useState(() => normalizeDescriptiveResponses((assessment?.questionRows || []).filter(item => isDescriptiveQuestionType(item?.type)), initialAttempt.descriptiveAnswers || {}))
  const [submitModal, setSubmitModal] = useState(null)
  const [isMcqSubmitted, setIsMcqSubmitted] = useState(Boolean(initialAttempt.isAssessmentSubmitted && initialAttempt.isMcqSubmitted))
  const [isDescriptiveSubmitted, setIsDescriptiveSubmitted] = useState(Boolean(initialAttempt.isAssessmentSubmitted && initialAttempt.isDescriptiveSubmitted))
  const [isAssessmentSubmitted, setIsAssessmentSubmitted] = useState(Boolean(initialAttempt.isAssessmentSubmitted))
  const [appliedResetVersion, setAppliedResetVersion] = useState(Number(initialAttempt.appliedResetVersion || 0))
  const [isExitModalOpen, setIsExitModalOpen] = useState(false)
  const [imageUploads, setImageUploads] = useState({})
  const hasPendingImages = Object.values(imageUploads).some(Boolean)
  const handleImageBusy = (id, busy) => setImageUploads(current => {
    if (Boolean(current[id]) === busy) return current
    const next = { ...current }
    if (busy) next[id] = true
    else delete next[id]
    return next
  })
  const [isTimeLimitModalOpen, setIsTimeLimitModalOpen] = useState(false)
  const [imagePreview, setImagePreview] = useState(null)
  const [timeExtension, setTimeExtension] = useState(() => readStudentTimeExtension(assessment))

  const attemptSnapshot = useMemo(() => ({
      hasStarted,
      examStartedAt,
      activeSection,
      activeDescriptiveGroupKey,
      activeQuestionIndex,
      answers,
      mcqQuestionStatuses,
      descriptiveAnswers,
      descriptiveNavigationStatuses,
      descriptiveIndex,
      isMcqSubmitted,
      isDescriptiveSubmitted,
      isAssessmentSubmitted,
      appliedResetVersion,
    }), [
    activeDescriptiveGroupKey,
    activeQuestionIndex,
    activeSection,
    answers,
    descriptiveAnswers,
    descriptiveNavigationStatuses,
    descriptiveIndex,
    examStartedAt,
    hasStarted,
    appliedResetVersion,
    isAssessmentSubmitted,
    isDescriptiveSubmitted,
    isMcqSubmitted,
    mcqQuestionStatuses,
  ])
  const { saveAttempt, attemptSaveError } = useExamAttemptPersistence(writeStoredAttempt, assessment, attemptSnapshot)

  const questionRows = useMemo(
    () => (Array.isArray(assessment?.questionRows) ? assessment.questionRows : []),
    [assessment],
  )
  const mcqQuestions = useMemo(() => questionRows.filter((item) => item?.type === 'MCQ'), [questionRows])
  const descriptiveQuestions = useMemo(() => questionRows.filter((item) => isDescriptiveQuestionType(item?.type)), [questionRows])
  const mcqTotalMarks = useMemo(() => (
    mcqQuestions.reduce((sum, question) => sum + getQuestionMarksTotal(question), 0)
  ), [mcqQuestions])
  const currentQuestions = activeSection === 'mcq' ? mcqQuestions : descriptiveQuestions
  const currentQuestion = currentQuestions[activeQuestionIndex] ?? null
  const setup = useMemo(() => assessment?.setup ?? {}, [assessment])
  const examTypeValue = String(assessment?.examType || setup.examType || 'Hybrid').toLowerCase()
  const hasMcqSection = mcqQuestions.length > 0 && examTypeValue !== 'descriptive'
  const hasDescriptiveSection = descriptiveQuestions.length > 0 && examTypeValue !== 'mcq'
  const currentQuestionDisplayNumber = activeQuestionIndex + 1
  const descriptiveGroups = useMemo(() => {
    const titleMap = getPreviewSectionTitles(setup)
    const sectionOrder = getPreviewSectionOrder(setup, questionRows)
    const groupsByKey = new Map()

    descriptiveQuestions.forEach((question) => {
      const sectionKey = getPreviewSectionKey(question)
      const title = titleMap[sectionKey] || getDescriptiveSectionTitle(question?.type)
      const existing = groupsByKey.get(sectionKey)
      if (existing) {
        existing.questions.push(question)
        existing.totalMarks += getQuestionMarksTotal(question)
        return
      }

      groupsByKey.set(sectionKey, {
        key: sectionKey,
        title,
        totalMarks: getQuestionMarksTotal(question),
        questions: [question],
      })
    })

    return [...groupsByKey.values()]
      .sort((first, second) => sectionOrder.indexOf(first.key) - sectionOrder.indexOf(second.key))
      .map((group, index) => ({
        ...group,
        roman: `${toRoman(index + (hasMcqSection ? 2 : 1))}.`,
        toneClass: getPreviewSectionToneClass(group.key),
      }))
  }, [descriptiveQuestions, hasMcqSection, questionRows, setup])
  const descriptiveTotalMarks = useMemo(() => (
    descriptiveGroups.reduce((sum, group) => sum + group.totalMarks, 0)
  ), [descriptiveGroups])
  const mcqSectionTitle = getPreviewSectionTitles(setup).MCQ || 'Multiple Choice Question'
  const attendedMcqCount = useMemo(() => (
    mcqQuestions.filter((question, index) => (
      Number.isInteger(answers[getMcqQuestionKey(question, index)])
    )).length
  ), [answers, mcqQuestions])
  const mcqAllowsAnswerInput = isAnswerInputMode(setup.mcqDisplayType || assessment?.mcqDisplayType || 'Answer Input')
  const descriptiveAllowsAnswerInput = isAnswerInputMode(setup.descriptiveDisplayType || assessment?.descriptiveDisplayType || 'Read-Only')
  const descriptiveAnswerCounts = descriptiveProgress(descriptiveQuestions, descriptiveAnswers)
  const mcqFlaggedCount = mcqQuestions.filter((question, index) => mcqQuestionStatuses[getMcqQuestionKey(question, index)] === 'try-later').length
  const descriptiveFlaggedCount = descriptiveQuestions.filter((question, index) => descriptiveNavigationStatuses[question.id ?? index] === 'try-later').length
  const mcqAnswerSummary = mcqAllowsAnswerInput ? `${attendedMcqCount} answered, ${mcqQuestions.length - attendedMcqCount} unanswered, ${mcqFlaggedCount} marked for review` : 'Read-only section'
  const descriptiveAnswerSummary = descriptiveAllowsAnswerInput ? `${descriptiveAnswerCounts.answered} answered, ${descriptiveAnswerCounts.partial} partially answered, ${descriptiveAnswerCounts.unanswered} unanswered, ${descriptiveFlaggedCount} marked for review` : null
  const isMcqLocked = isAssessmentSubmitted
  const isDescriptiveLocked = isAssessmentSubmitted
  const headerLogo = setup.logoPreview || assessment?.logoPreview || ''
  const ThemeIcon = theme === 'dark' ? Sun : Moon
  const studentInstructionLines = getInstructionLines(setup.studentInstructions)
  const canShowStudentInstructions = setup.provideStudentInstructions === 'Yes' && studentInstructionLines.length > 0
  const totalDurationSeconds = useMemo(() => parseDurationToSeconds(assessment?.totalDuration), [assessment?.totalDuration])
  const extensionMinutes = Number(timeExtension?.extensionMinutes || 0)
  const extensionSeconds = extensionMinutes * 60
  const effectiveTotalDurationSeconds = totalDurationSeconds + extensionSeconds
  const scheduledStartAt = useMemo(() => {
    const startDate = parseAssessmentDate(assessment?.startDate)
    return applyAssessmentTime(startDate, assessment?.startTime)
  }, [assessment?.startDate, assessment?.startTime])
  const scheduledEndAt = useMemo(() => (
    scheduledStartAt && effectiveTotalDurationSeconds
      ? new Date(scheduledStartAt.getTime() + (effectiveTotalDurationSeconds * 1000))
      : null
  ), [scheduledStartAt, effectiveTotalDurationSeconds])
  const isAssessmentLive = Boolean(
    scheduledStartAt
    && scheduledEndAt
    && timerNow >= scheduledStartAt.getTime()
    && timerNow <= scheduledEndAt.getTime()
  )
  const fallbackEndAt = examStartedAt && effectiveTotalDurationSeconds ? examStartedAt + (effectiveTotalDurationSeconds * 1000) : null
  const remainingDurationSeconds = (hasStarted || isAssessmentLive) && effectiveTotalDurationSeconds
    ? Math.max(0, Math.floor(((scheduledEndAt?.getTime() || fallbackEndAt || timerNow) - timerNow) / 1000))
    : effectiveTotalDurationSeconds
  const shouldShowRemainingTime = Boolean((hasStarted || isAssessmentLive) && effectiveTotalDurationSeconds)
  const durationDisplay = shouldShowRemainingTime
    ? formatCountdown(remainingDurationSeconds)
    : assessment?.totalDuration || '-'
  const isTimeLimitCritical = shouldShowRemainingTime && remainingDurationSeconds > 0 && remainingDurationSeconds <= 300
  const headerChips = [
    { label: 'Type', value: assessment?.examType || '-', tone: 'type' },
    { label: shouldShowRemainingTime ? 'Remaining Time' : 'Duration', value: durationDisplay, tone: 'duration', isCritical: isTimeLimitCritical },
    ...(extensionMinutes > 0 ? [{ label: 'Extended', value: `+${extensionMinutes} mins`, tone: 'extended' }] : []),
    { label: 'Marks', value: assessment?.totalMarks ?? '-', tone: 'marks' },
  ]
  const detailItems = [
    { label: 'Total Marks', value: assessment?.totalMarks ?? '-', icon: Award },
    { label: 'Questions', value: assessment?.questionCount ?? questionRows.length, icon: Hash },
    { label: shouldShowRemainingTime ? 'Remaining Time' : 'Total Duration', value: durationDisplay, icon: Timer },
    { label: 'Start Date', value: formatDisplayDate(assessment?.startDate), icon: CalendarDays },
    { label: 'Start Time', value: assessment?.startTime || '-', icon: Clock3 },
    { label: 'End Date', value: formatDisplayDate(assessment?.endDate), icon: CalendarDays },
  ]
  const submitModalCopy = {
    title: 'Submit practice exam?',
    message: 'This submits the whole practice exam, including all its sections. You cannot change your answers afterwards.',
    success: 'Practice exam submitted.',
    questions: questionRows.length,
    marks: assessment?.totalMarks ?? (mcqTotalMarks + descriptiveTotalMarks),
    answered: [hasMcqSection && `MCQ: ${mcqAnswerSummary}`, hasDescriptiveSection && `Descriptive: ${descriptiveAnswerSummary || 'Answer on paper; completion is not tracked online'}`].filter(Boolean).join('; '),
  }

  const setMcqStatus = (question, index, status) => {
    const key = getMcqQuestionKey(question, index)
    setMcqQuestionStatuses((current) => ({
      ...current,
      [key]: status,
    }))
  }

  const selectMcqOption = (question, index, optionIndex) => {
    if (!mcqAllowsAnswerInput || isMcqLocked) return
    const key = getMcqQuestionKey(question, index)
    setAnswers((current) => ({ ...current, [key]: optionIndex }))
    setMcqQuestionStatuses((current) => ({ ...current, [key]: current[key] === 'try-later' ? 'try-later' : 'answered' }))
  }

  const markTryLater = () => {
    if (!currentQuestion || !mcqAllowsAnswerInput || isMcqLocked) return
    const key = getMcqQuestionKey(currentQuestion, activeQuestionIndex)
    setMcqStatus(currentQuestion, activeQuestionIndex, mcqQuestionStatuses[key] === 'try-later' ? Number.isInteger(answers[key]) ? 'answered' : 'viewed' : 'try-later')
  }

  const updateDescriptiveAnswer = (key, value) => {
    if (isDescriptiveLocked) return
    if (!descriptiveAllowsAnswerInput) return
    const nextAnswers = { ...descriptiveAnswers, [key]: value }
    setDescriptiveAnswers(nextAnswers)
    saveAttempt({ descriptiveAnswers: nextAnswers })
  }

  const startExam = async () => {
    if (!hasAgreed || isStarting) return
    setIsStarting(true)
    if (!document.fullscreenElement && document.fullscreenEnabled && document.documentElement.requestFullscreen) {
      try {
        await document.documentElement.requestFullscreen()
      } catch {
        setFullscreenEntryError('Fullscreen could not be started. You can continue your practice exam here and try the fullscreen button again.')
      }
    }
    const startedAt = Date.now()
    setExamStartedAt(startedAt)
    setTimerNow(startedAt)
    setHasStarted(true)
    writeStudentExamSession(assessment, startedAt)
    setIsStarting(false)
  }

  const openSubmitModal = () => {
    if (hasPendingImages || isAssessmentSubmitted) return
    setSubmitModal({ isFinal: true, phase: 'confirm' })
  }

  const closeSubmitModal = () => {
    if (submitModal?.phase === 'success') return
    setSubmitModal(null)
  }

  const confirmSubmit = () => {
    if (hasPendingImages || isAssessmentSubmitted || submitModal?.phase !== 'confirm') return
    if (!saveAttempt({ isMcqSubmitted: hasMcqSection, isDescriptiveSubmitted: hasDescriptiveSection, isAssessmentSubmitted: true })) return
    setIsMcqSubmitted(hasMcqSection)
    setIsDescriptiveSubmitted(hasDescriptiveSection)
    setIsAssessmentSubmitted(true)
    writeStudentSubmissionStatus(assessment, 'Manual Submit')
    setSubmitModal({ isFinal: true, phase: 'success' })
  }

  const persistCompletedAssessment = () => {
    if (!assessment) return
    const completedAssessment = {
      ...assessment,
      status: 'completed',
      studentId: getAssessmentStudentId(),
      completedAt: new Date().toISOString(),
    }

    try {
      window.sessionStorage.setItem(ONLINE_PRACTICE_EXAM_STORAGE_KEY, JSON.stringify(completedAssessment))
    } catch {
      // Session storage is best-effort here; navigation should still continue.
    }

    try {
      const parsed = JSON.parse(window.localStorage.getItem(ASSESSMENT_PUBLISHED_STORAGE_KEY) || '[]')
      if (!Array.isArray(parsed)) return

      const updatedAssessments = parsed.map((item) => {
        const sameId = item?.id && assessment?.id && item.id === assessment.id
        const sameAssessment = !assessment?.id
          && item?.assessmentName === assessment?.assessmentName
          && item?.startDate === assessment?.startDate
          && item?.startTime === assessment?.startTime

        return sameId || sameAssessment ? { ...item, studentCompletions: { ...item.studentCompletions, [getAssessmentStudentId()]: completedAssessment.completedAt } } : item
      })

      window.localStorage.setItem(ASSESSMENT_PUBLISHED_STORAGE_KEY, JSON.stringify(updatedAssessments))
    } catch {
      // Local storage is best-effort here; the session value still keeps this navigation correct.
    } finally {
      try {
        window.dispatchEvent(new CustomEvent(ASSESSMENT_PUBLISHED_CHANGED_EVENT))
      } catch {
        // Ignore event dispatch errors in constrained environments.
      }
    }
  }

  const requestExit = () => {
    if (isAssessmentSubmitted) {
      onExit?.(APP_PAGES.MY_ASSESSMENT)
      return
    }

    setIsExitModalOpen(true)
  }

  const finishTest = () => {
    setIsExitModalOpen(false)
  }

  const exitAnyway = () => {
    if (!saveAttempt()) return
    setIsExitModalOpen(false)
    onExit?.(APP_PAGES.MY_ASSESSMENT)
  }

  const openImagePreview = (images, index = 0) => {
    if (!Array.isArray(images) || !images.length) return
    setImagePreview({
      images,
      index: Math.min(Math.max(0, index), images.length - 1),
    })
  }

  const closeImagePreview = () => {
    setImagePreview(null)
  }

  const moveImagePreview = (direction) => {
    setImagePreview((current) => {
      if (!current) return current
      const nextIndex = Math.min(Math.max(0, current.index + direction), current.images.length - 1)
      return { ...current, index: nextIndex }
    })
  }

  const descriptiveOrder = descriptiveGroups.flatMap(group => group.questions)
  const descriptiveStatus = question => {
    const index = descriptiveQuestions.indexOf(question)
    const navigation = descriptiveNavigationStatuses[question.id ?? index]
    if (navigation === 'try-later') return navigation
    const progress = descriptiveAllowsAnswerInput ? descriptiveQuestionProgress(question, index, descriptiveAnswers) : ''
    return progress === 'Answered' ? 'answered' : progress === 'Partially answered' ? 'partially-answered' : navigation || 'not-viewed'
  }
  const selectedDescriptive = descriptiveOrder[Math.min(descriptiveIndex, descriptiveOrder.length - 1)]
  const activeNavigatorSection = activeSection === 'mcq' ? 'mcq' : 'descriptive-' + getPreviewSectionKey(selectedDescriptive)
  // A manual choice lasts until navigation reaches a different section.
  const [navigatorExpansion, setNavigatorExpansion] = useState({ active: activeNavigatorSection, open: activeNavigatorSection })
  if (navigatorExpansion.active !== activeNavigatorSection) {
    setNavigatorExpansion({ active: activeNavigatorSection, open: activeNavigatorSection })
  }
  const toggleNavigatorSection = (event, key) => {
    event.preventDefault()
    setNavigatorExpansion(current => ({ active: activeNavigatorSection, open: current.open === key ? null : key }))
  }
  const descriptiveNumber = question => (hasMcqSection ? mcqQuestions.length : 0) + descriptiveOrder.indexOf(question) + 1
  const paperCount = (hasMcqSection ? mcqQuestions.length : 0) + (hasDescriptiveSection ? descriptiveOrder.length : 0)
  const paperIndex = activeSection === 'mcq' ? activeQuestionIndex : (hasMcqSection ? mcqQuestions.length : 0) + descriptiveIndex
  const changeQuestionView = mode => {
    if (hasPendingImages) return
    setQuestionView(mode)
    const id = activeSection === 'mcq' ? 'practice-mcq-' + activeQuestionIndex : 'practice-description-' + descriptiveIndex
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'instant' }))
  }
  const navigatePaper = index => {
    if (hasPendingImages || index < 0 || index >= paperCount) return
    const mcqCount = hasMcqSection ? mcqQuestions.length : 0
    if (index < mcqCount) {
      setActiveSection('mcq')
      setActiveQuestionIndex(index)
      requestAnimationFrame(() => document.getElementById('practice-mcq-' + index)?.scrollIntoView({ block: 'start', behavior: 'instant' }))
    } else {
      setActiveSection('descriptive')
      selectDescriptiveQuestion(index - mcqCount)
    }
  }
  const selectDescriptiveQuestion = index => {
    const question = descriptiveOrder[index]
    if (!question) return
    setDescriptiveIndex(index)
    setActiveDescriptiveGroupKey(getPreviewSectionKey(question))
    requestAnimationFrame(() => document.getElementById('practice-description-' + index)?.scrollIntoView({block:'start', behavior:'instant'}))
  }

  useEffect(() => {
    const timerId = window.setInterval(() => {
      setTimerNow(Date.now())
    }, 1000)

    return () => window.clearInterval(timerId)
  }, [])

  useEffect(() => {
    const applyReset = () => {
      const reset = readStudentExamReset(assessment)
      const storedAttempt = readStoredAttempt(assessment) || {}
      if (!reset?.version || storedAttempt.appliedResetVersion === reset.version) return

      setHasStarted(false)
      setExamStartedAt(null)
      setActiveQuestionIndex(0)
      setSubmitModal(null)
      setIsExitModalOpen(false)
      setIsTimeLimitModalOpen(false)
      setIsMcqSubmitted(false)
      setIsDescriptiveSubmitted(false)
      setIsAssessmentSubmitted(false)

      if (reset.mode === 'clear') {
        setAppliedResetVersion(reset.version)
        setActiveSection('mcq')
        setActiveDescriptiveGroupKey('')
        setAnswers({})
        setMcqQuestionStatuses({})
        setDescriptiveAnswers({})
        setDescriptiveNavigationStatuses({})
        setDescriptiveIndex(0)
        writeStoredAttempt(assessment, { appliedResetVersion: reset.version })
        return
      }

      setDescriptiveNavigationStatuses(storedAttempt.descriptiveNavigationStatuses || {})
      setDescriptiveIndex(storedAttempt.descriptiveIndex || 0)
      setActiveSection(storedAttempt.activeSection || 'mcq')
      setActiveDescriptiveGroupKey(storedAttempt.activeDescriptiveGroupKey || '')
      setAnswers(storedAttempt.answers || {})
      setMcqQuestionStatuses(storedAttempt.mcqQuestionStatuses || {})
      setDescriptiveAnswers(normalizeDescriptiveResponses(descriptiveQuestions, storedAttempt.descriptiveAnswers || {}))
      setAppliedResetVersion(reset.version)
      writeStoredAttempt(assessment, {
        ...storedAttempt,
        hasStarted: false,
        examStartedAt: null,
        isMcqSubmitted: false,
        isDescriptiveSubmitted: false,
        isAssessmentSubmitted: false,
        appliedResetVersion: reset.version,
      })
    }

    const handleResetEvent = (event) => {
      if (!event.detail || event.detail.assessmentId === getAssessmentId(assessment)) applyReset()
    }
    const handleStorage = (event) => {
      if (event.key === STUDENT_EXAM_RESET_KEY) applyReset()
    }

    applyReset()
    window.addEventListener(STUDENT_EXAM_RESET_EVENT, handleResetEvent)
    window.addEventListener('storage', handleStorage)
    return () => {
      window.removeEventListener(STUDENT_EXAM_RESET_EVENT, handleResetEvent)
      window.removeEventListener('storage', handleStorage)
    }
  }, [assessment])

  useEffect(() => {
    const syncStudentExtension = () => {
      setTimeExtension(readStudentTimeExtension(assessment))
    }

    const handleStorage = (event) => {
      if (event.key === STUDENT_EXAM_TIME_EXTENSIONS_KEY) syncStudentExtension()
    }

    const handleExtensionEvent = (event) => {
      if (!event.detail || event.detail.assessmentId === getAssessmentId(assessment)) {
        syncStudentExtension()
      }
    }

    syncStudentExtension()
    window.addEventListener('storage', handleStorage)
    window.addEventListener(STUDENT_EXAM_TIME_EXTENSION_EVENT, handleExtensionEvent)

    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener(STUDENT_EXAM_TIME_EXTENSION_EVENT, handleExtensionEvent)
    }
  }, [assessment])

  useEffect(() => {
    if (!hasStarted || activeSection !== 'mcq' || !currentQuestion) return

    const key = getMcqQuestionKey(currentQuestion, activeQuestionIndex)
    setMcqQuestionStatuses((current) => (
      current[key] ? current : { ...current, [key]: 'viewed' }
    ))
  }, [activeQuestionIndex, activeSection, currentQuestion, hasStarted])

  useEffect(() => {
    if (hasMcqSection && !hasDescriptiveSection && activeSection !== 'mcq') {
      setActiveSection('mcq')
      setActiveQuestionIndex(0)
      return
    }

    if (!hasMcqSection && hasDescriptiveSection && activeSection !== 'descriptive') {
      setActiveSection('descriptive')
      setActiveQuestionIndex(0)
      if (descriptiveGroups.length) setActiveDescriptiveGroupKey(descriptiveGroups[0].key)
    }
  }, [activeSection, descriptiveGroups, hasDescriptiveSection, hasMcqSection])

  // Measure the sticky map after wrapping, rotation and accordion changes.
  useEffect(() => {
    if (!hasStarted) return undefined
    const root = document.getElementById('exam-workspace')
    const navigator = root?.querySelector('.practice-visible-navigator')
    if (!navigator) return undefined
    const measure = () => root.style.setProperty('--practice-nav-space', `${getComputedStyle(navigator).position === 'sticky' ? navigator.getBoundingClientRect().height : 0}px`)
    const observer = new ResizeObserver(measure)
    observer.observe(navigator)
    measure()
    return () => { observer.disconnect(); root.style.removeProperty('--practice-nav-space') }
  }, [hasStarted])

  // Keep the question map and footer aligned with the visible part of the continuous paper.
  useEffect(() => {
    if (!hasStarted) return undefined
    const elements = [...document.querySelectorAll('[data-practice-kind]')]
    const observer = new IntersectionObserver(entries => {
      entries.filter(entry => entry.isIntersecting).forEach(({ target }) => {
        const index = Number(target.dataset.practiceIndex)
        if (target.dataset.practiceKind === 'mcq') {
          const key = getMcqQuestionKey(mcqQuestions[index], index)
          setMcqQuestionStatuses(current => current[key] ? current : { ...current, [key]: 'viewed' })
        } else {
          const key = target.dataset.navigationKey
          setDescriptiveNavigationStatuses(current => current[key] ? current : { ...current, [key]: 'viewed' })
        }
      })
    })
    elements.forEach(element => observer.observe(element))
    let frame = 0
    const update = () => {
      frame = 0
      if (questionView === 'single' || document.querySelector('dialog[open]') || (mobileMapOpen && window.matchMedia('(max-width: 767px)').matches)) return
      const navigatorBottom = window.matchMedia('(max-width: 1023px)').matches
        ? document.querySelector('.practice-visible-navigator')?.getBoundingClientRect().bottom ?? 0 : 0
      const viewportTop = Math.max(0, navigatorBottom, document.querySelector('.online-practice-header')?.getBoundingClientRect().bottom ?? 0)
      const viewportBottom = Math.min(window.innerHeight, document.querySelector('.exam-workspace-footer')?.getBoundingClientRect().top ?? window.innerHeight)
      // Follow the reading position, but select the final question at the page end:
      // short final sections cannot always scroll up to the fixed header.
      const visible = elements.filter(element => element.getClientRects().length).map(element => {
        const rect = element.getBoundingClientRect()
        return { element, rect, visibleHeight: Math.max(0, Math.min(rect.bottom, viewportBottom) - Math.max(rect.top, viewportTop)) }
      }).filter(item => item.visibleHeight > 0)
      const last = visible.at(-1)
      const scroller = document.scrollingElement
      const paperEndVisible = last?.element === elements.at(-1)
        && last.rect.bottom <= viewportBottom + 1
        && scroller.scrollTop > 0
        && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2
      const readingLine = viewportTop + Math.min(24, (viewportBottom - viewportTop) / 10)
      const candidate = (paperEndVisible ? last : visible.find(item => item.rect.bottom > readingLine))?.element
      if (!candidate) return
      const index = Number(candidate.dataset.practiceIndex)
      setActiveSection(candidate.dataset.practiceKind)
      if (candidate.dataset.practiceKind === 'mcq') setActiveQuestionIndex(index)
      else setDescriptiveIndex(index)
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update) }
    document.addEventListener('scroll', onScroll, { capture: true, passive: true })
    window.addEventListener('resize', onScroll)
    onScroll()
    return () => {
      observer.disconnect()
      document.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [hasStarted, mcqQuestions, descriptiveGroups, questionView, mobileMapOpen])

  useEffect(() => {
    if (submitModal?.phase !== 'success') return undefined

    const timeoutId = window.setTimeout(() => {
      setSubmitModal(null)

      persistCompletedAssessment()
      onExit?.(APP_PAGES.MY_ASSESSMENT)
    }, 2000)

    return () => window.clearTimeout(timeoutId)
  }, [onExit, submitModal])

  useEffect(() => {
    if (!shouldShowRemainingTime || remainingDurationSeconds > 0 || isAssessmentSubmitted) return

    if (!saveAttempt({ isAssessmentSubmitted: true, isMcqSubmitted: hasMcqSection, isDescriptiveSubmitted: hasDescriptiveSection })) return
    setIsMcqSubmitted(hasMcqSection)
    setIsDescriptiveSubmitted(hasDescriptiveSection)
    setIsAssessmentSubmitted(true)
    setSubmitModal(null)
    setIsExitModalOpen(false)
    writeStudentSubmissionStatus(assessment, 'Auto Submit')
    persistCompletedAssessment()
    setIsTimeLimitModalOpen(true)
  }, [hasDescriptiveSection, hasMcqSection, isAssessmentSubmitted, remainingDurationSeconds, shouldShowRemainingTime, timerNow])

  useEffect(() => {
    if (!isTimeLimitModalOpen) return undefined

    const timeoutId = window.setTimeout(() => {
      onExit?.(APP_PAGES.MY_ASSESSMENT)
    }, 2000)

    return () => window.clearTimeout(timeoutId)
  }, [isTimeLimitModalOpen, onExit])

  useEffect(() => {
    if (!imagePreview) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        closeImagePreview()
        return
      }
      if (event.key === 'ArrowLeft') moveImagePreview(-1)
      if (event.key === 'ArrowRight') moveImagePreview(1)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [imagePreview])

  if (!assessment) {
    return (
      <main className="online-practice-exam-page practice-exam-theme logbook-scope">
        <section className="online-practice-empty">
          <h1>Assessment not found</h1>
          <p>Please return to My Assessment and start the assessment again.</p>
          <button type="button" onClick={() => onExit?.(APP_PAGES.MY_ASSESSMENT)}>
            <ArrowLeft size={16} strokeWidth={2.2} />
            Back to My Assessment
          </button>
        </section>
      </main>
    )
  }

  if (!isOnlinePracticeAssessment(assessment)) {
    return (
      <main className="online-practice-exam-page practice-exam-theme logbook-scope">
        <section className="online-practice-empty">
          <h1>Practice exam only</h1>
          <p>This page is available only for Online Practice Exam assessments.</p>
          <button type="button" onClick={() => onExit?.(APP_PAGES.MY_ASSESSMENT)}>
            <ArrowLeft size={16} strokeWidth={2.2} />
            Back to My Assessment
          </button>
        </section>
      </main>
    )
  }

  return (
    <main id={hasStarted ? 'exam-workspace' : undefined} className={`online-practice-exam-page practice-exam-theme logbook-scope is-practice-exam ${hasStarted ? 'has-fixed-header' : 'is-before-start'}`}>
      {hasStarted && <ExamWorkspaceHeader assessment={assessment} setup={setup} logo={headerLogo}
        chips={headerChips} theme={theme} onToggleTheme={onToggleTheme}
        extraActions={<PracticeFullscreenButton theme={theme} initialError={fullscreenEntryError} />}
        onExit={requestExit}  />}

      {!hasStarted ? (
        <section className="online-practice-start-card">
          <div className="online-practice-start-identity">
            {headerLogo ? (
              <img src={headerLogo} alt={setup.logoName || 'Assessment logo'} className="online-practice-logo-image" />
            ) : (
              <span className="online-practice-logo-mark" aria-hidden="true">
                <ListChecks size={20} strokeWidth={2.3} />
              </span>
            )}
            <div>
              <h1>{assessment.assessmentName || 'Practice Assessment'}</h1>
              <p>{setup.collegeName || assessment.collegeName || 'College not selected'}</p>
              <small>
                {[assessment.examCategory, setup.academicYear, assessment.assignTo, assessment.supervisionType || 'Practice Exam']
                  .filter(Boolean)
                  .join(' / ')}
              </small>
            </div>
            <div className="online-practice-header-actions">
              <button type="button" className="online-practice-theme-btn" onClick={onToggleTheme} aria-label="Toggle theme">
                <ThemeIcon size={16} strokeWidth={2.2} />
              </button>
              <button type="button" className="online-practice-exit-btn" onClick={requestExit}>
                Exit
              </button>
            </div>
          </div>
          <div className="online-practice-start-head">
            <span>
              <FileText size={18} strokeWidth={2.2} />
              Assessment Details
            </span>
            <strong>{assessment.examMode || 'Online'}</strong>
          </div>

          <div className="online-practice-detail-grid">
            {detailItems.map((item) => {
              const Icon = item.icon

              return (
                <span key={item.label}>
                  <i aria-hidden="true">
                    <Icon size={15} strokeWidth={2.3} />
                  </i>
                  <strong>{item.value}</strong>
                  <em>{item.label}</em>
                </span>
              )
            })}
          </div>

          <div className="online-practice-instructions">
            <h2>Instructions</h2>
            <ul>
              <li>This is an online practice assessment.</li>
              <li>MCQ questions can be answered by selecting one option.</li>
              <li>{descriptiveAllowsAnswerInput ? "Type your descriptive answers in the fields provided. Answers are saved as you type and locked after submission." : "Write descriptive answers on paper. They are not entered or saved here."}</li>
              <li>All questions appear on one page. Use the question navigator or scroll to an answer. Submit once when you have finished the whole exam.</li>
            </ul>
          </div>

          {canShowStudentInstructions ? (
            <div className="online-practice-student-instructions">
              <h2>Student Instructions &amp; Assessment Description</h2>
              <ul>
                {studentInstructionLines.map((line, index) => (
                  <li key={`${line}-${index}`}>{line}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="online-practice-start-footer">
            <label className="online-practice-agree">
              <input type="checkbox" checked={hasAgreed} onChange={(event) => setHasAgreed(event.target.checked)} />
              <span>I acknowledge and agree to comply with all stated assessment guidelines.</span>
            </label>

            <button type="button" className="online-practice-start-btn" disabled={!hasAgreed || isStarting} aria-busy={isStarting} onClick={startExam}>
              {isStarting ? 'Starting exam...' : 'Start Exam'}
            </button>
          </div>
        </section>
      ) : (
        <section className="online-practice-workspace">
          <ExamSaveError error={attemptSaveError} onRetry={() => { saveAttempt(); setTimerNow(Date.now()) }} />
          <div className="online-practice-exam-layout">
            <div className="online-practice-exam-main start-practice-answer-main practice-continuous-paper">
              {hasMcqSection && <section className="practice-mcq-section-card" hidden={questionView === 'single' && activeSection !== 'mcq'} aria-label="MCQ questions">
                <div className="online-practice-question-head is-section-title type-mcq">
                  <h2><ListChecks size={17} aria-hidden="true" />{mcqSectionTitle}</h2>
                  <strong>{mcqTotalMarks} Marks</strong>
                </div>
                {mcqQuestions.map((question, index) => <article key={question.id ?? index} hidden={questionView === 'single' && (activeSection !== 'mcq' || activeQuestionIndex !== index)} id={`practice-mcq-${index}`} data-practice-kind="mcq" data-practice-index={index} className="online-practice-question-card practice-paper-mcq" tabIndex={-1}>
                  <div className="online-practice-current-question">
                    <strong className="online-practice-current-question-number">{index + 1}.</strong>
                    <h2>{getQuestionText(question)}</h2>
                    <span className="exam-workspace-question-mark">{getQuestionMarksTotal(question)} {getQuestionMarksTotal(question) === 1 ? 'mark' : 'marks'}</span>
                  </div>
                  {renderQuestionImages(question.images, 'is-mcq', openImagePreview)}
                  <div className="online-practice-options start-practice-answer-options">
                    {(question.options ?? []).map((option, optionIndex) => <button type="button" key={optionIndex} aria-pressed={answers[getMcqQuestionKey(question, index)] === optionIndex}
                      className={`online-practice-option ${answers[getMcqQuestionKey(question, index)] === optionIndex ? 'is-selected' : ''}`}
                      disabled={!mcqAllowsAnswerInput || isMcqLocked || (shouldShowRemainingTime && remainingDurationSeconds <= 0)}
                      onClick={() => selectMcqOption(question, index, optionIndex)}>
                      <strong>{String.fromCharCode(65 + optionIndex)}.</strong><span>{getOptionText(option)}</span>
                    </button>)}
                  </div>
                </article>)}
              </section>}
              {hasDescriptiveSection && <article hidden={questionView === 'single' && activeSection !== 'descriptive'} className="online-practice-question-card is-descriptive-section">
                {!descriptiveAllowsAnswerInput && <aside className="practice-paper-note" role="note" aria-label="Paper answer instructions"><Info size={16} aria-hidden="true" /><p>Write your descriptive answers on paper. They are not entered or saved here.</p></aside>}
                    <div className="online-practice-descriptive-readonly" aria-label={descriptiveAllowsAnswerInput ? "Descriptive questions and answers" : "Read-only descriptive questions"}>
                      {descriptiveGroups.map((group) => (
                        <section

                          hidden={questionView === 'single' && !group.questions.includes(selectedDescriptive)} className={`online-practice-descriptive-section ${group.toneClass}`}
                          id={getDescriptiveSectionDomId(group.key)}
                          key={group.title}
                        >
                          <div className="online-practice-descriptive-section-head start-practice-answer-group-head">
                            <h2><FileText size={17} aria-hidden="true" /><span>{group.roman}</span>{group.title}</h2>
                            <strong><span className="exam-mark-value">{String(group.totalMarks).padStart(2, '0')}</span> Marks</strong>
                          </div>
                          <div className="online-practice-descriptive-list">
                            {group.questions.map((question, questionIndex) => {
                              const subQuestions = getDescriptiveSubQuestions(question)
                              const displayNumber = descriptiveNumber(question)

                              return (
                                <div hidden={questionView === 'single' && question !== selectedDescriptive} data-practice-kind="descriptive" data-practice-index={descriptiveOrder.indexOf(question)} data-navigation-key={question.id ?? descriptiveQuestions.indexOf(question)}  id={'practice-description-' + descriptiveOrder.indexOf(question)} className="online-practice-descriptive-paper-question start-practice-answer-question" key={question.id ?? questionIndex}>
                                  <p className="online-practice-descriptive-main">
                                    <strong>{displayNumber}.</strong>
                                    <span>{getQuestionText(question)}</span>
                                  </p>
                                  {renderQuestionImages(question.images, '', openImagePreview)}
                                  {subQuestions.length ? (
                                    subQuestions.map((section, index) => (
                                      <div className="online-practice-descriptive-subgroup" key={section.id ?? index}>
                                        <p className="online-practice-descriptive-sub">
                                          <strong>{toLowerRoman(index + 1)}.</strong>
                                          <span>{getQuestionText(section)}</span>
                                          {!(section.children ?? []).length && hasVisibleMarks(section.marks) ? (
                                            <b><span className="exam-mark-value">{section.marks}</span> Marks</b>
                                          ) : null}
                                        </p>
                                        {descriptiveAllowsAnswerInput && !(section.children ?? []).length ? (
                                          <div className="online-practice-descriptive-answer">
                                            <span>Your answer</span>
                                              <DescriptiveAnswerEditor
                                                onBusyChange={handleImageBusy}
                                                data-descriptive-answer="true"
                                                disabled={isDescriptiveLocked || (shouldShowRemainingTime && remainingDurationSeconds <= 0)}
                                                aria-label={`Your answer for question ${displayNumber}, section ${index + 1}`}
                                                value={descriptiveAnswers[descriptiveResponseKey(question, descriptiveQuestions.indexOf(question), index)] ?? ''}
                                                onChange={(value) => updateDescriptiveAnswer(descriptiveResponseKey(question, descriptiveQuestions.indexOf(question), index), value)}
                                                placeholder="Type your answer..."
                                            />
                                          </div>
                                        ) : null}
                                        {Array.isArray(section.children) && section.children.length ? (
                                          section.children.map((child, childIndex) => (
                                            <div className="online-practice-descriptive-child" key={child.id ?? childIndex}>
                                              <p className="online-practice-descriptive-sub is-nested">
                                                <strong>{String.fromCharCode(97 + childIndex)}.</strong>
                                                <span>{getQuestionText(child)}</span>
                                                {hasVisibleMarks(child.marks) ? <b><span className="exam-mark-value">{child.marks}</span> Marks</b> : null}
                                              </p>
                                              {descriptiveAllowsAnswerInput ? (
                                                <div className="online-practice-descriptive-answer is-nested">
                                                  <span>Your answer</span>
                                                  <DescriptiveAnswerEditor
                                                onBusyChange={handleImageBusy}
                                                data-descriptive-answer="true"
                                                    disabled={isDescriptiveLocked || (shouldShowRemainingTime && remainingDurationSeconds <= 0)}
                                                    aria-label={`Your answer for question ${displayNumber}, section ${index + 1}, part ${childIndex + 1}`}
                                                value={descriptiveAnswers[descriptiveResponseKey(question, descriptiveQuestions.indexOf(question), index, childIndex)] ?? ''}
                                                    onChange={(value) => updateDescriptiveAnswer(descriptiveResponseKey(question, descriptiveQuestions.indexOf(question), index, childIndex), value)}
                                                    placeholder="Type your answer..."
                                                  />
                                                </div>
                                              ) : null}
                                            </div>
                                          ))
                                        ) : null}
                                      </div>
                                    ))
                                  ) : descriptiveAllowsAnswerInput ? (
                                    <div className="online-practice-descriptive-answer">
                                      <span>Your answer</span>
                                      <DescriptiveAnswerEditor
                                                onBusyChange={handleImageBusy}
                                                data-descriptive-answer="true"
                                        disabled={isDescriptiveLocked || (shouldShowRemainingTime && remainingDurationSeconds <= 0)}
                                        aria-label={`Your answer for question ${displayNumber}`}
                                                value={descriptiveAnswers[descriptiveResponseKey(question, descriptiveQuestions.indexOf(question))] ?? ''}
                                        onChange={(value) => updateDescriptiveAnswer(descriptiveResponseKey(question, descriptiveQuestions.indexOf(question)), value)}
                                        placeholder="Type your answer..."
                                      />
                                    </div>
                                  ) : null}
                                </div>
                              )
                            })}
                          </div>
                        </section>
                      ))}
                    </div>
              </article>}
            </div>

            <aside className="online-practice-side-nav exam-workspace-navigator practice-visible-navigator" data-map-open={mobileMapOpen} aria-label="Question navigation" onClick={event => {
              if (event.target.closest('.online-practice-number-nav button')) setMobileMapOpen(false)
            }}>
              <ExamWorkspaceSummary totalQuestions={questionRows.length} totalMarks={assessment.totalMarks ?? mcqTotalMarks + descriptiveTotalMarks}
                section="Whole practice exam" questions={questionRows.length} marks={mcqTotalMarks + descriptiveTotalMarks}>
                <div className="practice-question-view" role="group" aria-label="Question view">
                  <button type="button" aria-pressed={questionView === 'single'} disabled={hasPendingImages} onClick={() => changeQuestionView('single')}>Single question</button>
                  <button type="button" aria-pressed={questionView === 'all'} disabled={hasPendingImages} onClick={() => changeQuestionView('all')}>All questions</button>
                </div>
              </ExamWorkspaceSummary>
              <button type="button" className="practice-mobile-map-toggle" aria-expanded={mobileMapOpen} aria-controls="practice-question-map" onClick={() => setMobileMapOpen(open => !open)}>
                <span>{activeSection === 'mcq' ? 'MCQ' : 'Descriptive'} · Question {paperIndex + 1} of {paperCount}</span>
                <span>{mobileMapOpen ? 'Close' : 'Questions'}</span><ChevronRight size={14} aria-hidden="true" />
              </button>
              <div id="practice-question-map" className="practice-question-map">
              {hasMcqSection && <div className="online-practice-mcq-nav-panel">
                <div className="practice-nav-section-heading practice-nav-mcq-heading"><span>MCQ</span></div>
                <details className="practice-descriptive-nav-group" data-active={activeNavigatorSection === 'mcq'} open={navigatorExpansion.open === 'mcq'}>
                  <summary aria-current={activeNavigatorSection === 'mcq' ? 'true' : undefined} onClick={event => toggleNavigatorSection(event, 'mcq')}><ChevronRight size={14} aria-hidden="true" /><span>MCQ</span><small>{mcqAllowsAnswerInput ? `${attendedMcqCount}/${mcqQuestions.length} answered` : 'Read only'}</small></summary>
                <div className="online-practice-number-nav" aria-label="MCQ question numbers">
                  {mcqQuestions.map((question, index) => <button type="button" key={question.id ?? index} disabled={hasPendingImages}
                    aria-current={activeSection === 'mcq' && activeQuestionIndex === index ? 'step' : undefined}
                    className={`is-${mcqQuestionStatuses[getMcqQuestionKey(question, index)] || 'not-viewed'}`}
                    aria-label={`Question ${index + 1}`} onClick={() => navigatePaper(index)}>{index + 1}</button>)}
                </div>
                {mcqAllowsAnswerInput && <ExamQuestionStatusLegend answeredCount={attendedMcqCount} statuses={mcqQuestions.map((question, index) => mcqQuestionStatuses[getMcqQuestionKey(question, index)] || 'not-viewed')} />}
                </details>
              </div>}
              {hasDescriptiveSection && <div className="online-practice-mcq-nav-panel">
                <div className="practice-nav-section-heading"><span>Descriptive</span><strong>{descriptiveAllowsAnswerInput ? `${descriptiveAnswerCounts.answered} / ${descriptiveQuestions.length} answered` : 'On paper'}</strong></div>
                <div className="practice-descriptive-nav-groups" aria-label="Descriptive question numbers">
                  {descriptiveGroups.map(group => <details className="practice-descriptive-nav-group" key={group.key} data-active={activeNavigatorSection === 'descriptive-' + group.key} open={navigatorExpansion.open === 'descriptive-' + group.key}>
                    <summary aria-current={activeNavigatorSection === 'descriptive-' + group.key ? 'true' : undefined} onClick={event => toggleNavigatorSection(event, 'descriptive-' + group.key)}><ChevronRight size={14} aria-hidden="true" /><span>{group.title}</span><small>{group.questions.length}</small></summary>
                    <div className="online-practice-number-nav">
                      {group.questions.map(question => {
                        const index = descriptiveOrder.indexOf(question)
                        return <button type="button" key={question.id ?? index} disabled={hasPendingImages}
                          aria-current={activeSection === 'descriptive' && descriptiveIndex === index ? 'step' : undefined}
                          className={`is-${descriptiveStatus(question)}`} aria-label={`Question ${descriptiveNumber(question)}, ${descriptiveStatus(question).replaceAll('-', ' ')}`}
                          onClick={() => navigatePaper((hasMcqSection ? mcqQuestions.length : 0) + index)}>{descriptiveNumber(question)}</button>
                      })}
                    </div>
                  </details>)}
                </div>
              </div>}
              </div>
            </aside>
          </div>
          <ExamWorkspaceFooter
            sectionId="practice"
            questionNumber={activeSection === 'mcq' ? currentQuestionDisplayNumber : selectedDescriptive ? descriptiveNumber(selectedDescriptive) : 0}
            navigationVisible={activeSection === 'mcq' ? mcqAllowsAnswerInput && Boolean(currentQuestion) : descriptiveOrder.length > 0}
            index={paperIndex}
            total={paperCount}
            flagged={activeSection === 'mcq' ? mcqQuestionStatuses[getMcqQuestionKey(currentQuestion, activeQuestionIndex)] === 'try-later' : descriptiveNavigationStatuses[selectedDescriptive?.id ?? descriptiveQuestions.indexOf(selectedDescriptive)] === 'try-later'}
            flagDisabled={hasPendingImages || (activeSection === 'mcq' ? isMcqLocked : isDescriptiveLocked)}
            previousDisabled={hasPendingImages || paperIndex <= 0}
            nextDisabled={hasPendingImages || paperIndex >= paperCount - 1}
            onFlag={() => {
              if (hasPendingImages) return
              if (activeSection === 'mcq') { markTryLater(); return }
              if (isDescriptiveLocked || !selectedDescriptive) return
              const key = selectedDescriptive.id ?? descriptiveQuestions.indexOf(selectedDescriptive)
              setDescriptiveNavigationStatuses(current => ({ ...current, [key]: current[key] === 'try-later' ? 'viewed' : 'try-later' }))
            }}
            onPrevious={() => navigatePaper(paperIndex - 1)}
            onNext={() => navigatePaper(paperIndex + 1)}
          ><button type="button" className="online-practice-submit-mcq-btn" data-review-label="Submit practice exam" onClick={openSubmitModal} disabled={hasPendingImages || isAssessmentSubmitted || !paperCount}>Submit practice exam</button></ExamWorkspaceFooter>
        </section>
      )}

      {submitModal && <SaveChangesDialog theme={theme} className="practice-submit-dialog"
        title={submitModal.phase === 'success' ? submitModalCopy.success : 'Review practice exam'}
        description={submitModal.phase === 'success' ? 'Returning to My assessments.' : submitModalCopy.message}
        onCancel={closeSubmitModal} showCancel={submitModal.phase !== 'success'} cancelLabel="Continue exam"
        onSave={submitModal.phase === 'confirm' ? confirmSubmit : undefined} saveLabel="Submit practice exam" saveDisabled={hasPendingImages}
        error={attemptSaveError}>
        {submitModal.phase === 'confirm' && <>
          <p>{shouldShowRemainingTime ? `Time remaining: ${durationDisplay}` : 'Untimed practice exam'}</p>
          <div className="practice-submit-summary">
            {hasMcqSection && <p><strong>MCQ</strong><span>{mcqAnswerSummary}</span></p>}
            {hasDescriptiveSection && <p><strong>Descriptive</strong><span>{descriptiveAnswerSummary || 'Answers are written on paper. Submitting closes access to the questions.'}</span></p>}
          </div>
          <p>You may submit with unanswered questions, or continue the exam to complete them.</p>
        </>}
      </SaveChangesDialog>}

      {isExitModalOpen ? (
        <div
          className="online-practice-submit-overlay"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) finishTest()
          }}
        >
          <section className="online-practice-submit-modal online-practice-exit-modal" role="dialog" aria-modal="true" aria-labelledby="online-practice-exit-title">
            <span className="online-practice-exit-warning-icon" aria-hidden="true">
              <AlertTriangle size={32} strokeWidth={2.4} />
            </span>
            <h2 id="online-practice-exit-title">Hold on, you're not quite done!</h2>
            {attemptSaveError && <p role="alert">{attemptSaveError}</p>}
            <p>You still have unanswered questions left on this practice exam. Are you sure you want to quit right now?</p>
            <div className="online-practice-submit-actions online-practice-exit-actions">
              <button type="button" onClick={finishTest}>
                Finish the Test
              </button>
              <button type="button" className="is-danger" onClick={exitAnyway} disabled={hasPendingImages}>
                Exit Anyway
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {isTimeLimitModalOpen ? (
        <div className="online-practice-submit-overlay" role="presentation">
          <section className="online-practice-submit-modal online-practice-time-limit-modal is-success" role="dialog" aria-modal="true" aria-labelledby="online-practice-time-limit-title">
            <span className="online-practice-time-limit-icon" aria-hidden="true">
              <Timer size={34} strokeWidth={2.4} />
            </span>
            <h2 id="online-practice-time-limit-title">Time Limit Reached</h2>
            <p>Thank you for completing the assessment. The allocated time has ended. Your test is now being automatically submitted, and this window will close shortly.</p>
          </section>
        </div>
      ) : null}

      {imagePreview ? (
        <div className="online-practice-image-preview-overlay" role="presentation" onClick={closeImagePreview}>
          <section className="online-practice-image-preview-modal" role="dialog" aria-modal="true" aria-labelledby="online-practice-image-preview-title" onClick={(event) => event.stopPropagation()}>
            <header>
              <span className="online-practice-image-preview-badge">{String.fromCharCode(65 + imagePreview.index)}</span>
              <h2 id="online-practice-image-preview-title">Question Image</h2>
              <strong>{imagePreview.index + 1} / {imagePreview.images.length}</strong>
              <button type="button" onClick={closeImagePreview} aria-label="Close image preview">
                <X size={18} strokeWidth={2.4} />
              </button>
            </header>
            <div className="online-practice-image-preview-stage">
              <img
                src={imagePreview.images[imagePreview.index]?.url}
                alt={imagePreview.images[imagePreview.index]?.name || `Question image ${imagePreview.index + 1}`}
              />
            </div>
            <footer>
              <button type="button" onClick={() => moveImagePreview(-1)} disabled={imagePreview.index <= 0}>
                <ChevronLeft size={16} strokeWidth={2.3} />
                Previous
              </button>
              <button type="button" onClick={() => moveImagePreview(1)} disabled={imagePreview.index >= imagePreview.images.length - 1}>
                Next
                <ChevronRight size={16} strokeWidth={2.3} />
              </button>
            </footer>
          </section>
        </div>
      ) : null}
    </main>
  )
}

export default OnlinePracticeExamPage
