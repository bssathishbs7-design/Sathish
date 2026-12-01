import ReportDownloadMenu from '../components/ReportDownloadMenu'
import { studentQuestionStatus } from '../services/studentResultReport'
import { answerHtml } from '../services/richAnswers'
import { evaluationLocked, validateEvaluationThresholds, saveEvaluationTransaction } from '../services/evaluationSafeguards'
import { getSectionScoreSummary, getEvaluatedScores, getAnalyticsLevel } from '../services/assessmentSectionAnalytics'
import { isDescriptiveQuestionType, getQuestionMarksTotal, getDescriptiveSectionMarks, getDescriptiveScoringItems, getQuestionKey } from '../services/assessmentScoringItems'
import { liveEvaluationProgress } from '../services/liveEvaluationProgress'
import { getPublishedAssessmentScheduleStatus, hasSubmittedResponses } from '../services/assessmentTrackerLifecycle'
import { MOCK_EVALUATION_STUDENTS, assessmentRoster } from '../services/assessmentRoster'
import { appendAssessmentHistory } from '../services/assessmentHistory'
import DescriptiveEvaluationReport from '../components/DescriptiveEvaluationReport'
import { getStudentReleasedResult, RESULT_RELEASE_EVENT } from '../services/assessmentResultRelease'
import { getAssessmentAutomation } from '../services/assessmentAutomation'
import { ASSESSMENT_RESULT_TYPE, publishAssessmentResults, resultSnapshotVersion } from '../services/assessmentResultWorkflow'
import AssessmentPublicationDialog from '../components/AssessmentPublicationDialog'
import SaveChangesDialog from '../components/SaveChangesDialog'
import EvaluationActionBar from '../components/EvaluationActionBar'
import EvaluationRowActions from '../components/EvaluationRowActions'
import EvaluationStatus from '../components/EvaluationStatus'
import { normalizeEvaluationAttendance, resolveEvaluationAttendance } from '../services/evaluationAttendance'
import { nextPendingEvaluationStudent } from '../services/evaluationNavigation'
import { hasAnswerContent } from '../services/richAnswers'
import EvaluationSummary from '../components/EvaluationSummary'
import { evaluationProgress, submittedOption, submittedDescriptiveCounts } from '../services/evaluationProgress'
import { descriptiveEvaluationComplete, descriptiveResponseKey, descriptiveResponseItems, normalizeDescriptiveResponses, descriptiveInputEnabled, descriptiveSections, readAssessmentAttempt } from '../services/descriptiveResponses'
import SubmittedDescriptiveAnswer from '../components/SubmittedDescriptiveAnswer'
import { AlertCircle, ArrowLeft, Award, ChartColumnBig, Check, ChevronDown, ChevronRight, ChevronUp, ClipboardCheck, ClipboardList, Clock3, Download, FileText, Filter, Goal, GraduationCap, Image as ImageIcon, Info, LogOut, Moon, Pencil, Percent, Plus, RotateCcw, Search, Settings, SlidersHorizontal, Sun, Trash2, TrendingUp, UserX, Users, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { APP_PAGES } from '../config/appPages'
import AssessmentOverallAnalyticsDashboard, { AssessmentAnalyticsGraphGrid } from '../components/AssessmentOverallAnalyticsDashboard'
import '../styles/assessment-pages.css'
import './AssessmentEvaluationThinking.css'
import './AssessmentSingleStudentResult.css'
import './AssessmentQuestionReview.css'
import './StudentEvaluationTheme.css'
import './AssessmentMcqAnswerReview.css'
import './EvaluationTableTheme.css'
import './EvaluationThresholdTheme.css'

const ASSESSMENT_EVALUATION_SELECTED_KEY = 'vx-assessment-evaluation-selected'
const ASSESSMENT_PUBLISHED_STORAGE_KEY = 'vx-assessment-published'
const ASSESSMENT_PUBLISHED_CHANGED_EVENT = 'vx-assessment-published-changed'
const ASSESSMENT_OVERALL_ANALYTICS_SOURCE_KEY = 'vx-assessment-overall-analytics-source'
const ASSESSMENT_EVALUATION_STUDENT_KEY = 'vx-assessment-evaluation-student'
const ASSESSMENT_STUDENT_RESULT_SOURCE_KEY = 'vx-assessment-student-result-source'
const CREATE_ASSESSMENT_QUESTIONS_KEY = 'vx-create-assessment-questions'
const CREATE_ASSESSMENT_SECTION_TITLES_KEY = 'vx-create-assessment-section-titles'
const CREATE_ASSESSMENT_SECTION_ORDER_KEY = 'vx-create-assessment-section-order'
const CREATE_ASSESSMENT_CUSTOM_SECTIONS_KEY = 'vx-create-assessment-custom-sections'
const ASSESSMENT_CREATE_INITIAL_TAB_KEY = 'vx-assessment-create-initial-tab'
const STUDENT_EXAM_SESSION_KEY = 'vx-student-exam-session'
const STUDENT_EXAM_SESSION_EVENT = 'vx-student-exam-session-changed'
const STUDENT_EXAM_SUBMISSION_STATUS_KEY = 'vx-student-exam-submission-status'
const STUDENT_EXAM_SUBMISSION_STATUS_EVENT = 'vx-student-exam-submission-status-changed'
const ASSESSMENT_EVALUATION_ATTENDANCE_KEY = 'vx-assessment-evaluation-attendance'
const ASSESSMENT_STUDENT_QUESTION_EVALUATION_KEY = 'vx-assessment-student-question-evaluation'
const ASSESSMENT_STUDENT_EVALUATION_STATUS_KEY = 'vx-assessment-student-evaluation-status'
const MOCK_EVALUATION_QUESTIONS = [
  {
    id: 'mock-eval-mcq-1',
    type: 'MCQ',
    questionText: 'Which artery is most commonly involved in inferior wall myocardial infarction?',
    marks: 1,
    options: [
      { id: 'a', label: 'Left anterior descending artery' },
      { id: 'b', label: 'Right coronary artery' },
      { id: 'c', label: 'Left circumflex artery' },
      { id: 'd', label: 'Pulmonary artery' },
    ],
    correctOptionIds: ['b'],
    questionCategory: 'Application',
    thinkingLevel: 'HoT - Higher Order Thinking',
    cognitiveLevel: 'Apply',
    cognitiveFunction: 'Judgement & Decision Making',
    skillFocus: 'Diagnosis',
    competencies: ['Cardiology'],
  },
  {
    id: 'mock-eval-mcq-2',
    type: 'MCQ',
    questionText: 'A patient with bronchial asthma should avoid which beta blocker?',
    marks: 1,
    options: [
      { id: 'a', label: 'Propranolol' },
      { id: 'b', label: 'Atenolol' },
      { id: 'c', label: 'Bisoprolol' },
      { id: 'd', label: 'Nebivolol' },
    ],
    correctOptionIds: ['a'],
    questionCategory: 'Direct Comprehension',
    thinkingLevel: 'LoT - Lower Order Thinking',
    cognitiveLevel: 'Remember',
    cognitiveFunction: 'Attention & Cue Detection',
    skillFocus: 'Patient Safety',
    competencies: ['Pharmacology'],
  },
  {
    id: 'mock-eval-mcq-3',
    type: 'MCQ',
    questionText: 'Which investigation best confirms iron deficiency anemia?',
    marks: 1,
    options: [
      { id: 'a', label: 'Serum calcium' },
      { id: 'b', label: 'Serum ferritin' },
      { id: 'c', label: 'Serum amylase' },
      { id: 'd', label: 'Serum creatinine' },
    ],
    correctOptionIds: ['b'],
    questionCategory: 'Reasoning Skills',
    thinkingLevel: 'HoT - Higher Order Thinking',
    cognitiveLevel: 'Analyse',
    cognitiveFunction: 'Pattern Recognition',
    skillFocus: 'Investigation',
    competencies: ['Hematology'],
  },
  {
    id: 'mock-eval-desc-1',
    type: 'Descriptive Question',
    previewSectionKey: 'SAQs',
    questionText: 'Describe the immediate management of acute severe asthma in the emergency department.',
    answerKey: 'Assess airway, breathing, circulation, give oxygen, nebulised bronchodilator, systemic steroid, monitoring, and escalation when needed.',
    marks: 8,
    questionCategory: 'Critical Thinking',
    thinkingLevel: 'HoT - Higher Order Thinking',
    cognitiveLevel: 'Evaluate',
    cognitiveFunction: 'Prioritization/Executive Function',
    skillFocus: 'Management',
    competencies: ['Emergency Medicine'],
  },
  {
    id: 'mock-eval-desc-2',
    type: 'Descriptive Question',
    previewSectionKey: 'SAQs',
    questionText: 'Write short notes on complications of uncontrolled diabetes mellitus.',
    answerKey: 'Microvascular and macrovascular complications including retinopathy, nephropathy, neuropathy, coronary disease, stroke, peripheral vascular disease, infections, and foot ulcers.',
    marks: 8,
    questionCategory: 'Direct Comprehension',
    thinkingLevel: 'LoT - Lower Order Thinking',
    cognitiveLevel: 'Understand',
    cognitiveFunction: 'Working Memory',
    skillFocus: 'Knowledge',
    competencies: ['Endocrinology'],
  },
]

const MOCK_EVALUATION_ASSESSMENT = {
  id: 'mock-assessment-evaluation-hybrid',
  assessmentName: 'Mock hybrid evaluation exam',
  academicYear: '2025 - 2026',
  examMode: 'Online',
  supervisionType: 'Proctored Exams',
  examCategory: 'Internal Assessment',
  examType: 'Hybrid',
  assignTo: 'Final Year',
  totalMarks: 19,
  questions: MOCK_EVALUATION_QUESTIONS,
  questionRows: MOCK_EVALUATION_QUESTIONS,
  students: MOCK_EVALUATION_STUDENTS,
  attainmentLevels: [
    { level: '0', minPercentage: '0', maxPercentage: '39' },
    { level: '1', minPercentage: '40', maxPercentage: '49' },
    { level: '2', minPercentage: '50', maxPercentage: '69' },
    { level: '3', minPercentage: '70', maxPercentage: '100' },
  ],
  setup: {
    collegeName: 'Medsy Medical College',
    academicYear: '2025 - 2026',
    assessmentName: 'Mock hybrid evaluation exam',
    examCategory: 'Internal Assessment',
    examType: 'Hybrid',
    year: 'Final Year',
    questions: MOCK_EVALUATION_QUESTIONS,
  },
}
const PREVIEW_SECTION_CONFIG = [
  { key: 'MCQ', defaultTitle: 'Multiple Choice Question' },
  { key: 'SAQs', defaultTitle: 'Short Answer Questions' },
  { key: 'MEQs', defaultTitle: 'Modified Essay Questions' },
  { key: 'LAQs', defaultTitle: 'Long Answer Questions' },
]
const PREVIEW_SECTION_KEY_SET = new Set(PREVIEW_SECTION_CONFIG.map((section) => section.key))

const normalizeSelectedAssessmentForMockFlow = (assessment) => {
  if (!assessment || typeof assessment !== 'object') return MOCK_EVALUATION_ASSESSMENT

  const hasQuestions = [
    assessment.questions,
    assessment.selectedQuestions,
    assessment.questionRows,
    assessment.setup?.questions,
    assessment.setup?.selectedQuestions,
    assessment.setup?.questionRows,
  ].some((items) => Array.isArray(items) && items.length)


  return {
    ...assessment,
    questions: hasQuestions ? assessment.questions : [],
    questionRows: hasQuestions ? assessment.questionRows : [],
    students: assessmentRoster(assessment),
    setup: {
      ...MOCK_EVALUATION_ASSESSMENT.setup,
      ...(assessment.setup || {}),
      questions: hasQuestions ? (assessment.setup?.questions || assessment.questions || assessment.questionRows) : [],
      questionRows: hasQuestions ? (assessment.setup?.questionRows || assessment.questionRows || assessment.questions) : [],
      students: assessmentRoster(assessment),
    },
  }
}

const readSelectedAssessment = () => {
  try {
    const storedAssessment = window.sessionStorage.getItem(ASSESSMENT_EVALUATION_SELECTED_KEY)
    if (!storedAssessment) return MOCK_EVALUATION_ASSESSMENT
    const selected = JSON.parse(storedAssessment)
    const published = JSON.parse(window.localStorage.getItem(ASSESSMENT_PUBLISHED_STORAGE_KEY) || '[]')
    const latest = Array.isArray(published) ? published.find(row => getAssessmentControlId(row) === getAssessmentControlId(selected)) : null
    return normalizeSelectedAssessmentForMockFlow(latest || selected)
  } catch {
    return MOCK_EVALUATION_ASSESSMENT
  }
}

const readSelectedStudent = () => {
  try {
    const storedStudent = window.sessionStorage.getItem(ASSESSMENT_EVALUATION_STUDENT_KEY)
    return storedStudent ? JSON.parse(storedStudent) : null
  } catch {
    return null
  }
}

const readStorageObject = (key) => {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(key) || 'null')
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

const getAssessmentYear = (assessment) => assessment?.academicYear
  || assessment?.setup?.academicYear
  || '2025 - 2026'

const getAssessmentValue = (assessment, key, fallback = '-') => assessment?.[key]
  || assessment?.setup?.[key]
  || fallback

const getAssessmentLogo = (assessment) => assessment?.logoPreview
  || assessment?.setup?.logoPreview
  || ''

const getAssessmentControlId = (assessment) => (
  assessment?.id || assessment?.assessmentId || assessment?.setup?.assessmentId || 'selected-assessment'
)

const getManualAttendanceStorageKey = (assessment) => (
  `${ASSESSMENT_EVALUATION_ATTENDANCE_KEY}:${getAssessmentControlId(assessment)}`
)

const getStudentQuestionEvaluationStorageKey = (assessment, student) => (
  `${ASSESSMENT_STUDENT_QUESTION_EVALUATION_KEY}:${getAssessmentControlId(assessment)}:${student?.id || 'student'}${descriptiveInputEnabled(assessment) ? `:attempt-${readAssessmentAttempt(assessment, student?.id).appliedResetVersion || 0}` : ''}`
)

const getStudentEvaluationStatusStorageKey = (assessment) => (
  `${ASSESSMENT_STUDENT_EVALUATION_STATUS_KEY}:${getAssessmentControlId(assessment)}`
)

const isOfflineAssessment = (assessment) => String(
  assessment?.examMode
  || assessment?.mode
  || assessment?.setup?.examMode
  || assessment?.setup?.mode
  || '',
).toLowerCase().includes('offline')

const stripHtml = (value) => String(value ?? '')
  .replace(/<\/?[A-Za-z][^>]*>/g, '')
  .replace(/&nbsp;/g, ' ')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&amp;/g, '&')
  .trim()

const parseMarksValue = (value) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

const getQuestionText = (item, fallback = 'Question not available') => (
  stripHtml(item?.questionText ?? item?.prompt ?? item?.text ?? item?.title ?? item?.question ?? fallback)
)

const getQuestionImages = (item) => {
  const candidates = [
    item?.images,
    item?.questionImages,
    item?.attachments,
    item?.media,
    item?.imagePreview,
    item?.questionImagePreview,
    item?.imageUrl,
    item?.questionImageUrl,
    item?.image,
    item?.questionImage,
  ].filter(Boolean)

  return candidates.flatMap((candidate) => {
    const values = Array.isArray(candidate) ? candidate : [candidate]
    return values.map((image, index) => {
      if (typeof image === 'string') return { id: `${image}-${index}`, url: image, name: `Question image ${index + 1}` }
      const url = image?.url || image?.src || image?.preview || image?.dataUrl || image?.base64 || image?.path
      return url ? { id: image?.id || `${url}-${index}`, url, name: image?.name || image?.fileName || `Question image ${index + 1}` } : null
    }).filter(Boolean)
  })
}

const getOptionText = (option, fallback) => (
  stripHtml(option?.label ?? option?.text ?? option?.value ?? option?.title ?? fallback)
)

const getQuestionOptions = (question) => (
  Array.isArray(question?.options) ? question.options.filter((option) => getOptionText(option, '')) : []
)

const getCorrectOptionIndexes = (question) => {
  const options = getQuestionOptions(question)
  const correctIds = Array.isArray(question?.correctOptionIds) ? question.correctOptionIds.map(String) : []

  return options
    .map((option, index) => (correctIds.includes(String(option?.id)) ? index : -1))
    .filter((index) => index >= 0)
}

const getCorrectOptionAnswerText = (question) => {
  const options = getQuestionOptions(question)
  const answers = getCorrectOptionIndexes(question).map((index) => {
    const label = String.fromCharCode(65 + index)
    const text = getOptionText(options[index], '')
    return text ? `${label} - ${text}` : label
  })
  return answers.length ? answers.join(', ') : '-'
}

const getAnswerKeyText = (item) => stripHtml(item?.answerKey ?? item?.answer ?? item?.expectedAnswer ?? '')

const getOnlineMcqQuestionKey = (question, index) => String(question?.id ?? `mcq-${index}`)

const getTagValues = (value) => {
  const values = Array.isArray(value) ? value : [value]
  return values
    .map((item) => stripHtml(item?.label ?? item?.value ?? item))
    .filter(Boolean)
}

const getQuestionTagItems = (item, fallback = {}) => [
  { label: 'Year', values: getTagValues(item?.year || fallback?.year) },
  { label: 'Subject', values: getTagValues(item?.subject || fallback?.subject) },
  { label: 'Topics', values: getTagValues(item?.topics?.length ? item.topics : fallback?.topics) },
  { label: 'Competency', values: getTagValues(item?.competencies?.length ? item.competencies : fallback?.competencies) },
  { label: 'Category', values: getTagValues(item?.questionCategory || fallback?.questionCategory) },
  { label: 'Thinking Level', values: getTagValues(item?.thinkingLevel || fallback?.thinkingLevel) },
  { label: 'Difficulty Level', values: getTagValues(item?.difficultyLevel || fallback?.difficultyLevel) },
  { label: 'Cognitive Level', values: getTagValues(item?.cognitiveLevel || fallback?.cognitiveLevel) },
  { label: 'Cognitive Function', values: getTagValues(item?.cognitiveFunction || fallback?.cognitiveFunction) },
  { label: 'Skill Focus', values: getTagValues(item?.skillFocus || fallback?.skillFocus) },
  { label: 'Organ System', values: getTagValues(item?.organSystem || fallback?.organSystem) },
  { label: 'Organ Sub-System', values: getTagValues((item?.organSubSystems?.length ? item.organSubSystems : fallback?.organSubSystems)) },
  { label: 'Key Concept', values: getTagValues((item?.keyConcepts?.length ? item.keyConcepts : fallback?.keyConcepts)) },
].filter((tag) => tag.values.length)

const RESULT_TAG_ANALYTICS = {
  questionCategory: {
    title: 'Question Category',
    heading: 'Progress Based Mastery',
    field: 'questionCategory',
    labels: [
      { label: 'Direct Comprehension', aliases: ['direct'] },
      { label: 'Reasoning Skills', aliases: ['reasoning'] },
      { label: 'Critical Thinking', aliases: ['critical'] },
      { label: 'Application', aliases: ['application', 'apply'] },
    ],
  },
  thinkingLevel: {
    title: 'Thinking Level',
    field: 'thinkingLevel',
    labels: [
      { label: 'HoT - Higher Order Thinking', aliases: ['hot', 'higher order'] },
      { label: 'LoT - Lower Order Thinking', aliases: ['lot', 'lower order'] },
    ],
  },
  cognitiveLevel: {
    title: 'Cognitive Level',
    heading: 'Cognitive Levels - Blooms Taxonomy',
    field: 'cognitiveLevel',
    labels: [
      { label: 'Remember', aliases: ['remember'] },
      { label: 'Evaluate', aliases: ['evaluate'] },
      { label: 'Apply', aliases: ['apply', 'application'] },
      { label: 'Analyse', aliases: ['analyse', 'analyze'] },
      { label: 'Understand', aliases: ['understand'] },
    ],
  },
  cognitiveFunction: {
    title: 'Cognitive Function',
    field: 'cognitiveFunction',
    labels: [
      { label: 'Attention & Cue Detection', aliases: ['attention', 'cue detection', 'identification'] },
      { label: 'Working Memory', aliases: ['working memory'] },
      { label: 'Pattern Recognition', aliases: ['pattern recognition', 'concept explanation'] },
      { label: 'Prioritization/Executive Function', aliases: ['prioritization', 'prioritisation', 'executive function', 'structured explanation'] },
      { label: 'Judgement & Decision Making', aliases: ['judgement', 'judgment', 'decision making', 'clinical reasoning'] },
      { label: 'Metacognition (Reflection)', aliases: ['metacognition', 'reflection'] },
    ],
  },
  skillFocus: {
    title: 'Skill Focus',
    heading: 'Skill Focus Categories',
    field: 'skillFocus',
    labels: [
      { label: 'Diagnosis', aliases: ['diagnosis', 'identification'] },
      { label: 'Investigation', aliases: ['investigation'] },
      { label: 'Treatment', aliases: ['treatment'] },
      { label: 'Management', aliases: ['management'] },
      { label: 'Prognosis', aliases: ['prognosis'] },
      { label: 'Prevention', aliases: ['prevention'] },
      { label: 'Knowledge', aliases: ['knowledge', 'concept explanation', 'structured explanation'] },
      { label: 'Data Interpretation', aliases: ['data interpretation'] },
      { label: 'Risk Assessment', aliases: ['risk assessment'] },
      { label: 'Ethics', aliases: ['ethics'] },
      { label: 'Communication', aliases: ['communication', 'professional communication'] },
      { label: 'Patient Safety', aliases: ['patient safety'] },
      { label: 'Regulations or Protocols', aliases: ['regulations', 'protocols'] },
    ],
  },
}

const RESULT_CHART_COLORS = ['#2ecda3', '#f0d436', '#6bb6e8', '#b9caf2', '#c18beb', '#6e8ee8', '#8fd8b8', '#f5cf7d', '#9479c8', '#62b783']

const normalizeTagLabel = (value = '') => String(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

const isMatchingTagValue = (value, tag) => {
  const normalizedValue = normalizeTagLabel(value)
  if (!normalizedValue) return false
  const candidates = [tag.label, ...(tag.aliases || [])].map(normalizeTagLabel)
  return candidates.some((candidate) => normalizedValue === candidate || normalizedValue.includes(candidate) || candidate.includes(normalizedValue))
}

const getAnalyticsTagValues = (question = {}, config = {}) => {
  const directValues = getTagValues(question?.[config.field])
  if (directValues.length) return directValues

  const category = normalizeTagLabel(question?.questionCategory)
  const type = normalizeTagLabel(question?.type)

  if (config.field === 'questionCategory') {
    if (category.includes('direct')) return ['Direct Comprehension']
    if (category.includes('reason')) return ['Reasoning Skills']
    if (category.includes('critical')) return ['Critical Thinking']
    if (category.includes('application') || category.includes('apply')) return ['Application']
    return type.includes('mcq') ? ['Direct Comprehension'] : ['Reasoning Skills']
  }

  if (config.field === 'thinkingLevel') {
    if (getTagValues(question?.thinking).length) return getTagValues(question.thinking)
    if (getTagValues(question?.cognitionLevel).length) return getTagValues(question.cognitionLevel)
    return category.includes('direct') ? ['LoT - Lower Order Thinking'] : ['HoT - Higher Order Thinking']
  }

  if (config.field === 'cognitiveLevel') {
    const bloomValues = getTagValues(question?.bloomLevel || question?.bloomsLevel || question?.bloomsTaxonomy || question?.taxonomyLevel)
    if (bloomValues.length) return bloomValues
    if (category.includes('direct')) return ['Understand']
    if (category.includes('reason')) return ['Analyse']
    if (category.includes('critical')) return ['Evaluate']
    if (category.includes('application') || category.includes('apply')) return ['Apply']
    return type.includes('mcq') ? ['Remember'] : ['Understand']
  }

  if (config.field === 'cognitiveFunction') {
    if (category.includes('direct')) return ['Pattern Recognition']
    if (category.includes('reason')) return ['Judgement & Decision Making']
    if (category.includes('critical')) return ['Prioritization/Executive Function']
    if (category.includes('application') || category.includes('apply')) return ['Attention & Cue Detection']
    return type.includes('mcq') ? ['Pattern Recognition'] : ['Working Memory']
  }

  if (config.field === 'skillFocus') {
    const fallbackValues = getTagValues(question?.clinicalSkill || question?.professionalSkill || question?.skillCategory)
    if (fallbackValues.length) return fallbackValues
    if (category.includes('direct')) return ['Knowledge']
    if (category.includes('reason')) return ['Diagnosis']
    if (category.includes('critical')) return ['Risk Assessment']
    if (category.includes('application') || category.includes('apply')) return ['Management']
    return type.includes('mcq') ? ['Diagnosis'] : ['Knowledge']
  }

  return []
}

const buildTagAnalyticsSeries = (questions = [], config) => {
  const counts = config.labels.map((tag) => {
    const count = questions.reduce((total, question) => {
      const values = getAnalyticsTagValues(question, config)
      return total + (values.some((value) => isMatchingTagValue(value, tag)) ? 1 : 0)
    }, 0)
    return { label: tag.label, value: count }
  })
  const total = counts.reduce((sum, item) => sum + item.value, 0)

  return counts.map((item, index) => ({
    ...item,
    color: RESULT_CHART_COLORS[index % RESULT_CHART_COLORS.length],
    percentage: total ? Math.round((item.value / total) * 100) : 0,
  }))
}

const readStoredAttempt = (assessment, student) => readAssessmentAttempt(assessment, student?.id)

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

const getAssessmentQuestionsStorageKey = (setup = {}) => (
  `${CREATE_ASSESSMENT_QUESTIONS_KEY}:${getAssessmentStorageSuffix(setup)}`
)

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

const getPreviewSectionTitles = (setup = {}) => {
  const suffix = getAssessmentStorageSuffix(setup)
  const defaults = PREVIEW_SECTION_CONFIG.reduce((titles, section) => ({
    ...titles,
    [section.key]: section.defaultTitle,
  }), {})
  const customSections = readStorageObject(`${CREATE_ASSESSMENT_CUSTOM_SECTIONS_KEY}:${suffix}`)
  const customTitles = Array.isArray(customSections)
    ? Object.fromEntries(customSections.map((section) => [
      section.key,
      section.title || section.defaultTitle || 'New Section',
    ]))
    : {}
  const savedTitles = readStorageObject(`${CREATE_ASSESSMENT_SECTION_TITLES_KEY}:${suffix}`)

  return {
    ...defaults,
    ...customTitles,
    ...(savedTitles && typeof savedTitles === 'object' ? savedTitles : {}),
  }
}

const getPreviewSectionOrder = (setup = {}, questions = []) => {
  const suffix = getAssessmentStorageSuffix(setup)
  const defaultOrder = PREVIEW_SECTION_CONFIG.map((section) => section.key)
  const savedOrder = readStorageObject(`${CREATE_ASSESSMENT_SECTION_ORDER_KEY}:${suffix}`)
  const orderedKeys = Array.isArray(savedOrder) ? savedOrder : []
  const questionKeys = questions.map(getPreviewSectionKey).filter(Boolean)

  return [
    ...orderedKeys,
    ...defaultOrder,
    ...questionKeys,
  ].filter((key, index, rows) => rows.indexOf(key) === index)
}

const readAssessmentQuestions = (assessment) => {
  const attachedQuestions = [
    assessment?.questions,
    assessment?.selectedQuestions,
    assessment?.questionRows,
    assessment?.setup?.questions,
    assessment?.setup?.selectedQuestions,
    assessment?.setup?.questionRows,
  ].find((items) => Array.isArray(items))

  if (attachedQuestions) return attachedQuestions

  try {
    const parsed = JSON.parse(window.localStorage.getItem(getAssessmentQuestionsStorageKey(assessment?.setup ?? assessment)) || '[]')
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const formatTwoDigit = (value) => String(Number(value) || 0).padStart(2, '0')
const formatDecimal = (value) => {
  const number = Number(value) || 0
  return Number.isInteger(number) ? number.toFixed(0) : number.toFixed(1)
}

const getAssessmentAttainmentThreshold = (assessment) => {
  const levels = assessment?.attainmentLevels || assessment?.setup?.attainmentLevels || []
  const validLevels = Array.isArray(levels)
    ? levels
      .map((row) => ({
        level: Number(row?.level),
        minPercentage: Number(row?.minPercentage),
        maxPercentage: Number(row?.maxPercentage),
      }))
      .filter((row) => Number.isFinite(row.minPercentage) && row.minPercentage >= 0 && row.minPercentage <= 100)
    : []

  if (!validLevels.length) return 50

  const highestLevel = [...validLevels].sort((left, right) => {
    if (Number.isFinite(right.level) && Number.isFinite(left.level) && right.level !== left.level) {
      return right.level - left.level
    }
    return (right.maxPercentage || 0) - (left.maxPercentage || 0)
  })[0]

  return highestLevel?.minPercentage ?? 50
}

const getAttainmentResult = (percentage, threshold) => {
  const numericPercentage = Number(percentage)
  const numericThreshold = Number(threshold)
  if (!Number.isFinite(numericPercentage) || !Number.isFinite(numericThreshold)) return null
  const achieved = numericPercentage >= numericThreshold

  return {
    achieved,
    thresholdLabel: achieved ? 'Threshold Achieved' : 'Threshold Not Achieved',
    resultLabel: achieved ? 'Achieved' : 'Not Achieved',
  }
}

const DEFAULT_ATTAINMENT_LEVELS = [
  { level: '0', minPercentage: '0', maxPercentage: '30' },
  { level: '1', minPercentage: '31', maxPercentage: '49' },
  { level: '2', minPercentage: '50', maxPercentage: '70' },
  { level: '3', minPercentage: '71', maxPercentage: '100' },
]

const DEFAULT_BLOOMS_THRESHOLDS = {
  remember: '50',
  understand: '50',
  apply: '50',
  analyze: '60',
  evaluate: '60',
  create: '60',
}

const BLOOMS_THRESHOLD_FIELDS = [
  ['remember', 'Remember'],
  ['understand', 'Understand'],
  ['apply', 'Apply'],
  ['analyze', 'Analyze'],
  ['evaluate', 'Evaluate'],
  ['create', 'Create'],
]

const cloneThresholdLevels = (levels) => (
  Array.isArray(levels) && levels.length
    ? levels.map((row, index) => ({
      level: String(row?.level ?? index),
      minPercentage: String(row?.minPercentage ?? ''),
      maxPercentage: String(row?.maxPercentage ?? ''),
    }))
    : DEFAULT_ATTAINMENT_LEVELS.map((row) => ({ ...row }))
)

const buildAssessmentThresholdConfig = (assessment) => {
  const setup = assessment?.setup || {}
  const bloomsThresholds = setup.bloomsThresholds || assessment?.bloomsThresholds || {}

  return {
    attainmentLevels: cloneThresholdLevels(assessment?.attainmentLevels || setup.attainmentLevels),
    lotThreshold: String(setup.lotThreshold ?? assessment?.lotThreshold ?? '70'),
    hotThreshold: String(setup.hotThreshold ?? assessment?.hotThreshold ?? '60'),
    bloomsThresholds: BLOOMS_THRESHOLD_FIELDS.reduce((values, [key]) => ({
      ...values,
      [key]: String(bloomsThresholds[key] ?? DEFAULT_BLOOMS_THRESHOLDS[key]),
    }), {}),
  }
}

const normalizeThresholdConfig = (config) => ({
  attainmentLevels: cloneThresholdLevels(config?.attainmentLevels)
    .filter((row) => row.level !== '' || row.minPercentage !== '' || row.maxPercentage !== '')
    .map((row, index) => ({
      level: row.level === '' ? index : Number(row.level),
      minPercentage: row.minPercentage === '' ? 0 : Number(row.minPercentage),
      maxPercentage: row.maxPercentage === '' ? 0 : Number(row.maxPercentage),
    })),
  lotThreshold: config?.lotThreshold === '' ? '' : Number(config?.lotThreshold),
  hotThreshold: config?.hotThreshold === '' ? '' : Number(config?.hotThreshold),
  bloomsThresholds: BLOOMS_THRESHOLD_FIELDS.reduce((values, [key]) => ({
    ...values,
    [key]: config?.bloomsThresholds?.[key] === '' ? '' : Number(config?.bloomsThresholds?.[key]),
  }), {}),
})

const mergeAssessmentThresholdConfig = (assessment, config) => {
  const normalized = normalizeThresholdConfig(config)
  return {
    ...assessment,
    attainmentLevels: normalized.attainmentLevels,
    lotThreshold: normalized.lotThreshold,
    hotThreshold: normalized.hotThreshold,
    bloomsThresholds: normalized.bloomsThresholds,
    setup: {
      ...(assessment?.setup || {}),
      attainmentLevels: normalized.attainmentLevels,
      lotThreshold: normalized.lotThreshold,
      hotThreshold: normalized.hotThreshold,
      bloomsThresholds: normalized.bloomsThresholds,
    },
  }
}

const ROMAN_LABELS = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x']
const ALPHA_LABELS = 'abcdefghijklmnopqrstuvwxyz'.split('')
const getRomanLabel = (index) => `${ROMAN_LABELS[index] || index + 1}.`
const getAlphaLabel = (index) => `${ALPHA_LABELS[index] || index + 1}.`

const getQuestionSummary = (assessment) => {
  const questions = readAssessmentQuestions(assessment)
  const mcqQuestions = questions.filter((item) => !isDescriptiveQuestionType(item?.type))
  const descriptiveQuestions = questions.filter((item) => isDescriptiveQuestionType(item?.type))
  const mcqMarks = mcqQuestions.reduce((total, item) => total + getQuestionMarksTotal(item), 0)
  const descriptiveMarks = descriptiveQuestions.reduce((total, item) => total + getQuestionMarksTotal(item), 0)

  return {
    mcqCount: mcqQuestions.length,
    descriptiveCount: descriptiveQuestions.length,
    totalCount: questions.length,
    mcqMarks,
    descriptiveMarks,
    totalMarks: mcqMarks + descriptiveMarks,
  }
}

const hasValidDateValue = (value) => {
  if (!value) return false
  const parsed = new Date(value)
  return !Number.isNaN(parsed.getTime())
}

const readEvaluationStudents = (assessment, studentSessions = {}, submissionStatuses = {}, manualAttendance = {}) => {
  const attachedStudents = [
    assessment?.students,
    assessment?.assignedStudents,
    assessment?.studentRows,
    assessment?.setup?.students,
    assessment?.setup?.assignedStudents,
  ].find(Array.isArray)

  const assessmentId = getAssessmentControlId(assessment)
  const baseStudents = attachedStudents || []
  const isOffline = isOfflineAssessment(assessment)

  return baseStudents.map((student, index) => {
    const id = student.id || student.studentId || student.registerId || `ST${String(index + 1).padStart(4, '0')}`
    const session = studentSessions?.[assessmentId]?.[id] || null
    const submission = submissionStatuses?.[assessmentId]?.[id] || null
    const attempt = readAssessmentAttempt(assessment, id)
    const isPresent = hasValidDateValue(session?.loginTime) || Boolean(submission?.status) || attempt.hasStarted || attempt.isAssessmentSubmitted || attempt.isMcqSubmitted || attempt.isDescriptiveSubmitted
    const savedAttendance = normalizeEvaluationAttendance(manualAttendance[id])
    const attachedAttendance = normalizeEvaluationAttendance(student.attendance) || normalizeEvaluationAttendance(student.attendanceStatus)

    return {
      id,
      name: student.name || student.studentName || `Student ${index + 1}`,
      attendance: resolveEvaluationAttendance({
        offline: isOffline,
        manual: savedAttendance,
        attached: attachedAttendance,
        present: Boolean(isPresent),
        live: getPublishedAssessmentScheduleStatus(assessment)?.type === 'live',
      }),
      sessionStarted: hasValidDateValue(session?.loginTime),
      evaluationStatus: student.evaluationStatus || student.status || '',
      mockEvaluationState: student.mockEvaluationState || {},
    }
  })
}

export default function AssessmentEvaluationPage({ onNavigate, onAlert, onSendToApproval, currentUser, theme = 'light', onToggleTheme, view = 'list' }) {
  const isStudentResultView = view === 'result'
  const isOverallAnalyticsView = view === 'overall'
  const isStudentEvaluationView = view === 'student' || isStudentResultView
  const shouldHideOverallAnalyticsBack = isOverallAnalyticsView && window.sessionStorage.getItem(ASSESSMENT_OVERALL_ANALYTICS_SOURCE_KEY) === 'results'
  const studentResultSource = window.sessionStorage.getItem(ASSESSMENT_STUDENT_RESULT_SOURCE_KEY)
  const isMyAssessmentStudentResult = isStudentResultView && studentResultSource === 'my-assessment'
  const [assessment, setAssessment] = useState(() => readSelectedAssessment())
  const isResultReviewPending = assessment.resultApproval?.status === 'Pending Approval'
  const isEvaluationLocked = evaluationLocked(assessment)
  const isReadOnlyQuestionView = isStudentResultView || isOverallAnalyticsView || isEvaluationLocked
  const [selectedStudent, setSelectedStudent] = useState(() => readSelectedStudent())
  const [studentSessions, setStudentSessions] = useState(() => readStorageObject(STUDENT_EXAM_SESSION_KEY))
  const [submissionStatuses, setSubmissionStatuses] = useState(() => readStorageObject(STUDENT_EXAM_SUBMISSION_STATUS_KEY))
  const [manualAttendance, setManualAttendance] = useState(() => readStorageObject(getManualAttendanceStorageKey(readSelectedAssessment())))
  const [studentEvaluationStatuses, setStudentEvaluationStatuses] = useState(() => readStorageObject(getStudentEvaluationStatusStorageKey(readSelectedAssessment())))
  const [studentSearch, setStudentSearch] = useState('')
  const [overallStudentSearch, setOverallStudentSearch] = useState('')
  const [attendanceFilter, setAttendanceFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [isEvaluationFilterOpen, setIsEvaluationFilterOpen] = useState(false)
  const [sortConfig, setSortConfig] = useState({ key: 'studentId', direction: 'asc' })
  const [currentPage, setCurrentPage] = useState(1)
  const [isStudentDrawerOpen, setIsStudentDrawerOpen] = useState(false)
  const [studentDrawerSearch, setStudentDrawerSearch] = useState('')
  const lastPendingCard = useRef({ studentId: null, key: null })
  const [pendingFocus, setPendingFocus] = useState(null)
  const [expandedMcqQuestions, setExpandedMcqQuestions] = useState({})
  const [expandedDescriptiveAnswerKeys, setExpandedDescriptiveAnswerKeys] = useState({})
  const [collapsedQuestionSections, setCollapsedQuestionSections] = useState({})
  const [expandedTagPanels, setExpandedTagPanels] = useState({})
  const [radarTooltip, setRadarTooltip] = useState(null)
  const [radarDisplayMode, setRadarDisplayMode] = useState('you')
  const [functionTooltip, setFunctionTooltip] = useState(null)
  const [skillTooltip, setSkillTooltip] = useState(null)
  const [masteryTooltip, setMasteryTooltip] = useState(null)
  const [activeThinkingLabel, setActiveThinkingLabel] = useState('')
  const [overallAnalyticsTab, setOverallAnalyticsTab] = useState('subject')
  const [confirmAction, setConfirmAction] = useState(null)
  const [isThresholdConfirmOpen, setIsThresholdConfirmOpen] = useState(false)
  const [isThresholdConfigOpen, setIsThresholdConfigOpen] = useState(false)
  const [thresholdError, setThresholdError] = useState('')
  const thresholdReturnFocus = useRef(null)
  const [evaluationDownloading, setEvaluationDownloading] = useState(false)
  const [studentResultDownloading, setStudentResultDownloading] = useState(false)
  const [isDirectPublishConfirmOpen, setIsDirectPublishConfirmOpen] = useState(false)
  const [resultApprovalOpen, setResultApprovalOpen] = useState(false)
  const [resultSaveError, setResultSaveError] = useState('')
  const [resultSaving, setResultSaving] = useState(false)
  const resultSaveLock = useRef(false)
  const publicationVersion = useRef('')
  const [thresholdConfig, setThresholdConfig] = useState(() => buildAssessmentThresholdConfig(readSelectedAssessment()))
  const [thresholdDraft, setThresholdDraft] = useState(() => buildAssessmentThresholdConfig(readSelectedAssessment()))
  const [thinkingThresholdTab, setThinkingThresholdTab] = useState('hotLot')
  useEffect(() => {
    if (!isThresholdConfigOpen && !isThresholdConfirmOpen) return undefined
    const previous = document.activeElement
    const selector = isThresholdConfigOpen ? '.assessment-threshold-config-overlay' : '.assessment-threshold-confirm-overlay'
    const dialog = document.querySelector(selector) || document.querySelector('[aria-labelledby="threshold-config-confirm-title"]')
    if (!dialog) return undefined
    const focusable = () => Array.from(dialog.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]')).filter(element => element.getClientRects().length)
    focusable()[0]?.focus()
    const keydown = event => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setIsThresholdConfigOpen(false)
        setIsThresholdConfirmOpen(false)
      }
      if (event.key === 'Tab') {
        const items = focusable()
        const first = items[0], last = items.at(-1)
        if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { event.preventDefault(); last?.focus() }
        else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { event.preventDefault(); first?.focus() }
      }
    }
    document.addEventListener('keydown', keydown)
    return () => { document.removeEventListener('keydown', keydown); const target = thresholdReturnFocus.current?.isConnected ? thresholdReturnFocus.current : previous; if (target?.isConnected) target.focus() }
  }, [isThresholdConfigOpen, isThresholdConfirmOpen])
  const [questionEvaluationState, setQuestionEvaluationState] = useState(() => (
    Object.keys(readStorageObject(getStudentQuestionEvaluationStorageKey(readSelectedAssessment(), readSelectedStudent()))).length
      ? readStorageObject(getStudentQuestionEvaluationStorageKey(readSelectedAssessment(), readSelectedStudent()))
      : isOfflineAssessment(readSelectedAssessment()) ? readSelectedStudent()?.mockEvaluationState || {} : {}
  ))

  const assessmentName = getAssessmentValue(assessment, 'assessmentName', 'Start Student Evaluation')
  const academicYear = getAssessmentYear(assessment)
  const examMode = getAssessmentValue(assessment, 'examMode', 'Online')
  const examCategory = getAssessmentValue(assessment, 'examCategory', 'Assessment')
  const examYear = assessment?.assignTo || assessment?.year || assessment?.setup?.year || '-'
  const examType = getAssessmentValue(assessment, 'examType')
  const logoPreview = getAssessmentLogo(assessment)
  const logoName = getAssessmentValue(assessment, 'logoName', 'Assessment logo')
  const headerSubtitle = [examCategory, examYear, examType, academicYear]
    .map((value) => value || '-')
    .join(' / ')
  const questionSummary = getQuestionSummary(assessment)
  const assessmentQuestions = useMemo(() => readAssessmentQuestions(assessment), [assessment])
  const mcqQuestions = assessmentQuestions.filter((item) => !isDescriptiveQuestionType(item?.type))
  const descriptiveQuestions = assessmentQuestions.filter((item) => isDescriptiveQuestionType(item?.type))
  const resultTagAnalytics = useMemo(() => ({
    questionCategory: buildTagAnalyticsSeries(assessmentQuestions, RESULT_TAG_ANALYTICS.questionCategory),
    thinkingLevel: buildTagAnalyticsSeries(assessmentQuestions, RESULT_TAG_ANALYTICS.thinkingLevel),
    cognitiveLevel: buildTagAnalyticsSeries(assessmentQuestions, RESULT_TAG_ANALYTICS.cognitiveLevel),
    cognitiveFunction: buildTagAnalyticsSeries(assessmentQuestions, RESULT_TAG_ANALYTICS.cognitiveFunction),
    skillFocus: buildTagAnalyticsSeries(assessmentQuestions, RESULT_TAG_ANALYTICS.skillFocus),
  }), [assessmentQuestions])
  const previewSectionTitles = getPreviewSectionTitles(assessment?.setup ?? assessment)
  const previewSectionGroups = getPreviewSectionOrder(assessment?.setup ?? assessment, assessmentQuestions)
    .map((sectionKey) => {
      const questions = assessmentQuestions.filter((item) => getPreviewSectionKey(item) === sectionKey)
      return {
        key: sectionKey,
        title: previewSectionTitles[sectionKey] || sectionKey,
        marks: questions.reduce((total, item) => total + getQuestionMarksTotal(item), 0),
        questions,
      }
    })
    .filter((section) => section.questions.length)
  const questionDisplayNumbers = previewSectionGroups.reduce((numbers, section) => {
    section.questions.forEach((question) => {
      const key = getQuestionKey(question, `${section.key}-${section.questions.indexOf(question)}`)
      numbers[key] = Object.keys(numbers).length + 1
    })
    return numbers
  }, {})
  const isOffline = isOfflineAssessment(assessment)
  const examTypeText = String(examType || '').toLowerCase()
  const shouldShowMcqObtained = examTypeText.includes('mcq') || examTypeText.includes('hybrid')
  const shouldShowDescriptiveObtained = examTypeText.includes('descriptive') || examTypeText.includes('hybrid')
  const evaluationRows = readEvaluationStudents(assessment, studentSessions, submissionStatuses, manualAttendance)
  const maxMark = questionSummary.totalMarks || Number(assessment?.totalMarks ?? assessment?.setup?.totalMarks ?? 0) || 0
  const configuredAssessment = useMemo(() => mergeAssessmentThresholdConfig(assessment, thresholdConfig), [assessment, thresholdConfig])
  const attainmentThreshold = getAssessmentAttainmentThreshold(configuredAssessment)
  const mcqScoringItems = mcqQuestions.map((question, index) => ({
    key: getQuestionKey(question, `mcq-${index + 1}`),
    maxMarks: getQuestionMarksTotal(question) || 1,
  }))
  const descriptiveScoringItems = descriptiveQuestions.flatMap((question, index) => getDescriptiveScoringItems(question, index, descriptiveInputEnabled(assessment)))
  const getScoringSummary = (items, evaluationState = {}) => items.reduce((summary, item) => {
    const result = evaluationState[item.key] || {}
    const hasMarks = result.marks !== undefined && result.marks !== null && result.marks !== ''
    const isValidResult = !result.error && ['correct', 'wrong', 'evaluated', 'not-attempted'].includes(result.status)
      && hasMarks && Number.isFinite(Number(result.marks)) && Number(result.marks) >= 0 && Number(result.marks) <= parseMarksValue(item.maxMarks)
    const isAttempted = isValidResult && (result.status === 'correct'
      || result.status === 'wrong'
      || result.status === 'evaluated'
      || (hasMarks && result.status !== 'not-attempted'))

    return {
      total: summary.total + 1,
      evaluated: summary.evaluated + (isValidResult ? 1 : 0),
      attempted: summary.attempted + (isAttempted ? 1 : 0),
      maxMarks: summary.maxMarks + parseMarksValue(item.maxMarks),
      obtainedMarks: summary.obtainedMarks + (hasMarks && isValidResult ? parseMarksValue(result.marks) : 0),
    }
  }, {
    total: 0,
    evaluated: 0,
    attempted: 0,
    maxMarks: 0,
    obtainedMarks: 0,
  })
  const normalizedRows = useMemo(() => evaluationRows.map((row) => {
    const isAbsent = String(row.attendance).toUpperCase() === 'A'
    const savedEvaluation = studentEvaluationStatuses[row.id] || {}
    const savedStatus = savedEvaluation.status || row.evaluationStatus
    const storedQuestionState = readStorageObject(getStudentQuestionEvaluationStorageKey(assessment, row))
    const attempt = readStoredAttempt(assessment, row)
    const progress = liveEvaluationProgress(assessment, attempt, { hasMcq: mcqScoringItems.length > 0, hasDescriptive: descriptiveScoringItems.length > 0 }, row.sessionStarted)
    const sourceState = Object.keys(storedQuestionState).length ? storedQuestionState : isOffline ? row.mockEvaluationState : {}
    const savedQuestionState = Object.fromEntries(Object.entries(sourceState || {}).filter(([key]) => progress.canScore(mcqScoringItems.some(item => item.key === key) ? 'mcq' : 'descriptive')))
    const descriptiveComplete = !descriptiveInputEnabled(assessment) || descriptiveEvaluationComplete(descriptiveScoringItems, savedQuestionState)
    const rowMcqSummary = getScoringSummary(mcqScoringItems, savedQuestionState)
    const rowDescriptiveSummary = getScoringSummary(descriptiveScoringItems, savedQuestionState)
    const evaluatedCount = rowMcqSummary.evaluated + rowDescriptiveSummary.evaluated
    const questionCount = rowMcqSummary.total + rowDescriptiveSummary.total
    const allEvaluated = questionCount > 0 && evaluatedCount === questionCount
    const evalStatus = isAbsent ? 'Absent' : progress.waiting ? progress.status : allEvaluated || (isOffline && savedStatus === 'Completed' && descriptiveComplete) ? 'Completed' : evaluatedCount > 0 ? 'Pending evaluation' : progress.status
    const rowSummary = {
      attempted: rowMcqSummary.attempted + rowDescriptiveSummary.attempted,
      total: rowMcqSummary.total + rowDescriptiveSummary.total,
      maxMarks: rowMcqSummary.maxMarks + rowDescriptiveSummary.maxMarks,
      obtainedMarks: rowMcqSummary.obtainedMarks + rowDescriptiveSummary.obtainedMarks,
    }
    const rowPercentage = rowSummary.maxMarks
      ? Math.round((rowSummary.obtainedMarks / rowSummary.maxMarks) * 100)
      : 0
    const shouldFillScores = !isAbsent && !progress.waiting && (evaluatedCount > 0 || evalStatus === 'Completed')

    return {
      ...row,
      isAbsent,
      evalStatus,
      publicationStatus: assessment.studentResults?.[row.id]?.status === 'published' ? 'Published' : evalStatus === 'Completed' ? 'Awaiting publication' : '',
      markedEvaluated: !progress.waiting && Boolean(savedEvaluation.markedEvaluated),
      hasAutomaticEvaluation: !isAbsent && (Boolean(savedEvaluation.autoEvaluated) || Object.values(savedQuestionState || {}).some(result => result?.autoEvaluated || result?.retainedEvaluation?.autoEvaluated)),
      mcq: !isAbsent && rowMcqSummary.evaluated > 0 && shouldShowMcqObtained ? formatTwoDigit(rowMcqSummary.obtainedMarks) : '-',
      descriptive: !isAbsent && rowDescriptiveSummary.evaluated > 0 && shouldShowDescriptiveObtained ? formatTwoDigit(rowDescriptiveSummary.obtainedMarks) : '-',
      attemptedQuestions: shouldFillScores ? `${formatTwoDigit(rowSummary.attempted)} / ${formatTwoDigit(rowSummary.total)}` : '-',
      maxMark: formatTwoDigit(maxMark),
      obtainedMarks: shouldFillScores ? formatTwoDigit(rowSummary.obtainedMarks) : '-',
      percentage: shouldFillScores ? `${formatTwoDigit(rowPercentage)}%` : '-',
      resultOutcome: !isAbsent && evalStatus === 'Completed' ? getAttainmentResult(rowPercentage, attainmentThreshold) : null,
      scoringSummary: rowSummary,
    }
  }), [assessment, attainmentThreshold, descriptiveScoringItems, evaluationRows, getScoringSummary, isOffline, maxMark, mcqScoringItems, shouldShowDescriptiveObtained, shouldShowMcqObtained, studentEvaluationStatuses])
  const absentCount = normalizedRows.filter((row) => row.isAbsent).length
  const pendingCount = normalizedRows.filter((row) => !row.isAbsent && row.evalStatus !== 'Completed').length
  const completedScoreRows = normalizedRows.filter((row) => !row.isAbsent && row.evalStatus === 'Completed')
  const completedObtainedMarks = completedScoreRows.reduce((total, row) => total + (row.scoringSummary?.obtainedMarks || 0), 0)
  const completedMaxMarks = completedScoreRows.reduce((total, row) => total + (row.scoringSummary?.maxMarks || 0), 0)
  const overallPercentage = completedMaxMarks
    ? Math.round((completedObtainedMarks / completedMaxMarks) * 100)
    : 0
  const presentRows = normalizedRows.filter((row) => !row.isAbsent)
  const metricItems = [
    {
      label: 'Total marks',
      value: formatTwoDigit(questionSummary.totalMarks),
      detail: `${questionSummary.mcqMarks} MCQ / ${questionSummary.descriptiveMarks} descriptive`,
      icon: Award,
      tone: 'marks',
    },
    {
      label: 'Questions',
      value: formatTwoDigit(questionSummary.totalCount),
      detail: `${questionSummary.mcqCount} MCQ / ${questionSummary.descriptiveCount} descriptive`,
      icon: ClipboardList,
      tone: 'questions',
    },
    {
      label: 'Students',
      value: formatTwoDigit(normalizedRows.length),
      icon: Users,
      tone: 'students',
    },
    {
      label: 'Absent',
      value: formatTwoDigit(absentCount),
      icon: UserX,
      tone: 'absent',
    },
    {
      label: 'Pending evaluation',
      value: formatTwoDigit(pendingCount),
      icon: Clock3,
      tone: 'pending',
    },
    {
      label: 'Overall percentage',
      value: `${formatTwoDigit(overallPercentage)}%`,
      icon: Percent,
      tone: 'percentage',
    },
  ]
  const evaluationFilterCount = (attendanceFilter !== 'all' ? 1 : 0) + (statusFilter !== 'all' ? 1 : 0)
  const filteredRows = useMemo(() => {
    const query = studentSearch.trim().toLowerCase()
    return normalizedRows.filter((row) => {
      const matchesSearch = !query || [
        row.id,
        row.name,
        row.attendance,
        row.evalStatus,
      ].join(' ').toLowerCase().includes(query)
      const matchesAttendance = attendanceFilter === 'all' || row.attendance === attendanceFilter
      const matchesStatus = statusFilter === 'all' || row.evalStatus === statusFilter
      return matchesSearch && matchesAttendance && matchesStatus
    })
  }, [attendanceFilter, normalizedRows, statusFilter, studentSearch])
  const overallStudentSuggestions = useMemo(() => {
    const query = overallStudentSearch.trim().toLowerCase()
    if (!query) return []
    return normalizedRows
      .filter((row) => (
        String(row.id).toLowerCase().includes(query)
        || String(row.name).toLowerCase().includes(query)
      ))
      .slice(0, 6)
  }, [normalizedRows, overallStudentSearch])
  const sortedRows = useMemo(() => {
    const sortValue = (row) => {
      if (sortConfig.key === 'studentId') return row.id
      if (sortConfig.key === 'studentName') return row.name
      if (sortConfig.key === 'attendance') return row.attendance
      if (sortConfig.key === 'status') return row.evalStatus
      if (sortConfig.key === 'maxMark') return Number(row.maxMark) || 0
      return row.id
    }

    return [...filteredRows].sort((left, right) => {
      const leftValue = sortValue(left)
      const rightValue = sortValue(right)
      const result = typeof leftValue === 'number'
        ? leftValue - rightValue
        : String(leftValue).localeCompare(String(rightValue), undefined, { numeric: true, sensitivity: 'base' })
      return sortConfig.direction === 'asc' ? result : -result
    })
  }, [filteredRows, sortConfig])
  const rowsPerPage = 5
  const totalPages = Math.max(1, Math.ceil(sortedRows.length / rowsPerPage))
  const pageStartIndex = (currentPage - 1) * rowsPerPage
  const pagedRows = sortedRows.slice(pageStartIndex, pageStartIndex + rowsPerPage)
  const pageFrom = sortedRows.length ? pageStartIndex + 1 : 0
  const pageTo = Math.min(pageStartIndex + rowsPerPage, sortedRows.length)
  const toggleSort = (key) => {
    setSortConfig((current) => (
      current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: 'asc' }
    ))
  }
  const sortLabel = (key, label) => (
    <button type="button" className="assessment-evaluation-sort-btn" onClick={() => toggleSort(key)}>
      {label}
      {sortConfig.key === key ? <span>{sortConfig.direction === 'asc' ? '↑' : '↓'}</span> : null}
    </button>
  )
  const viewOverallAnalytics = () => {
    window.sessionStorage.removeItem(ASSESSMENT_OVERALL_ANALYTICS_SOURCE_KEY)
    onNavigate?.(APP_PAGES.ASSESSMENT_OVERALL_ANALYTICS)
  }

  const isResultAutoPublishEnabled = getAssessmentAutomation(
    { ...assessment, ...assessment.setup, examDeliveryMode: assessment.setup?.examDeliveryMode || assessment.examMode },
    { hasMcq: mcqQuestions.length > 0, hasDescriptive: descriptiveQuestions.length > 0 },
  ).canAutoPublishCombined
  const isResultAlreadyPublished = String(assessment.resultStatus || assessment.evaluationStatus || '').toLowerCase() === 'published'
  const resultActionsDisabled = resultSaving || isResultReviewPending || isResultAutoPublishEnabled || isResultAlreadyPublished || pendingCount > 0 || completedScoreRows.length === 0
  const isManualResultPublishDisabled = resultActionsDisabled || Boolean(assessment.resultApproval?.requestId)

  const sendEvaluationToApproval = () => {
    if (resultActionsDisabled || !onSendToApproval) return
    setResultSaveError('')
    setResultApprovalOpen(true)
  }

  const submitEvaluationToApproval = async ({ reviewer }) => {
    const saved = await onSendToApproval({
      activityId: `assessment-result-${getAssessmentControlId(assessment)}`,
      activityType: ASSESSMENT_RESULT_TYPE,
      activityName: `${assessmentName} results`,
      assessmentName: `${assessmentName} results`,
      assessmentRecordId: getAssessmentControlId(assessment),
      setup: assessment.setup,
      approvalStatus: 'Pending Approval', status: 'Pending Approval',
      approvalFaculty: reviewer,
      resultRows: normalizedRows.map(({ id, name, isAbsent, evalStatus, scoringSummary }) => ({ id, name, isAbsent, evalStatus, scoringSummary })),
    })
    if (!saved) return false
    setResultApprovalOpen(false)
    window.dispatchEvent(new Event(RESULT_RELEASE_EVENT))
    return true
  }

  const directPublishEvaluationResult = () => {
    if (isManualResultPublishDisabled) return
    setResultSaveError('')
    try {
      publicationVersion.current = resultSnapshotVersion(assessment, window.localStorage)
      setIsDirectPublishConfirmOpen(true)
    } catch {
      onAlert?.({ tone: 'warning', message: 'Saved evaluation data could not be read. Reload evaluation before publishing.' })
    }
  }

  const confirmDirectPublishEvaluationResult = async () => {
    if (isManualResultPublishDisabled || resultSaveLock.current) return
    resultSaveLock.current = true
    setResultSaving(true)
    setResultSaveError('')
    try {
      await new Promise(resolve => setTimeout(resolve, 0))
      const saved = publishAssessmentResults({ assessmentId: getAssessmentControlId(assessment), rows: normalizedRows,
        version: publicationVersion.current, actor: currentUser?.name || '' }, window.localStorage, window.sessionStorage)
      setAssessment(saved)
      setIsDirectPublishConfirmOpen(false)
      window.dispatchEvent(new Event(ASSESSMENT_PUBLISHED_CHANGED_EVENT))
      window.dispatchEvent(new Event(RESULT_RELEASE_EVENT))
      onAlert?.({ tone: 'success', message: 'Assessment results published to the student portal.' })
      onNavigate?.(APP_PAGES.ASSESSMENT_CREATE)
    } catch (error) {
      setResultSaveError(error.message || 'Results could not be saved. Please retry.')
    } finally {
      resultSaveLock.current = false
      setResultSaving(false)
    }
  }

  const downloadEvaluationExcel = async (format = 'excel') => {
    if (evaluationDownloading) return
    setEvaluationDownloading(true)
    try {
      const { downloadAnalyticsWorkbook } = await import('../services/assessmentAnalyticsWorkbook')
      const headers = ['Student ID', 'Attendance', 'Student name', 'Evaluation status', 'MCQ marks', 'Descriptive marks', 'Attempted items (including subquestions)', 'Max marks', 'Obtained marks', 'Percentage', 'Threshold']
      const report = [['Assessment', assessmentName], headers, ...normalizedRows.map(row => [row.id, row.attendance, row.name, row.evalStatus, row.mcq, row.descriptive, row.attemptedQuestions, Number(row.maxMark), row.obtainedMarks, row.percentage, row.resultOutcome?.resultLabel || '-'])]
      if (format === 'pdf') {
        const { downloadAssessmentReportPdf } = await import('../services/assessmentReportPdf')
        await downloadAssessmentReportPdf(report, assessmentName, ['Evaluation'], 'evaluation')
        return
      }
      await downloadAnalyticsWorkbook(report, assessmentName, {
        names: ['Evaluation'], widths: [[20, 14, 30, 25, 16, 20, 28, 16, 18, 16, 20]], suffix: 'evaluation',
        note: 'Full assessment roster, regardless of screen filters. Attempted items include separately scored subquestions.',
      })
    } catch {
      onAlert?.({ tone: 'warning', message: 'The evaluation workbook could not be downloaded. Please retry.' })
    } finally { setEvaluationDownloading(false) }
  }

  const canEditEvaluation = () => {
    try {
      const records = JSON.parse(window.localStorage.getItem(ASSESSMENT_PUBLISHED_STORAGE_KEY) || '[]')
      const latest = records.find(row => getAssessmentControlId(row) === getAssessmentControlId(assessment))
      if (isEvaluationLocked || evaluationLocked(latest)) {
        onAlert?.({ tone: 'warning', message: 'Results are awaiting approval or already published. Evaluation is read-only.' })
        return false
      }
      return true
    } catch {
      onAlert?.({ tone: 'warning', message: 'Saved assessment data could not be checked. Reload before editing.' })
      return false
    }
  }
  const saveEvaluationChange = (writes) => {
    try { saveEvaluationTransaction(writes); return true } catch {
      onAlert?.({ tone: 'warning', message: 'Changes could not be saved. Your previous data is unchanged. Please retry.' })
      return false
    }
  }

  const openThresholdConfirm = () => {
    if (!canEditEvaluation()) return
    setThresholdError('')
    thresholdReturnFocus.current = document.querySelector('.assessment-evaluation-threshold-btn')
    setIsThresholdConfirmOpen(true)
  }

  const closeThresholdConfig = () => {
    setIsThresholdConfigOpen(false)
    setThresholdDraft(thresholdConfig)
    setThinkingThresholdTab('hotLot')
  }

  const confirmThresholdConfigurationEdit = () => {
    if (!canEditEvaluation()) return
    setThresholdDraft(thresholdConfig)
    setThinkingThresholdTab('hotLot')
    setIsThresholdConfirmOpen(false)
    setIsThresholdConfigOpen(true)
  }

  const updateThresholdLevel = (index, key, value) => {
    setThresholdDraft((current) => ({
      ...current,
      attainmentLevels: current.attainmentLevels.map((row, rowIndex) => (
        rowIndex === index ? { ...row, [key]: value } : row
      )),
    }))
  }

  const addThresholdLevel = () => {
    setThresholdDraft((current) => ({
      ...current,
      attainmentLevels: [
        ...current.attainmentLevels,
        { level: String(current.attainmentLevels.length), minPercentage: '', maxPercentage: '' },
      ],
    }))
  }

  const removeThresholdLevel = (index) => {
    setThresholdDraft((current) => ({
      ...current,
      attainmentLevels: current.attainmentLevels.length > 1
        ? current.attainmentLevels.filter((_, rowIndex) => rowIndex !== index)
        : current.attainmentLevels,
    }))
  }

  const setThresholdDefaults = () => {
    setThresholdDraft(buildAssessmentThresholdConfig({}))
  }

  const clearThresholdDraft = () => {
    setThresholdDraft({
      attainmentLevels: [{ level: '', minPercentage: '', maxPercentage: '' }],
      lotThreshold: '',
      hotThreshold: '',
      bloomsThresholds: BLOOMS_THRESHOLD_FIELDS.reduce((values, [key]) => ({ ...values, [key]: '' }), {}),
    })
  }

  const updateThinkingThreshold = (key, value) => {
    setThresholdDraft((current) => ({
      ...current,
      [key]: value,
    }))
  }

  const updateBloomsThreshold = (key, value) => {
    setThresholdDraft((current) => ({
      ...current,
      bloomsThresholds: {
        ...current.bloomsThresholds,
        [key]: value,
      },
    }))
  }

  const updateThresholdConfiguration = () => {
    if (!canEditEvaluation()) return
    const error = validateEvaluationThresholds(thresholdDraft)
    setThresholdError(error)
    if (error) return
    const nextConfig = buildAssessmentThresholdConfig(mergeAssessmentThresholdConfig(assessment, thresholdDraft))
    const nextAssessment = mergeAssessmentThresholdConfig(assessment, nextConfig)
    try {
      const published = JSON.parse(window.localStorage.getItem(ASSESSMENT_PUBLISHED_STORAGE_KEY) || '[]')
      if (!Array.isArray(published)) throw new Error('Invalid assessment data')
      const nextPublished = published.map(item => getAssessmentControlId(item) === getAssessmentControlId(assessment) ? mergeAssessmentThresholdConfig(item, nextConfig) : item)
      saveEvaluationTransaction([
        { storage: window.localStorage, key: ASSESSMENT_PUBLISHED_STORAGE_KEY, value: nextPublished },
        { storage: window.sessionStorage, key: ASSESSMENT_EVALUATION_SELECTED_KEY, value: nextAssessment },
      ])
    } catch {
      setThresholdError('Thresholds could not be saved. Your previous settings are unchanged. Please retry.')
      return
    }
    setAssessment(nextAssessment)
    setThresholdConfig(nextConfig)
    setThresholdDraft(nextConfig)
    appendAssessmentHistory(assessment, { action: 'Threshold configuration updated', timestamp: new Date().toISOString() })
    window.dispatchEvent(new CustomEvent(ASSESSMENT_PUBLISHED_CHANGED_EVENT))
    setIsThresholdConfigOpen(false)
    onAlert?.({ tone: 'success', message: 'Threshold configuration updated successfully.' })
  }

  const openEvaluationActionConfirm = (type, row) => {
    if (row.isAbsent || !canEditEvaluation()) return
    setConfirmAction({ type, row })
  }

  const closeEvaluationActionConfirm = () => {
    setConfirmAction(null)
  }

  const confirmEvaluationAction = () => {
    if (!confirmAction?.row) return
    const { type, row } = confirmAction
    closeEvaluationActionConfirm()

    if (type === 'edit') {
      openStudentEvaluation(row)
    }
  }

  const openStudentEvaluation = (row) => {
    if (!isOffline && getPublishedAssessmentScheduleStatus(assessment)?.type === 'live' && !hasSubmittedResponses(assessment, row.id) && liveEvaluationProgress(assessment, readStoredAttempt(assessment, row), { hasMcq: mcqQuestions.length > 0, hasDescriptive: descriptiveQuestions.length > 0 }).waiting) {
      onAlert?.({ tone: 'warning', message: 'Awaiting this student’s submission.' })
      return
    }
    if (row.isAbsent) {
      onAlert?.({ tone: 'warning', message: 'Absent student cannot be evaluated.' })
      return
    }
    const nextStudent = {
      ...row,
      evaluationStatus: row.evalStatus === 'Completed' ? 'Completed' : 'Not Completed',
      attendanceStatus: row.attendance === 'P' ? 'Present' : 'Absent',
    }
    window.sessionStorage.setItem(ASSESSMENT_EVALUATION_STUDENT_KEY, JSON.stringify(nextStudent))
    setSelectedStudent(nextStudent)
    onNavigate?.(APP_PAGES.ASSESSMENT_STUDENT_EVALUATION)
  }

  const openStudentResult = (row, source = '') => {
    if (row.isAbsent) {
      onAlert?.({ tone: 'warning', message: 'Absent student result is not available.' })
      return
    }
    if (row.evalStatus !== 'Completed') {
      onAlert?.({ tone: 'warning', message: 'Result is available after evaluation is completed.' })
      return
    }
    if (source) window.sessionStorage.setItem(ASSESSMENT_STUDENT_RESULT_SOURCE_KEY, source)
    const nextStudent = {
      ...row,
      evaluationStatus: 'Completed',
      attendanceStatus: row.attendance === 'P' ? 'Present' : 'Absent',
    }
    window.sessionStorage.setItem(ASSESSMENT_EVALUATION_STUDENT_KEY, JSON.stringify(nextStudent))
    setSelectedStudent(nextStudent)
    onNavigate?.(APP_PAGES.ASSESSMENT_STUDENT_RESULT)
  }

  const backToStudentList = () => {
    const resultSource = window.sessionStorage.getItem(ASSESSMENT_STUDENT_RESULT_SOURCE_KEY)
    window.sessionStorage.removeItem(ASSESSMENT_EVALUATION_STUDENT_KEY)
    window.sessionStorage.removeItem(ASSESSMENT_STUDENT_RESULT_SOURCE_KEY)
    setSelectedStudent(null)
    if (isStudentResultView && resultSource === 'my-assessment') {
      onNavigate?.(APP_PAGES.MY_ASSESSMENT)
      return
    }
    if (isStudentResultView && resultSource === 'overall-analytics') {
      onNavigate?.(APP_PAGES.ASSESSMENT_OVERALL_ANALYTICS)
      return
    }
    onNavigate?.(APP_PAGES.ASSESSMENT_EVALUATION)
  }

  const handleOverallStudentSearchSubmit = (event) => {
    event.preventDefault()
    const query = overallStudentSearch.trim().toLowerCase()
    if (!query) return
    const matchedStudent = normalizedRows.find((row) => (
      String(row.id).toLowerCase().includes(query)
      || String(row.name).toLowerCase().includes(query)
    ))
    if (!matchedStudent) {
      onAlert?.({ tone: 'warning', message: 'No student found for this search.' })
      return
    }
    openStudentResult(matchedStudent)
  }

  const downloadStudentResultPdf = async () => {
    if (!resultStudent || studentResultDownloading) return
    setStudentResultDownloading(true)
    try {
      const attempt = readStoredAttempt(assessment, resultStudent)
      const responses = normalizeDescriptiveResponses(descriptiveQuestions, attempt.descriptiveAnswers)
      const questions = previewSectionGroups.flatMap(section => section.questions.map((question, index) => {
        const meta = getStudentQuestionResultMeta(question, index)
        const details = []
        if (isDescriptiveQuestionType(question.type)) {
          const parts = descriptiveResponseItems(question, descriptiveQuestions.indexOf(question))
          parts.forEach((part, partIndex) => {
            if (parts.length > 1) {
              details.push([`Part ${partIndex + 1}`, getQuestionText(part.item)])
              const scoringItem = getDescriptiveScoringItems(question, descriptiveQuestions.indexOf(question), descriptiveInputEnabled(assessment))[partIndex]
              const result = activeQuestionEvaluationState[scoringItem?.key]
              details.push(['Part marks', `${parseMarksValue(result?.marks)} / ${parseMarksValue(scoringItem?.maxMarks)}`])
              details.push(['Part status', studentQuestionStatus([result], parseMarksValue(result?.marks), parseMarksValue(scoringItem?.maxMarks))])
            }
            const submitted = attempt.isDescriptiveSubmitted || attempt.isAssessmentSubmitted
            details.push(['Student answer', isOffline || !descriptiveInputEnabled(assessment) ? 'Answer recorded outside the online answer form.' : submitted ? stripHtml(answerHtml(responses[part.key])) || 'No answer submitted.' : 'Response not submitted.'])
            details.push(['Answer key', getAnswerKeyText(part.item) || 'No answer key provided.'])
          })
        } else {
          const options = getQuestionOptions(question)
          options.forEach((option, optionIndex) => details.push([`Option ${String.fromCharCode(65 + optionIndex)}`, getOptionText(option, '')]))
          const selected = submittedOption(attempt, getOnlineMcqQuestionKey(question, mcqQuestions.indexOf(question)), options.length)
          details.push(['Student answer', Number.isInteger(selected) ? `${String.fromCharCode(65 + selected)} - ${getOptionText(options[selected], '')}` : isOffline ? 'Answer recorded offline.' : 'No answer submitted.'])
          details.push(['Answer key', getCorrectOptionAnswerText(question)])
        }
        return { section: section.title, title: getQuestionText(question), marks: meta.obtainedMarks, maximum: meta.maxMarks, status: meta.status,
          threshold: meta.thresholdAchieved ? 'Threshold met' : 'Below threshold', details }
      }))
      const { downloadStudentResultReport } = await import('../services/studentResultReport')
      await downloadStudentResultReport({ assessmentName, studentName: resultStudent.name, studentId: resultStudent.id,
        score: studentScoringSummary.obtainedMarks, maximum: studentScoringSummary.maxMarks, percentage: studentPercentage,
        outcome: studentResultOutcome?.resultLabel || 'Pending', questions,
        coverage: Object.entries(studentResultTagAnalytics).flatMap(([category, tags]) => tags.map(tag => [category, tag.label, tag.value])) })
    } catch { onAlert?.({ tone: 'warning', message: 'The result PDF could not be downloaded. Please retry.' }) }
    finally { setStudentResultDownloading(false) }
  }

  const markSelectedStudentEvaluated = () => {
    if (!canEditEvaluation()) return
    if (!selectedStudent) return
    if (!canMarkSelectedStudentEvaluated) {
      onAlert?.({
        tone: 'warning',
        message: 'Complete the student evaluation before marking it as evaluated.',
      })
      return
    }
    if (isSelectedStudentMarkedEvaluated) {
      onAlert?.({
        tone: 'success',
        message: `Marks already evaluated for ${selectedStudent.name} / ${selectedStudent.id}.`,
      })
      return
    }
    const nextStatuses = {
      ...studentEvaluationStatuses,
      [selectedStudent.id]: {
        ...(studentEvaluationStatuses[selectedStudent.id] || {}),
        status: 'Completed',
        markedEvaluated: true,
        markedEvaluatedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    }
    if (!saveEvaluationChange([
      { storage: window.localStorage, key: getStudentEvaluationStatusStorageKey(assessment), value: nextStatuses },
      { storage: window.sessionStorage, key: ASSESSMENT_EVALUATION_STUDENT_KEY, value: { ...selectedStudent, evaluationStatus: 'Completed' } },
    ])) return
    setStudentEvaluationStatuses(nextStatuses)

    const nextStudent = { ...selectedStudent, evaluationStatus: 'Completed' }
    setSelectedStudent(nextStudent)
    onAlert?.({
      tone: 'success',
      message: `Marks evaluated for ${selectedStudent.name} / ${selectedStudent.id}.`,
    })
  }

  const moveToEvaluationStudent = (row) => {
    if (!row) return
    openStudentEvaluation(row)
  }

  const openStudentFromDrawer = (row) => {
    if (!row) return
    openStudentEvaluation(row)
    setIsStudentDrawerOpen(false)
    setStudentDrawerSearch('')
  }

  const openDrawerEvaluationActionConfirm = (type, row) => {
    setIsStudentDrawerOpen(false)
    setStudentDrawerSearch('')
    openEvaluationActionConfirm(type, row)
  }

  const openStudentResultFromDrawer = (row) => {
    setIsStudentDrawerOpen(false)
    setStudentDrawerSearch('')
    openStudentResult(row)
  }

  const continueToNextEvaluationStudent = () => {
    if (!isSelectedStudentMarkedEvaluated) {
      onAlert?.({
        tone: 'warning',
        message: 'Please mark this student as evaluated before moving to the next student.',
      })
      return
    }
    if (!nextEvaluationStudent) {
      onAlert?.({ tone: 'success', message: 'All student evaluations completed.' })
      backToStudentList()
      return
    }
    moveToEvaluationStudent(nextEvaluationStudent)
  }

  const handleEvaluationFooterAction = () => {
    if (isSelectedStudentMarkedEvaluated) {
      continueToNextEvaluationStudent()
      return
    }
    markSelectedStudentEvaluated()
  }

  const exitToEvaluationTab = () => {
    if (isStudentResultView) { backToStudentList(); return }
    window.localStorage.setItem(ASSESSMENT_CREATE_INITIAL_TAB_KEY, assessment?.returnTab === 'results' || assessment?.resultEditMode ? 'results' : 'evaluation')
    onNavigate?.(APP_PAGES.ASSESSMENT_CREATE)
  }

  const updateManualAttendance = (studentId, attendance) => {
    if (!canEditEvaluation()) return
    if (normalizedRows.find(row => row.id === studentId)?.evalStatus === 'Completed') return
    const nextAttendance = { ...manualAttendance, [studentId]: attendance }
    if (saveEvaluationChange([{ storage: window.localStorage, key: getManualAttendanceStorageKey(assessment), value: nextAttendance }])) setManualAttendance(nextAttendance)
  }

  const currentStudentRow = normalizedRows.find((row) => row.id === selectedStudent?.id)
  const resultStudent = isStudentResultView
    ? (currentStudentRow || selectedStudent || normalizedRows.find((row) => !row.isAbsent && row.evalStatus === 'Completed') || null)
    : (currentStudentRow || selectedStudent)
  const activeQuestionEvaluationState = resultStudent && selectedStudent?.id !== resultStudent.id
    ? (() => {
        const storedQuestionState = readStorageObject(getStudentQuestionEvaluationStorageKey(assessment, resultStudent))
        return Object.keys(storedQuestionState).length ? storedQuestionState : isOffline ? resultStudent.mockEvaluationState || {} : {}
      })()
    : questionEvaluationState

  const mcqScoringSummary = getScoringSummary(mcqScoringItems, activeQuestionEvaluationState)
  const descriptiveScoringSummary = getScoringSummary(descriptiveScoringItems, activeQuestionEvaluationState)
  const studentScoringSummary = {
    total: mcqScoringSummary.total + descriptiveScoringSummary.total,
    attempted: mcqScoringSummary.attempted + descriptiveScoringSummary.attempted,
    maxMarks: mcqScoringSummary.maxMarks + descriptiveScoringSummary.maxMarks,
    obtainedMarks: mcqScoringSummary.obtainedMarks + descriptiveScoringSummary.obtainedMarks,
  }
  const studentPercentage = studentScoringSummary.maxMarks
    ? Math.round((studentScoringSummary.obtainedMarks / studentScoringSummary.maxMarks) * 100)
    : 0
  const studentResultOutcome = resultStudent
    ? getAttainmentResult(studentPercentage, attainmentThreshold)
    : null

  const saveQuestionEvaluationState = (updater) => {
    if (!selectedStudent || !canEditEvaluation()) return
    const current = questionEvaluationState
    const nextState = typeof updater === 'function' ? updater(current) : updater
    if (JSON.stringify(current) === JSON.stringify(nextState)) return
    if (!saveEvaluationChange([{ storage: window.localStorage, key: getStudentQuestionEvaluationStorageKey(assessment, selectedStudent), value: nextState }])) return
    setQuestionEvaluationState(nextState)
    const changes = Object.keys({ ...current, ...nextState }).filter(key => JSON.stringify(current[key]) !== JSON.stringify(nextState[key]))
    const reset = changes.some(key => nextState[key]?.retainedEvaluation)
    const retained = changes.some(key => current[key]?.retainedEvaluation && nextState[key]?.autoEvaluated)
    appendAssessmentHistory(assessment, { id: crypto.randomUUID(), action: reset ? 'Evaluation reset' : retained ? 'Evaluation retained' : 'Evaluation updated', notes: `${selectedStudent.name} (${selectedStudent.id}). ${changes.map(key => `${key}: ${current[key]?.marks ?? '-'} to ${nextState[key]?.marks === '' ? 'pending' : nextState[key]?.marks ?? '-'}`).join('; ')}` })
  }

  const setQuestionResult = (questionKey, result) => {
    saveQuestionEvaluationState((current) => current[questionKey]?.autoEvaluated ? current : ({
      ...current,
      [questionKey]: { ...result, ...(current[questionKey]?.manualOverride ? { manualOverride: true } : {}) },
    }))
  }

  const setDescriptiveMarksResult = (questionKey, value, maxMarks) => {
    const trimmedValue = String(value).trim()

    if (trimmedValue === '') {
      setQuestionResult(questionKey, { status: 'pending', marks: '' })
      return
    }

    const numericValue = Number(trimmedValue)
    const maxValue = Number(maxMarks) || 0

    if (!Number.isFinite(numericValue) || numericValue < 0) {
      setQuestionResult(questionKey, {
        status: 'invalid',
        marks: value,
        error: 'Enter a valid mark.',
      })
      return
    }

    if (maxValue && numericValue > maxValue) {
      setQuestionResult(questionKey, {
        status: 'invalid',
        marks: value,
        error: `Marks cannot exceed Max Mark : ${maxValue}`,
      })
      return
    }

    setQuestionResult(questionKey, {
      status: 'evaluated',
      marks: value,
    })
  }

  const resetQuestionResult = (questionKey) => {
    saveQuestionEvaluationState((current) => {
      const nextState = { ...current }
      if (descriptiveScoringItems.some(item => item.key === questionKey) || mcqScoringItems.some(item => item.key === questionKey)) {
        const previous = current[questionKey]
        const retainedEvaluation = previous?.retainedEvaluation || (previous && ['correct', 'wrong', 'evaluated', 'not-attempted'].includes(previous.status) ? previous : null)
        nextState[questionKey] = { status: 'pending', marks: '', autoEvaluated: false, manualOverride: true, ...(retainedEvaluation ? { retainedEvaluation } : {}) }
      } else {
        delete nextState[questionKey]
      }
      return nextState
    })
  }

  const retainQuestionResult = (questionKey) => {
    saveQuestionEvaluationState(current => current[questionKey]?.retainedEvaluation
      ? { ...current, [questionKey]: current[questionKey].retainedEvaluation }
      : current)
  }

  const focusNextPending = (currentKey = null, marksOnly = false, cardOnly = false) => {
    setCollapsedQuestionSections(Object.fromEntries(previewSectionGroups.map(section => [section.key, false])))
    setPendingFocus({ currentKey, marksOnly, cardOnly })
  }
  useEffect(() => {
    if (!pendingFocus) return
    const rows = Array.from(document.querySelectorAll('.student-evaluation-theme .assessment-question-row[data-evaluation]'))
    const current = rows.findIndex(row => row.dataset.questionKey === pendingFocus.currentKey)
    const ordered = [...rows.slice(current + 1), ...rows.slice(0, current + 1)]
    const target = ordered.find(row => row.dataset.evaluation !== 'done' && (pendingFocus.cardOnly || row.dataset.questionKey !== pendingFocus.currentKey) && (!pendingFocus.marksOnly || row.querySelector('.assessment-mark-field input')))
    if (target) {
      const control = target.querySelector('.assessment-mark-field input, .assessment-question-actions button:not(:disabled), summary')
      if (pendingFocus.cardOnly) {
        target.focus({ preventScroll: true })
        lastPendingCard.current = { studentId: selectedStudent?.id, key: target.dataset.questionKey }
      } else control?.focus({ preventScroll: true })
      target.scrollIntoView({ block: 'center', behavior: 'auto' })
    }
    setPendingFocus(null)
  }, [pendingFocus, selectedStudent?.id])

  const toggleMcqDetails = (questionKey) => {
    setExpandedMcqQuestions((current) => ({
      ...current,
      [questionKey]: !current[questionKey],
    }))
  }

  const toggleQuestionSection = (sectionKey) => {
    setCollapsedQuestionSections((current) => ({
      ...current,
      [sectionKey]: !(current[sectionKey] ?? true),
    }))
  }

  const toggleQuestionTags = (tagKey) => {
    setExpandedTagPanels((current) => ({
      ...current,
      [tagKey]: !current[tagKey],
    }))
  }

  const renderQuestionImageBadge = (question) => {
    const images = getQuestionImages(question)
    if (!images.length) return null

    return (
      <span className="assessment-question-image-popover">
        <button type="button" className="assessment-question-image-link">
          <ImageIcon size={13} strokeWidth={2.3} />
          View Images {images.length}
        </button>
        <span className="assessment-question-image-tooltip" role="tooltip">
          {images.map((image, index) => (
            <figure key={image.id || `${image.url}-${index}`}>
              <img src={image.url} alt={image.name || `Question image ${index + 1}`} />
              <figcaption>
                <ImageIcon size={12} strokeWidth={2.3} />
                Image {String.fromCharCode(65 + index)}
              </figcaption>
            </figure>
          ))}
        </span>
      </span>
    )
  }

  const renderQuestionTagInfo = (question, fallbackQuestion = {}, tagKey = getQuestionKey(question, 'question-tags')) => {
    const tags = getQuestionTagItems(question, fallbackQuestion)
    if (!tags.length && view !== 'student') return null

    return (
      <button
        type="button"
        className={`assessment-question-tag-btn ${expandedTagPanels[tagKey] ? 'is-active' : ''}`}
        onClick={() => toggleQuestionTags(tagKey)}
        aria-expanded={Boolean(expandedTagPanels[tagKey])}
        aria-label={expandedTagPanels[tagKey] ? 'Hide question tags' : 'View question tags'}
        aria-controls={`question-tags-${encodeURIComponent(tagKey)}`}
      >
        <Info size={14} strokeWidth={2.3} />
      </button>
    )
  }

  const renderQuestionTagsPanel = (question, fallbackQuestion = {}, tagKey = getQuestionKey(question, 'question-tags')) => {
    const tags = getQuestionTagItems(question, fallbackQuestion)
    if (!expandedTagPanels[tagKey] || (!tags.length && view !== 'student')) return null

    return (
      <div className="assessment-question-tag-panel" id={`question-tags-${encodeURIComponent(tagKey)}`}>
        <div className="assessment-question-tag-panel-head">
          <Info size={14} strokeWidth={2.3} />
          <strong>Question tags</strong>
        </div>
        {!tags.length && <p>No tags available for this question.</p>}
        <div className="assessment-question-tag-grid">
          {tags.map((tag) => (
            <span key={tag.label} className="assessment-question-tag-item">
              <strong>{tag.label}</strong>
              <span>{tag.values.join(', ')}</span>
            </span>
          ))}
        </div>
      </div>
    )
  }

  const renderQuestionBadges = (maxMarks, question, fallbackQuestion = {}, tagKey = getQuestionKey(question, 'question-tags'), showTags = true, showMark = true) => {
    const tagNode = showTags ? renderQuestionTagInfo(question, fallbackQuestion, tagKey) : null
    const markNode = showMark ? <span className="assessment-question-badge is-mark">Max Mark : {maxMarks || 0}</span> : null
    if (!tagNode && !markNode) return null

    return (
      <div className="assessment-question-badges">
        {tagNode}
        {markNode}
      </div>
    )
  }

  const renderQuestionEndBadges = (maxMarks, question, fallbackQuestion, tagKey, resultMeta, showTags = true, showMark = true) => {
    const resultNode = isReadOnlyQuestionView ? renderQuestionResultBadges(resultMeta) : null
    const tagNode = showTags ? renderQuestionTagInfo(question, fallbackQuestion, tagKey) : null
    const markNode = showMark ? <span className="assessment-question-badge is-mark">Max Mark : {maxMarks || 0}</span> : null
    if (!resultNode && !tagNode && !markNode) return null

    return (
      <div className="assessment-question-badges">
        {resultNode}
        {tagNode}
        {markNode}
      </div>
    )
  }

  const toggleDescriptiveAnswerKey = (questionKey) => {
    setExpandedDescriptiveAnswerKeys((current) => ({
      ...current,
      [questionKey]: !current[questionKey],
    }))
  }

  const renderDescriptiveAnswerKeyContent = (item) => {
    const answerText = getAnswerKeyText(item)
    if (!answerText) return null

    return (
      <span className="assessment-answer-key-content">
        <strong>Answer Key :</strong>
        <span>{answerText}</span>
      </span>
    )
  }

  const renderDescriptiveAnswerKeyToggle = (item, questionKey) => {
    const answerText = getAnswerKeyText(item)
    if (!answerText) return null

    const isExpanded = Boolean(expandedDescriptiveAnswerKeys[questionKey])

    return (
      <span className={`assessment-answer-key is-collapsible ${isExpanded ? 'is-open' : ''}`}>
        <button
          type="button"
          className="assessment-answer-key-toggle"
          onClick={() => toggleDescriptiveAnswerKey(questionKey)}
          aria-expanded={isExpanded}
          aria-label={`${isExpanded ? 'Hide' : 'Show'} answer key`}
          title={isExpanded ? 'Hide answer key' : 'Show answer key'}
        >
          {isExpanded ? <ChevronUp size={13} strokeWidth={2.4} /> : <ChevronDown size={13} strokeWidth={2.4} />}
          {view === 'student' && (isExpanded ? 'Hide answer key' : 'View answer key')}
        </button>
      </span>
    )
  }

  const renderMcqOptions = (question, selectedIndex = null) => {
    const options = getQuestionOptions(question)
    const correctIndexes = getCorrectOptionIndexes(question)
    if (!options.length) return null

    return (
      <div className="assessment-mcq-options" aria-label="MCQ options">
        {options.map((option, optionIndex) => {
          const optionLabel = String.fromCharCode(65 + optionIndex)
          const isSelected = optionIndex === selectedIndex
          const isCorrect = correctIndexes.includes(optionIndex)
          const isWrongSelection = isSelected && correctIndexes.length > 0 && !correctIndexes.includes(optionIndex)
          return (
            <span key={option?.id || `${optionLabel}-${optionIndex}`} className={[isSelected && 'is-student-selected', isWrongSelection && 'is-selected-wrong', isCorrect && 'is-correct-answer'].filter(Boolean).join(' ')}>
              <b>{optionLabel}</b>
              <span className="assessment-option-review-copy">{getOptionText(option, `Option ${optionLabel}`)}{(isSelected || isCorrect) && <small className="assessment-option-review-label" aria-label={isSelected ? isCorrect ? 'Student selected the correct answer' : 'Student selected this answer' : undefined}>{isCorrect ? <Check size={13} aria-hidden="true" /> : isWrongSelection ? <X size={13} aria-hidden="true" /> : null}{isCorrect ? 'Correct answer' : null}</small>}</span>
            </span>
          )
        })}
      </div>
    )
  }

  const renderMcqAnswerKeyOnly = (question) => (
    <div className={view === 'student' ? 'assessment-question-answer-row' : 'assessment-question-meta is-mcq-answer'}>
      <span className={view === 'student' ? 'assessment-answer-key-content' : undefined}>
        <strong>{view === 'student' ? 'Answer Key :' : 'Answer Key'}</strong>
        <span>{getCorrectOptionAnswerText(question)}</span>
      </span>
    </div>
  )

  const renderMcqDetailsToggle = (questionKey, isExpanded) => (
    <button
      type="button"
      className={`assessment-mcq-toggle ${isExpanded ? 'is-open' : ''}`}
      onClick={() => toggleMcqDetails(questionKey)}
      aria-expanded={isExpanded}
      aria-label={isExpanded ? 'Hide answer key and options' : 'View answer key and options'}
      title={isExpanded ? 'Hide answer key and options' : 'View answer key and options'}
    >
      {isExpanded ? <ChevronUp size={13} strokeWidth={2.4} /> : <ChevronDown size={13} strokeWidth={2.4} />}
    </button>
  )

  const getQuestionThresholdPercent = (question = {}) => {
    const setup = configuredAssessment?.setup || configuredAssessment || {}
    const thinkingLevel = getTagValues(question?.thinkingLevel).join(' ').toLowerCase()
    const thresholdValue = thinkingLevel.includes('hot')
      ? setup.hotThreshold
      : thinkingLevel.includes('lot')
        ? setup.lotThreshold
        : setup.questionThreshold ?? setup.passThreshold ?? setup.threshold
    const numericThreshold = Number(thresholdValue)
    return Number.isFinite(numericThreshold) && numericThreshold >= 0 ? numericThreshold : 50
  }

  const overallQuestionStats = useMemo(() => {
    const completedRows = normalizedRows.filter((row) => !row.isAbsent && row.evalStatus === 'Completed')
    const statesByStudent = completedRows.map((row) => readStorageObject(getStudentQuestionEvaluationStorageKey(assessment, row)))
    const buildStats = (key, maxMarks, question = {}) => {
      const safeMaxMarks = parseMarksValue(maxMarks)
      const thresholdMarks = (safeMaxMarks * getQuestionThresholdPercent(question)) / 100
      const scores = statesByStudent.map((state) => {
        const result = state[key] || {}
        const hasMarks = result.marks !== undefined && result.marks !== null && result.marks !== ''
        const isValid = !result.error && result.status !== 'invalid'
        if (!isValid || result.status === 'not-attempted') return 0
        if (hasMarks) return Math.max(0, Math.min(safeMaxMarks, parseMarksValue(result.marks)))
        if (result.status === 'correct') return safeMaxMarks
        return 0
      })
      const obtained = scores.reduce((total, score) => total + score, 0)
      const averageMarks = scores.length ? obtained / scores.length : 0
      const averagePercentage = safeMaxMarks && scores.length
        ? Math.round((averageMarks / safeMaxMarks) * 100)
        : 0

      return {
        averageMarks,
        averagePercentage,
        maxMarks: safeMaxMarks,
        loaCount: scores.filter((score) => safeMaxMarks > 0 && score >= thresholdMarks).length,
        evaluatedCount: scores.length,
      }
    }

    const stats = {}
    previewSectionGroups.forEach((section) => {
      section.questions.forEach((question, questionIndex) => {
        if (isDescriptiveQuestionType(question?.type)) {
          const sections = descriptiveSections(question)
          const baseKey = getQuestionKey(question, `descriptive-${questionIndex + 1}`)
          if (!sections.length) {
            stats[baseKey] = buildStats(baseKey, getQuestionMarksTotal(question) || parseMarksValue(question?.marks), question)
            return
          }

          sections.forEach((sectionItem, sectionIndex) => {
            const sectionKey = getQuestionKey(sectionItem, `${baseKey}-section-${sectionIndex + 1}`)
            const children = Array.isArray(sectionItem.children) ? sectionItem.children : []
            if (!children.length) {
              stats[sectionKey] = buildStats(sectionKey, getDescriptiveSectionMarks(sectionItem), sectionItem)
              return
            }
            children.forEach((child, childIndex) => {
              const childKey = getQuestionKey(child, `${sectionKey}-child-${childIndex + 1}`)
              stats[childKey] = buildStats(childKey, getQuestionMarksTotal(child) || parseMarksValue(child?.marks), child)
            })
          })
          return
        }

        const mcqKey = getQuestionKey(question, `mcq-${questionIndex + 1}`)
        stats[mcqKey] = buildStats(mcqKey, getQuestionMarksTotal(question) || 1, question)
      })
    })

    return stats
  }, [assessment, normalizedRows, previewSectionGroups])

  const getQuestionStatKeys = (question, questionIndex) => {
    if (isDescriptiveQuestionType(question?.type) && descriptiveInputEnabled(assessment)) return descriptiveResponseItems(question, descriptiveQuestions.indexOf(question)).map(item => item.key)
    if (!isDescriptiveQuestionType(question?.type)) {
      return [getQuestionKey(question, `mcq-${questionIndex + 1}`)]
    }

    const sections = descriptiveSections(question)
    const baseKey = getQuestionKey(question, `descriptive-${questionIndex + 1}`)
    if (!sections.length) return [baseKey]

    return sections.flatMap((sectionItem, sectionIndex) => {
      const sectionKey = getQuestionKey(sectionItem, `${baseKey}-section-${sectionIndex + 1}`)
      const children = Array.isArray(sectionItem.children) ? sectionItem.children : []
      return children.length
        ? children.map((child, childIndex) => getQuestionKey(child, `${sectionKey}-child-${childIndex + 1}`))
        : [sectionKey]
    })
  }

  const overallAttainmentTabs = [
    { key: 'subject', label: 'Subject', column: 'Subject Name' },
    { key: 'topics', label: 'Topics', column: 'Topics Name' },
    { key: 'competency', label: 'Competency', column: 'Competency No & Name' },
  ]

  const getOverallQuestionGroupValues = (question, tabKey, fallbackIndex) => {
    if (tabKey === 'subject') {
      return getTagValues(question?.subject).length
        ? getTagValues(question?.subject)
        : [getAssessmentValue(assessment, 'subject', `Subject ${fallbackIndex + 1}`)]
    }

    if (tabKey === 'topics') {
      return getTagValues(question?.topics).length
        ? getTagValues(question?.topics)
        : [question?.topic || `Topic ${fallbackIndex + 1}`]
    }

    return getTagValues(question?.competencies).length
      ? getTagValues(question?.competencies)
      : [question?.competency || `Competency ${fallbackIndex + 1}`]
  }

  const overallAttainmentRows = useMemo(() => {
    const groups = new Map()

    assessmentQuestions.forEach((question, questionIndex) => {
      const values = getOverallQuestionGroupValues(question, overallAnalyticsTab, questionIndex).filter(Boolean)
      const statKeys = getQuestionStatKeys(question, questionIndex)
      values.forEach((value) => {
        const key = String(value)
        const group = groups.get(key) || { name: key, averageMarks: 0, maxMarks: 0 }
        statKeys.forEach((statKey) => {
          const stat = overallQuestionStats[statKey]
          if (!stat) return
          group.averageMarks += stat.averageMarks || 0
          group.maxMarks += stat.maxMarks || 0
        })
        groups.set(key, group)
      })
    })

    return [...groups.values()].map((group) => {
      const percentage = group.maxMarks ? Math.round((group.averageMarks / group.maxMarks) * 100) : 0
      const level = Math.max(0, Math.min(5, Math.round(percentage / 20)))
      return {
        ...group,
        level,
        attained: level > 0,
      }
    })
  }, [assessmentQuestions, overallAnalyticsTab, overallQuestionStats])

  const getOverallSectionAverage = (section) => {
    const totals = section.questions.reduce((summary, question, questionIndex) => {
      const collectStat = (key) => {
        const stat = overallQuestionStats[key]
        if (!stat) return
        summary.averageMarks += stat.averageMarks || 0
        summary.maxMarks += stat.maxMarks || 0
      }

      if (isDescriptiveQuestionType(question?.type)) {
        const sections = descriptiveSections(question)
        const baseKey = getQuestionKey(question, `descriptive-${questionIndex + 1}`)
        if (!sections.length) {
          collectStat(baseKey)
          return summary
        }

        sections.forEach((sectionItem, sectionIndex) => {
          const sectionKey = getQuestionKey(sectionItem, `${baseKey}-section-${sectionIndex + 1}`)
          const children = Array.isArray(sectionItem.children) ? sectionItem.children : []
          if (!children.length) {
            collectStat(sectionKey)
            return
          }
          children.forEach((child, childIndex) => {
            collectStat(getQuestionKey(child, `${sectionKey}-child-${childIndex + 1}`))
          })
        })
        return summary
      }

      collectStat(getQuestionKey(question, `mcq-${questionIndex + 1}`))
      return summary
    }, { averageMarks: 0, maxMarks: 0 })

    return totals.maxMarks ? Math.round((totals.averageMarks / totals.maxMarks) * 100) : 0
  }

  const getMcqResultMeta = (question, questionKey, index, maxMarks) => {
    const result = activeQuestionEvaluationState[questionKey] || {}
    const attempt = readStoredAttempt(assessment, resultStudent)
    const selectedOptionIndex = submittedOption(attempt, getOnlineMcqQuestionKey(question, index), getQuestionOptions(question).length)
    const correctIndexes = getCorrectOptionIndexes(question)
    const isCorrect = result.status === 'correct'
      || (result.status !== 'wrong' && result.status !== 'not-attempted' && Number.isInteger(selectedOptionIndex) && correctIndexes.includes(selectedOptionIndex))
    const obtainedMarks = isCorrect ? maxMarks : 0

    return {
      isCorrect,
      thresholdAchieved: isCorrect,
      obtainedMarks,
    }
  }

  const getDescriptiveResultMeta = (question, questionKey, maxMarks) => {
    const result = activeQuestionEvaluationState[questionKey] || {}
    const obtainedMarks = result.status === 'not-attempted' ? 0 : parseMarksValue(result.marks)
    const thresholdPercent = getQuestionThresholdPercent(question)
    const thresholdMarks = (parseMarksValue(maxMarks) * thresholdPercent) / 100
    const thresholdAchieved = parseMarksValue(maxMarks) > 0 && obtainedMarks >= thresholdMarks

    return {
      isCorrect: thresholdAchieved,
      thresholdAchieved,
      obtainedMarks,
    }
  }

  const getStudentQuestionResultMeta = (question, index) => {
    const descriptive = isDescriptiveQuestionType(question?.type)
    const items = descriptive ? getDescriptiveScoringItems(question, descriptiveQuestions.indexOf(question), descriptiveInputEnabled(assessment))
      : [mcqScoringItems[mcqQuestions.indexOf(question)]]
    const units = items.filter(Boolean)
    const results = units.map(item => activeQuestionEvaluationState[item.key])
    const maxMarks = units.reduce((sum, item) => sum + parseMarksValue(item.maxMarks), 0)
    const obtainedMarks = units.reduce((sum, item) => {
      const result = activeQuestionEvaluationState[item.key]
      return sum + (result && !result.error && ['correct', 'wrong', 'evaluated'].includes(result.status) ? Math.max(0, Math.min(parseMarksValue(item.maxMarks), parseMarksValue(result.marks))) : 0)
    }, 0)
    const status = studentQuestionStatus(results, obtainedMarks, maxMarks)
    return { questionKey: getQuestionKey(question, `result-${index}`), maxMarks, obtainedMarks, status,
      isCorrect: status === 'Correct', thresholdAchieved: status !== 'Pending' && maxMarks > 0 && obtainedMarks >= maxMarks * getQuestionThresholdPercent(question) / 100 }
  }

  const studentResultTagAnalytics = resultTagAnalytics

  const renderQuestionResultBadges = (meta) => {
    if (isOverallAnalyticsView) {
      return (
        <>
          <span className="assessment-question-badge is-average">
            Class Avg : {formatTwoDigit(meta?.averagePercentage || 0)}%
          </span>
          <span className="assessment-question-badge is-loa">
            LoA : {formatTwoDigit(meta?.loaCount || 0)}
          </span>
        </>
      )
    }

    if (!isStudentResultView) return null

    return (
      <>
        <span className={`assessment-question-badge ${meta.isCorrect ? 'is-result-correct' : 'is-result-incorrect'}`}>
          {meta.isCorrect ? 'Correct' : 'Incorrect'}
        </span>
        <span className={`assessment-question-badge ${meta.thresholdAchieved ? 'is-threshold-achieved' : 'is-threshold-not-achieved'}`}>
          {meta.thresholdAchieved ? 'Threshold Achieved' : 'Threshold Not Achieved'}
        </span>
      </>
    )
  }

  const renderMcqQuestion = (question, index, displayNumber = index + 1) => {
    const questionKey = getQuestionKey(question, `mcq-${index + 1}`)
    const result = questionEvaluationState[questionKey]?.status || 'pending'
    const autoLocked = Boolean(questionEvaluationState[questionKey]?.autoEvaluated)
    const maxMarks = getQuestionMarksTotal(question) || 1
    const isExpanded = view === 'student' || Boolean(expandedMcqQuestions[questionKey])
    const resultMeta = isOverallAnalyticsView
      ? overallQuestionStats[questionKey]
      : getMcqResultMeta(question, questionKey, index, maxMarks)
    const mcqAttempt = readStoredAttempt(assessment, resultStudent)
    const onlineMcqInput = !isOffline && (assessment?.setup?.mcqDisplayType || assessment?.mcqDisplayType || 'Answer Input') === 'Answer Input'
    const mcqSubmitted = Boolean(mcqAttempt.isMcqSubmitted || mcqAttempt.isAssessmentSubmitted)
    const mcqAnswered = submittedOption(mcqAttempt, getOnlineMcqQuestionKey(question, index), getQuestionOptions(question).length) !== null
    const mcqCompleted = ['correct', 'wrong', 'not-attempted'].includes(result)
    const mcqActionControls = isReadOnlyQuestionView || (onlineMcqInput && getPublishedAssessmentScheduleStatus(assessment)?.type === 'live' && !mcqSubmitted) ? null : (
      <div className="assessment-question-actions is-mcq-header-actions">
        <button
          type="button"
          className={result === 'correct' ? 'is-active is-correct' : 'is-correct'}
          onClick={() => setQuestionResult(questionKey, { status: 'correct', marks: maxMarks })}
          aria-label={`Mark question ${displayNumber} correct`}
          aria-pressed={result === 'correct'}
          disabled={autoLocked || (view === 'student' && onlineMcqInput && (!mcqSubmitted || !mcqAnswered))}
          title={autoLocked ? 'Reset evaluation to change marks' : undefined}
        >
          <Check size={16} strokeWidth={2.6} />{view === 'student' && 'Correct'}
        </button>
        <button
          type="button"
          className={result === 'wrong' ? 'is-active is-wrong' : 'is-wrong'}
          onClick={() => setQuestionResult(questionKey, { status: 'wrong', marks: 0 })}
          aria-label={`Mark question ${displayNumber} wrong`}
          aria-pressed={result === 'wrong'}
          disabled={autoLocked || (view === 'student' && onlineMcqInput && (!mcqSubmitted || !mcqAnswered))}
          title={autoLocked ? 'Reset evaluation to change marks' : undefined}
        >
          <X size={16} strokeWidth={2.6} />{view === 'student' && 'Incorrect'}
        </button>
        {(view !== 'student' || !onlineMcqInput || (mcqSubmitted && !mcqAnswered)) && <button
          type="button"
          className={result === 'not-attempted' ? 'is-active is-not-attempted' : 'is-not-attempted'}
          disabled={autoLocked}
          onClick={() => setQuestionResult(questionKey, { status: 'not-attempted', marks: 0 })}
        >
          {view === 'student' ? (result === 'not-attempted' ? 'No answer' : 'Mark unanswered') : 'Not attempted'}
        </button>}
        {view === 'student' ? <EvaluationRowActions onRetain={questionEvaluationState[questionKey]?.retainedEvaluation ? () => retainQuestionResult(questionKey) : undefined} onReset={() => resetQuestionResult(questionKey)} label={displayNumber} /> : (<button type="button" className="is-reset is-icon-only" onClick={() => resetQuestionResult(questionKey)} title="Reset" aria-label={`Reset question ${displayNumber}`}>
          <RotateCcw size={15} strokeWidth={2.4} />
        </button>)}
      </div>
    )

    return (
      <article key={questionKey} tabIndex={view === 'student' ? -1 : undefined} data-question-key={questionKey} data-evaluation={view === 'student' ? (mcqCompleted ? 'done' : 'pending') : undefined} className={`assessment-question-row is-mcq is-${result}`}>
        <div className="assessment-question-main">
          <span className="assessment-question-number">{displayNumber}.</span>
          <div>
            <div className="assessment-question-content-head">
              <p>
                {getQuestionText(question, `MCQ question ${displayNumber}`)}
                {renderQuestionImageBadge(question)}
                {view !== 'student' && renderMcqDetailsToggle(questionKey, isExpanded)}
              </p>
              {view === 'student' && <EvaluationStatus completed={mcqCompleted ? 1 : 0} unanswered={result === 'not-attempted'} marks={result === 'correct' ? maxMarks : 0} maximum={maxMarks} />}
              <div className="assessment-question-end-actions">
                {renderQuestionEndBadges(maxMarks, question, {}, questionKey, resultMeta)}
                {mcqActionControls}

              </div>
            </div>
            {renderQuestionTagsPanel(question, {}, questionKey)}
            {view === 'student' && !isExpanded && (() => {
              const attempt = readStoredAttempt(assessment, resultStudent)
              const options = getQuestionOptions(question)
              const choice = submittedOption(attempt, getOnlineMcqQuestionKey(question, index), options.length)
              const allowsInput = !isOffline && (assessment?.setup?.mcqDisplayType || assessment?.mcqDisplayType || 'Answer Input') === 'Answer Input'
              if (!allowsInput) return null
              return <div className="evaluation-student-response"><strong>Student answer</strong><span>{!(attempt.isMcqSubmitted || attempt.isAssessmentSubmitted) ? 'Response not submitted yet.' : choice === null ? 'No answer submitted.' : `${String.fromCharCode(65 + choice)}. ${getOptionText(options[choice], '')}`}</span></div>
            })()}
            {isExpanded ? (
              <div className="assessment-mcq-details-panel">
                {view !== 'student' && renderMcqAnswerKeyOnly(question)}
                {renderMcqOptions(question, view === 'student' && !isOffline && (assessment?.setup?.mcqDisplayType || assessment?.mcqDisplayType || 'Answer Input') === 'Answer Input'
                  ? submittedOption(readStoredAttempt(assessment, resultStudent), getOnlineMcqQuestionKey(question, index), getQuestionOptions(question).length)
                  : null)}
                {view === 'student' && renderMcqAnswerKeyOnly(question)}
              </div>
            ) : null}
          </div>
        </div>
      </article>
    )
  }

  const renderDescriptiveScoringRow = (question, indexLabel, questionKey, isNestedSubQuestion = false, showStatus = true, parentQuestion = {}) => {
    const writtenAttempt = readStoredAttempt(assessment, resultStudent)
    const writtenAnswers = normalizeDescriptiveResponses(descriptiveQuestions, writtenAttempt.descriptiveAnswers)
    const submitted = writtenAttempt.isDescriptiveSubmitted || writtenAttempt.isAssessmentSubmitted
    const showWrittenAnswer = !isOffline && descriptiveInputEnabled(assessment)
    const result = questionEvaluationState[questionKey] || {}
    const maxMarks = getQuestionMarksTotal(question) || parseMarksValue(question?.marks)
    const resultMeta = isOverallAnalyticsView
      ? overallQuestionStats[questionKey]
      : getDescriptiveResultMeta(question, questionKey, maxMarks)
    const hasValidMarks = result.status === 'evaluated' && !result.error && String(result.marks ?? '').trim() !== ''
    const hasInvalidMarks = Boolean(result.error)
    const shouldPromptMarks = !hasValidMarks && !hasInvalidMarks && result.status !== 'not-attempted'
    const descriptiveActionControls = isReadOnlyQuestionView || (showWrittenAnswer && getPublishedAssessmentScheduleStatus(assessment)?.type === 'live' && !submitted) || (showWrittenAnswer && !submitted) ? null : (
      <div className="assessment-question-actions is-descriptive-header-actions">
        <label className="assessment-mark-field assessment-compact-mark-control">
          {view === 'student' && <span className="student-evaluation-mark-label">Marks</span>}
          <input
            type="number"
            min="0"
            max={maxMarks || undefined}
            step="any"
            value={result.marks ?? ''}
            readOnly={Boolean(result.autoEvaluated)}
            title={result.autoEvaluated ? 'Reset evaluation to change marks' : undefined}
            onKeyDown={(event) => {
              if (['e', 'E', '+', '-'].includes(event.key)) event.preventDefault()
              if (view === 'student' && event.key === 'Enter') {
                event.preventDefault()
                const value = event.currentTarget.value.trim()
                setDescriptiveMarksResult(questionKey, value, maxMarks)
                if (value !== '' && Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= maxMarks) focusNextPending(questionKey, true)
              }
            }}
            onChange={(event) => setDescriptiveMarksResult(questionKey, event.target.value, maxMarks)}
            placeholder={view === 'student' ? 'Enter' : 'Obtained Marks'}
            aria-label={`Enter obtained mark for question ${indexLabel}`}
            aria-invalid={Boolean(result.error)}
            className={`${result.error ? 'is-invalid' : ''} ${shouldPromptMarks ? 'is-mark-prompt' : ''}`.trim()}
          />
          {view === 'student' && <span className="evaluation-mark-maximum">/ {maxMarks || 0}</span>}
        </label>
        {view !== 'student' && <span className="assessment-max-mark-box">Max Mark : {maxMarks || 0}</span>}
        {(view !== 'student' || !showWrittenAnswer || (submitted && !hasAnswerContent(writtenAnswers[questionKey]))) && <button
          type="button"
          className={result.status === 'not-attempted' ? 'is-active is-not-attempted' : 'is-not-attempted'}
          disabled={Boolean(result.autoEvaluated)}
          onClick={() => setQuestionResult(questionKey, { status: 'not-attempted', marks: 0 })}
        >
          {view === 'student' ? (result.status === 'not-attempted' ? 'No answer' : 'Mark unanswered') : 'Not attempted'}
        </button>}
        {view === 'student' ? <EvaluationRowActions onRetain={questionEvaluationState[questionKey]?.retainedEvaluation ? () => retainQuestionResult(questionKey) : undefined} onReset={() => resetQuestionResult(questionKey)} label={indexLabel} /> : (<button type="button" className="is-reset is-icon-only" onClick={() => resetQuestionResult(questionKey)} title="Reset" aria-label={`Reset question ${indexLabel}`}>
          <RotateCcw size={15} strokeWidth={2.4} />
        </button>)}
      </div>
    )

    return (
      <article key={questionKey} tabIndex={view === 'student' ? -1 : undefined} data-question-key={questionKey} data-mark-result={view === 'student' ? (hasInvalidMarks || (!hasValidMarks && result.status !== 'not-attempted') ? 'pending' : Number(result.marks) > 0 ? 'positive' : 'negative') : undefined} data-evaluation={view === 'student' ? (hasInvalidMarks ? 'invalid' : hasValidMarks || result.status === 'not-attempted' ? 'done' : 'pending') : undefined} className={`assessment-question-row is-descriptive ${isNestedSubQuestion ? 'is-nested-subquestion' : ''} ${result.status === 'not-attempted' ? 'is-not-attempted' : ''} ${hasValidMarks ? 'is-marked' : ''} ${hasInvalidMarks ? 'is-invalid-mark' : ''}`}>
        <div className="assessment-question-main">
          {isNestedSubQuestion ? <span className="assessment-question-nested-arrow" aria-hidden="true">-&gt;</span> : null}
          <span className="assessment-question-number">{indexLabel}</span>
          <div>
            <div className="assessment-question-content-head">
              <p>
                {getQuestionText(question, `Descriptive question ${indexLabel}`)}
                {renderQuestionImageBadge(question)}
                {view !== 'student' && renderDescriptiveAnswerKeyToggle(question, questionKey)}
              </p>
              {view === 'student' && showStatus && <EvaluationStatus completed={hasValidMarks || result.status === 'not-attempted' ? 1 : 0} marks={Number(result.marks) || 0} maximum={maxMarks} invalid={hasInvalidMarks} unanswered={result.status === 'not-attempted'} />}
              <div className="assessment-question-end-actions">
                {renderQuestionEndBadges(maxMarks, question, parentQuestion, questionKey, resultMeta, view === 'student', !descriptiveActionControls)}
                {descriptiveActionControls}

              </div>
            </div>
          </div>
        </div>
        {view === 'student' && renderQuestionTagsPanel(question, parentQuestion, questionKey)}
        {showWrittenAnswer && <SubmittedDescriptiveAnswer answer={writtenAnswers[questionKey]} submitted={submitted} label={view === 'student' ? 'Student answer' : 'Student response'} />}
        {(view === 'student' || expandedDescriptiveAnswerKeys[questionKey]) && getAnswerKeyText(question) ? (
          <div className="assessment-question-answer-row">
            {renderDescriptiveAnswerKeyContent(question)}
          </div>
        ) : null}
        {result.autoEvaluated && !result.reviewRequired ? <DescriptiveEvaluationReport assessment={assessment} result={result} answer={writtenAnswers[questionKey]} question={question} maxMarks={maxMarks} /> : result.feedback && <div className="assessment-question-answer-row"><span>{result.reviewRequired ? 'Needs Review: ' : 'Evaluation: '}{result.feedback}</span></div>}
        {result.error ? (
          <div className="assessment-question-control-row is-descriptive-controls">
            <span className="assessment-mark-inline-error">{result.error}</span>
          </div>
        ) : null}
      </article>
    )
  }

  const renderDescriptiveQuestion = (question, index, displayNumber = index + 1) => {
    const responseIndex = descriptiveQuestions.indexOf(question)
    const scopedAnswers = descriptiveInputEnabled(assessment)
    const baseKey = getQuestionKey(question, `descriptive-${index + 1}`)
    const sections = descriptiveSections(question)

    if (!sections.length) {
      return renderDescriptiveScoringRow(question, `${displayNumber}.`, scopedAnswers ? descriptiveResponseKey(question, responseIndex) : baseKey)
    }

    const scoringParts = getDescriptiveScoringItems(question, responseIndex, scopedAnswers)
    const completedParts = scoringParts.filter(item => {
      const value = questionEvaluationState[item.key] || {}
      return !value.error && (value.status === 'not-attempted' || (value.status === 'evaluated' && String(value.marks ?? '').trim() !== ''))
    })
    return (
      <article key={baseKey} className="assessment-descriptive-group">
        <div className="assessment-descriptive-parent">
          <span className="assessment-question-number">{displayNumber}.</span>
          <div>
            <div className="assessment-question-content-head">
              <p>
                {getQuestionText(question, `Descriptive question ${displayNumber}`)}
                {renderQuestionImageBadge(question)}
              </p>
              {view === 'student' && <EvaluationStatus completed={completedParts.length} total={scoringParts.length} invalid={scoringParts.some(item => questionEvaluationState[item.key]?.error)} unanswered={scoringParts.every(item => questionEvaluationState[item.key]?.status === 'not-attempted')} marks={completedParts.reduce((sum,item)=>sum + (Number(questionEvaluationState[item.key]?.marks) || 0),0)} maximum={getQuestionMarksTotal(question) || parseMarksValue(question?.marks)} />}
              <div className="assessment-question-end-actions">
                {renderQuestionBadges(getQuestionMarksTotal(question) || parseMarksValue(question?.marks), question, {}, baseKey, true, false)}
              </div>
            </div>
          </div>
          {renderQuestionTagsPanel(question, {}, baseKey)}
        </div>
        <div className="assessment-descriptive-children">
          {sections.map((section, sectionIndex) => {
            const children = Array.isArray(section.children) ? section.children : []
            const sectionKey = getQuestionKey(section, `${baseKey}-section-${sectionIndex + 1}`)
            const sectionLabel = view === 'student' ? getAlphaLabel(sectionIndex) : getRomanLabel(sectionIndex)
            const sectionTitle = getQuestionText(section, `Sub question ${displayNumber} ${sectionLabel}`)

            if (!children.length) {
              return renderDescriptiveScoringRow(section, sectionLabel, scopedAnswers ? descriptiveResponseKey(question, responseIndex, sectionIndex) : sectionKey, false, false, question)
            }

            return (
              <section key={sectionKey} className="assessment-descriptive-section">
                <header>
                  <strong>
                    <span className="assessment-descriptive-section-label">{sectionLabel}</span>
                    {sectionTitle}
                  </strong>
                </header>
                {children.map((child, childIndex) => renderDescriptiveScoringRow(
                  child,
                  view === 'student' ? getRomanLabel(childIndex) : getAlphaLabel(childIndex),
                  scopedAnswers ? descriptiveResponseKey(question, responseIndex, sectionIndex, childIndex) : getQuestionKey(child, `${sectionKey}-child-${childIndex + 1}`),
                  true,
                  false,
                  { ...question, ...section },
                ))}
              </section>
            )
          })}
        </div>
      </article>
    )
  }

  const isMcqResultComplete = (result = {}) => (
    result.status === 'correct'
    || result.status === 'wrong'
    || result.status === 'not-attempted'
  )

  const isDescriptiveResultComplete = (result = {}) => {
    const hasMarks = result.marks !== undefined && result.marks !== null && result.marks !== ''
    return !result.error && (result.status === 'not-attempted' || result.status === 'evaluated' || hasMarks)
  }

  const getSectionEvaluationStatus = (section) => {
    const scoringItems = section.questions.flatMap((question, questionIndex) => {
      if (!isDescriptiveQuestionType(question?.type)) {
        return [{
          key: getQuestionKey(question, `mcq-${questionIndex + 1}`),
          type: 'mcq',
        }]
      }

      return getDescriptiveScoringItems(question, descriptiveQuestions.indexOf(question), descriptiveInputEnabled(assessment)).map((item) => ({
        key: item.key,
        type: 'descriptive',
      }))
    })

    if (!scoringItems.length) return 'in-progress'

    const isCompleted = scoringItems.every((item) => {
      const result = questionEvaluationState[item.key] || {}
      return item.type === 'mcq'
        ? isMcqResultComplete(result)
        : isDescriptiveResultComplete(result)
    })

    return isCompleted ? 'completed' : 'in-progress'
  }

  const renderSectionStatusBadge = (status) => (
    <span className={`assessment-section-status is-${status}`}>
      Section Status : {status === 'completed' ? 'Completed' : 'In Progress'}
    </span>
  )

  const selectedStudentStatusRecord = selectedStudent
    ? studentEvaluationStatuses[selectedStudent.id] || {}
    : {}
  const selectedStudentAutoStatus = isMyAssessmentStudentResult && selectedStudent?.evaluationStatus === 'Completed' && (!descriptiveInputEnabled(assessment) || descriptiveEvaluationComplete(descriptiveScoringItems, activeQuestionEvaluationState))
    ? 'Completed'
    : selectedStudent && previewSectionGroups.length
    ? previewSectionGroups.every((section) => getSectionEvaluationStatus(section) === 'completed')
      ? 'Completed'
      : 'Not Completed'
    : selectedStudent?.evaluationStatus || 'Not Completed'
  const selectedStudentEvaluationStatus = selectedStudentAutoStatus
  const canMarkSelectedStudentEvaluated = selectedStudentEvaluationStatus === 'Completed'
  const isSelectedStudentMarkedEvaluated = canMarkSelectedStudentEvaluated && Boolean(selectedStudentStatusRecord.markedEvaluated)
  const presentEvaluationRows = useMemo(() => normalizedRows.filter((row) => !row.isAbsent), [normalizedRows])
  const nextEvaluationStudent = nextPendingEvaluationStudent(presentEvaluationRows, selectedStudent?.id)
  const completedPresentEvaluations = presentEvaluationRows.filter((row) => row.markedEvaluated && row.evalStatus === 'Completed').length
  const totalPresentEvaluations = presentEvaluationRows.length
  const studentDrawerRows = useMemo(() => {
    const query = studentDrawerSearch.trim().toLowerCase()
    if (!query) return presentEvaluationRows

    return presentEvaluationRows.filter((row) => (
      String(row.name ?? '').toLowerCase().includes(query)
      || String(row.id ?? '').toLowerCase().includes(query)
      || String(row.evalStatus ?? '').toLowerCase().includes(query)
    ))
  }, [presentEvaluationRows, studentDrawerSearch])

  const reviewAttempt = readStoredAttempt(assessment, resultStudent)
  const mcqResponsesAvailable = !isOffline && (assessment?.setup?.mcqDisplayType || assessment?.mcqDisplayType || 'Answer Input') === 'Answer Input'
  const descriptiveResponsesAvailable = !isOffline && descriptiveInputEnabled(assessment)
  const descriptiveCounts = submittedDescriptiveCounts(descriptiveQuestions, reviewAttempt)
  const reviewGroups = [
    ...mcqQuestions.map((question, index) => ({
      keys: [getQuestionKey(question, `mcq-${index + 1}`)],
      available: mcqResponsesAvailable && Boolean(reviewAttempt.isMcqSubmitted || reviewAttempt.isAssessmentSubmitted),
      answered: submittedOption(reviewAttempt, getOnlineMcqQuestionKey(question, index), getQuestionOptions(question).length) === null ? 0 : 1,
    })),
    ...descriptiveQuestions.map((question, index) => ({
      keys: getDescriptiveScoringItems(question, index, descriptiveInputEnabled(assessment)).map(item => item.key),
      available: descriptiveResponsesAvailable && Boolean(reviewAttempt.isDescriptiveSubmitted || reviewAttempt.isAssessmentSubmitted),
      answered: descriptiveCounts[index],
    })),
  ]
  const reviewProgress = evaluationProgress(reviewGroups, activeQuestionEvaluationState)
  const reviewComplete = reviewProgress.total > 0 && reviewProgress.evaluated === reviewProgress.total
  const selectedStudentDetails = resultStudent ? [
    ...(view === 'student' ? [
      { label: 'Questions', value: `${reviewProgress.total} total`, subValue: `${mcqQuestions.length} MCQ / ${descriptiveQuestions.length} descriptive`, icon: ClipboardList, tone: 'questions' },
      { label: 'Responses', value: `${reviewProgress.answered} answered / ${reviewProgress.partial} partial`, subValue: `${reviewProgress.unanswered} unanswered / ${reviewProgress.unavailable} unavailable or not submitted`, icon: FileText, tone: 'descriptive' },
      { label: 'Evaluation', value: `${reviewProgress.evaluated} evaluated / ${reviewProgress.total - reviewProgress.evaluated} pending`, icon: ClipboardCheck, tone: 'questions' },
    ] : [{ label: 'Questions', value: `Attempted: ${formatTwoDigit(studentScoringSummary.attempted)} of ${formatTwoDigit(studentScoringSummary.total)}`, icon: ClipboardList, tone: 'questions' }]),
    { label: 'Marks', value: `Obtained: ${formatTwoDigit(studentScoringSummary.obtainedMarks)} of ${formatTwoDigit(studentScoringSummary.maxMarks)}`, icon: Award, tone: 'marks' },
    ...(shouldShowMcqObtained ? [{
      label: 'MCQ',
      badge: view === 'student' ? `${mcqQuestions.length} questions` : `${formatTwoDigit(mcqScoringSummary.attempted)} Out of ${formatTwoDigit(mcqScoringSummary.total)}`,
      tone: 'mcq',
      icon: ClipboardList,
      value: `${formatTwoDigit(mcqScoringSummary.obtainedMarks)} Marks`,
    }] : []),
    ...(shouldShowDescriptiveObtained ? [{
      label: 'Descriptive',
      badge: view === 'student' ? `${descriptiveQuestions.length} questions` : `${formatTwoDigit(descriptiveScoringSummary.attempted)} Out of ${formatTwoDigit(descriptiveScoringSummary.total)}`,
      tone: 'descriptive',
      icon: FileText,
      value: `${formatTwoDigit(descriptiveScoringSummary.obtainedMarks)} Marks`,
    }] : []),
    {
      label: 'Percentage',
      value: `${formatTwoDigit(studentPercentage)}%`,
      icon: Percent,
      tone: 'percentage',
    },
    ...(studentResultOutcome ? [{
      label: 'Threshold',
      value: view === 'student' && !reviewComplete ? 'Pending evaluation' : studentResultOutcome.resultLabel,
      icon: Check,
      tone: view === 'student' && !reviewComplete ? 'questions' : studentResultOutcome.achieved ? 'result-achieved' : 'result-not-achieved',
    }] : []),
  ] : []
  const studentResultSummaryItems = resultStudent ? [
    {
      label: 'Score',
      value: `${formatTwoDigit(studentScoringSummary.obtainedMarks)} / ${formatTwoDigit(studentScoringSummary.maxMarks)}`,
      helper: 'Marks obtained',
      icon: Award,
      tone: 'marks',
    },
    {
      label: 'Scored items',
      value: `${formatTwoDigit(studentScoringSummary.attempted)} / ${formatTwoDigit(studentScoringSummary.total)}`,
      helper: 'Attempted, including subquestions',
      icon: ClipboardList,
      tone: 'questions',
    },
    ...(shouldShowMcqObtained ? [{
      label: 'MCQ',
      value: `${formatTwoDigit(mcqScoringSummary.obtainedMarks)} Marks`,
      helper: `${formatTwoDigit(mcqScoringSummary.attempted)} of ${formatTwoDigit(mcqScoringSummary.total)} attempted`,
      icon: Check,
      tone: 'mcq',
    }] : []),
    ...(shouldShowDescriptiveObtained ? [{
      label: 'Descriptive',
      value: `${formatTwoDigit(descriptiveScoringSummary.obtainedMarks)} Marks`,
      helper: `${formatTwoDigit(descriptiveScoringSummary.attempted)} of ${formatTwoDigit(descriptiveScoringSummary.total)} attempted`,
      icon: FileText,
      tone: 'descriptive',
    }] : []),
  ] : []
  const overallAnalyticsDetails = [
    { label: 'Students', badge: `${formatTwoDigit(presentRows.length)} Present / ${formatTwoDigit(absentCount)} Absent`, value: `${formatTwoDigit(completedScoreRows.length)} Evaluated`, icon: Users, tone: 'students' },
    { label: 'Questions', badge: `${formatTwoDigit(questionSummary.mcqCount)} MCQ / ${formatTwoDigit(questionSummary.descriptiveCount)} Desc.`, value: `${formatTwoDigit(questionSummary.totalCount)} Total`, icon: ClipboardList, tone: 'questions' },
    { label: 'Average Marks', value: `${formatTwoDigit(completedObtainedMarks)} / ${formatTwoDigit(completedMaxMarks)}`, icon: Award, tone: 'marks' },
    { label: 'Average Percentage', value: `${formatTwoDigit(overallPercentage)}%`, icon: Percent, tone: 'percentage' },
  ]
  const detailItems = isOverallAnalyticsView ? overallAnalyticsDetails : selectedStudentDetails
  const renderMasteryRingChart = (series) => {
    const size = 260
    const center = size / 2
    const radius = 88
    const circumference = 2 * Math.PI * radius
    const gap = 4
    let offset = 0

    return (
      <div className="assessment-result-mastery-ring-card" onMouseLeave={() => setMasteryTooltip(null)}>
        <div className="assessment-result-mastery-ring-wrap">
          <svg className="assessment-result-mastery-ring" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Progress Based Mastery segmented chart">
            <circle cx={center} cy={center} r={radius} className="is-track" />
            {series.map((item) => {
              const safeValue = Math.max(0, Math.min(100, item.percentage))
              const segment = Math.max(0, (safeValue / 100) * circumference - gap)
              const currentOffset = offset
              offset += (safeValue / 100) * circumference
              return (
                <circle
                  key={item.label}
                  cx={center}
                  cy={center}
                  r={radius}
                  className="is-segment"
                  style={{
                    stroke: item.color,
                    strokeDasharray: `${segment} ${circumference}`,
                    strokeDashoffset: -currentOffset,
                  }}
                  onMouseEnter={() => setMasteryTooltip({ ...item, x: 50, y: 18 })}
                  onFocus={() => setMasteryTooltip({ ...item, x: 50, y: 18 })}
                  tabIndex={0}
                />
              )
            })}
          </svg>
          <span className="assessment-result-mastery-center">
            <strong>{studentPercentage}%</strong>
            <em>Your mastery</em>
          </span>
          {masteryTooltip ? (
            <span
              className="assessment-result-mastery-tooltip"
              style={{ left: `${masteryTooltip.x}%`, top: `${masteryTooltip.y}%` }}
              role="tooltip"
            >
              <strong>{masteryTooltip.label}</strong>
              <em>{masteryTooltip.percentage}% ({masteryTooltip.value} question{masteryTooltip.value === 1 ? '' : 's'})</em>
            </span>
          ) : null}
        </div>
        <div className="assessment-result-mastery-legend">
          {series.map((item) => (
            <button
              key={item.label}
              type="button"
              className="assessment-result-mastery-legend-row"
              onMouseEnter={() => setMasteryTooltip({ ...item, x: 50, y: 18 })}
              onFocus={() => setMasteryTooltip({ ...item, x: 50, y: 18 })}
              style={{ '--segment-color': item.color }}
            >
              <i style={{ background: item.color }} aria-hidden="true" />
              <span>{item.label}</span>
              <strong>{item.percentage}%</strong>
            </button>
          ))}
        </div>
      </div>
    )
  }

  const renderRadarChart = (series) => {
    const viewWidth = 360
    const viewHeight = 310
    const center = 150
    const radius = 98
    const axisCount = series.length || 1
    const buildPoints = (items, getValue) => items.map((item, index) => {
      const angle = (-90 + (360 / axisCount) * index) * (Math.PI / 180)
      const itemRadius = radius * ((Number(getValue(item)) || 0) / 100)
      return `${center + Math.cos(angle) * itemRadius},${center + Math.sin(angle) * itemRadius}`
    }).join(' ')
    const youPoints = buildPoints(series, (item) => item.percentage)
    const cohortPoints = buildPoints(series, (item) => item.cohortPercentage ?? Math.max(0, Math.min(100, Math.round((Number(item.percentage) || 0) * .65 + 32))))
    const visiblePoints = radarDisplayMode === 'cohort' ? cohortPoints : youPoints

    return (
      <div className="assessment-result-radar-wrap" onMouseLeave={() => setRadarTooltip(null)}>
        <svg className="assessment-result-radar" viewBox={`0 0 ${viewWidth} ${viewHeight}`} role="img" aria-label="Cognitive level radar chart">
          {[0.25, 0.5, 0.75, 1].map((scale) => (
            <polygon
              key={scale}
              points={series.map((_, index) => {
                const angle = (-90 + (360 / axisCount) * index) * (Math.PI / 180)
                return `${center + Math.cos(angle) * radius * scale},${center + Math.sin(angle) * radius * scale}`
              }).join(' ')}
              className="is-grid"
            />
          ))}
          {series.map((item, index) => {
            const angle = (-90 + (360 / axisCount) * index) * (Math.PI / 180)
            const labelRadius = radius + 38
            const rawLabelX = center + Math.cos(angle) * labelRadius
            const rawLabelY = center + Math.sin(angle) * labelRadius
            const labelX = Math.max(58, Math.min(viewWidth - 58, rawLabelX))
            const labelY = Math.max(28, Math.min(viewHeight - 42, rawLabelY))
            const anchor = 'middle'
            return (
              <g
                key={item.label}
                onMouseEnter={() => setRadarTooltip({
                  label: item.label,
                  percentage: item.percentage,
                  x: (labelX / viewWidth) * 100,
                  y: (labelY / viewHeight) * 100,
                })}
                onFocus={() => setRadarTooltip({
                  label: item.label,
                  percentage: item.percentage,
                  x: (labelX / viewWidth) * 100,
                  y: (labelY / viewHeight) * 100,
                })}
                tabIndex={0}
              >
                <line x1={center} y1={center} x2={center + Math.cos(angle) * radius} y2={center + Math.sin(angle) * radius} className="is-axis" />
                <text x={labelX} y={labelY} textAnchor={anchor} className="is-label">{item.label}</text>
                <text x={labelX} y={labelY + 16} textAnchor={anchor} className="is-value-label">{item.percentage}% - {item.value} Qus</text>
              </g>
            )
          })}
          <polygon points={cohortPoints} className="is-cohort" />
          <polygon points={visiblePoints} className="is-value" />
          {series.map((item, index) => {
            const angle = (-90 + (360 / axisCount) * index) * (Math.PI / 180)
            const itemRadius = radius * ((Number(radarDisplayMode === 'cohort' ? item.cohortPercentage : item.percentage) || 0) / 100)
            return (
              <circle
                key={`point-${item.label}`}
                cx={center + Math.cos(angle) * itemRadius}
                cy={center + Math.sin(angle) * itemRadius}
                r="4"
                className="is-point"
              />
            )
          })}
        </svg>
        <div className="assessment-result-radar-switch" role="tablist" aria-label="Radar comparison">
          <button type="button" className={radarDisplayMode === 'you' ? 'is-active' : ''} onClick={() => setRadarDisplayMode('you')}>You</button>
          <button type="button" className={radarDisplayMode === 'cohort' ? 'is-active' : ''} onClick={() => setRadarDisplayMode('cohort')}>Cohort avg</button>
        </div>
        {radarTooltip ? (
          <span
            className="assessment-result-radar-tooltip"
            style={{ left: `${radarTooltip.x}%`, top: `${radarTooltip.y}%` }}
            role="tooltip"
          >
            <strong>{radarTooltip.label}</strong>
            <em>{radarTooltip.percentage}%</em>
          </span>
        ) : null}
      </div>
    )
  }

  const renderFunctionRadialChart = (series) => {
    return (
      <div className="assessment-result-function-radial" onMouseLeave={() => setFunctionTooltip(null)}>
        <div className="assessment-result-function-bars">
          {series.map((item, index) => {
            const shortLabel = String.fromCharCode(65 + index)
            const rowTop = 9 + (index * 12)
            return (
              <button
                key={item.label}
                type="button"
                className="assessment-result-function-bar-item"
                style={{ '--function-color': item.color, '--function-value': `${item.percentage}%` }}
                onMouseEnter={() => setFunctionTooltip({ ...item, shortLabel, x: 52, y: Math.min(88, rowTop) })}
                onFocus={() => setFunctionTooltip({ ...item, shortLabel, x: 52, y: Math.min(88, rowTop) })}
              >
                <span className="assessment-result-function-bar-label">
                  <i aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                <span className="assessment-result-function-bar-metric">
                  <small>{item.value} question{item.value === 1 ? '' : 's'}</small>
                  <p><b /></p>
                  <strong>{item.percentage}%</strong>
                </span>
              </button>
            )
          })}
        </div>
        {functionTooltip ? (
          <span
            className="assessment-result-function-tooltip"
            style={{ left: `${functionTooltip.x}%`, top: `${functionTooltip.y}%` }}
            role="tooltip"
          >
            <strong>{functionTooltip.shortLabel}. {functionTooltip.label}</strong>
            <em>{functionTooltip.percentage}% ({functionTooltip.value} question{functionTooltip.value === 1 ? '' : 's'})</em>
          </span>
        ) : null}
      </div>
    )
  }

  const renderSkillBars = (series) => {
    const visibleSeries = series.slice(0, 5)
    const average = visibleSeries.length
      ? Math.round(visibleSeries.reduce((total, item) => total + (Number(item.percentage) || 0), 0) / visibleSeries.length)
      : 0

    return (
    <div className="assessment-result-skill-line-chart" onMouseLeave={() => setSkillTooltip(null)}>
      <span className="assessment-result-skill-average">{formatTwoDigit(average)}% avg</span>
      <svg viewBox="0 0 820 280" role="img" aria-label="Skill focus category line chart">
        {[100, 80, 60, 40, 20, 0].map((value, index) => {
          const y = 28 + (index * 40)
          return (
            <g key={value}>
              <text x="36" y={y + 4} className="is-y-label">{value}%</text>
              <line x1="74" x2="786" y1={y} y2={y} className="is-gridline" />
            </g>
          )
        })}
        <polyline
          className="is-skill-line"
          points={visibleSeries.map((item, index) => {
            const x = 74 + (index * (712 / Math.max(1, visibleSeries.length - 1)))
            const y = 228 - ((Number(item.percentage) || 0) * 2)
            return `${x},${y}`
          }).join(' ')}
        />
        {visibleSeries.map((item, index) => {
          const x = 74 + (index * (712 / Math.max(1, visibleSeries.length - 1)))
          const y = 228 - ((Number(item.percentage) || 0) * 2)
          const shortLabel = item.label.length > 14 ? `${item.label.slice(0, 13)}...` : item.label
          return (
            <g
              key={item.label}
              className="is-skill-point"
              tabIndex={0}
              onMouseEnter={() => setSkillTooltip({ ...item, x: (x / 820) * 100, y: Math.max(9, (y / 280) * 100) })}
              onFocus={() => setSkillTooltip({ ...item, x: (x / 820) * 100, y: Math.max(9, (y / 280) * 100) })}
            >
              <circle cx={x} cy={y} r="5" />
              <text x={x} y="258" textAnchor="middle" className="is-x-label">{shortLabel}</text>
              <text x={x} y="276" textAnchor="middle" className="is-x-value">{item.percentage}% - {item.value} Qus</text>
            </g>
          )
        })}
      </svg>
      {skillTooltip ? (
        <span
          className="assessment-result-skill-tooltip"
          style={{ left: `${skillTooltip.x}%`, top: `${skillTooltip.y}%` }}
          role="tooltip"
        >
          <strong>{skillTooltip.label}</strong>
          <em>{skillTooltip.percentage}% ({skillTooltip.value} question{skillTooltip.value === 1 ? '' : 's'})</em>
        </span>
      ) : null}
    </div>
    )
  }

  const renderStudentResultQuestionAnalytics = () => {
    const rows = assessmentQuestions.map((question, index) => {
      const isDescriptive = isDescriptiveQuestionType(question?.type)
      const resultMeta = getStudentQuestionResultMeta(question, index)
      const { questionKey, maxMarks } = resultMeta
      const overallStats = overallQuestionStats[questionKey] || {}
      const classAverageMarks = Number.isFinite(overallStats.averageMarks) ? overallStats.averageMarks : resultMeta.obtainedMarks
      const classAveragePercentage = overallStats.averagePercentage ?? (maxMarks ? Math.round((classAverageMarks / maxMarks) * 100) : 0)
      const loaCount = overallStats.loaCount ?? (resultMeta.thresholdAchieved ? 1 : 0)
      const evaluatedCount = overallStats.evaluatedCount || 1
      const loaPercentage = evaluatedCount ? Math.round((loaCount / evaluatedCount) * 100) : 0
      const thinkingValue = getTagValues(question?.thinkingLevel).join(', ') || 'LoT'
      const competency = getTagValues(question?.competencies?.length ? question.competencies : question?.competency).join(', ')

      return {
        id: questionKey,
        order: index + 1,
        title: getQuestionText(question),
        competency: competency || `Competency ${index + 1}`,
        typeLabel: isDescriptive ? getSummaryTypeLabel(question?.type) : 'MCQ',
        thinking: thinkingValue,
        maxMarks,
        classAverageMarks,
        classAveragePercentage,
        loaCount,
        evaluatedCount,
        loaPercentage,
        attained: resultMeta.thresholdAchieved,
      }
    })

    return (
      <section className="assessment-student-question-area is-question-analytics" aria-label="Question-level analysis">
        <div className="assessment-student-result-section-head">
          <div>
            <span>Question-level analysis</span>
            <h3>Question-level analysis</h3>
            <p>Class average and level of attainment for every question</p>
          </div>
          <p>{formatTwoDigit(rows.length)} questions</p>
        </div>
        <div className="assessment-result-question-table-wrap">
          <table className="assessment-result-question-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Question and competency</th>
                <th>Type</th>
                <th>Thinking</th>
                <th>Max marks</th>
                <th>Class avg</th>
                <th>LOA</th>
                <th>Attainment</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="is-order">{String(row.order).padStart(2, '0')}</td>
                  <td className="is-question">
                    <strong>{row.title}</strong>
                    <small>{row.competency}</small>
                  </td>
                  <td><span className="assessment-result-question-badge">{row.typeLabel}</span></td>
                  <td><span className={`assessment-result-question-badge ${/hot|higher/i.test(row.thinking) ? 'is-hot' : 'is-lot'}`}>{row.thinking}</span></td>
                  <td className="is-max"><strong>{formatTwoDigit(row.maxMarks)}</strong><small>Marks</small></td>
                  <td className="is-stat"><strong>{formatDecimal(row.classAverageMarks)} / {formatTwoDigit(row.maxMarks)}</strong><small>{formatTwoDigit(row.classAveragePercentage)}% class average</small></td>
                  <td className="is-stat is-loa"><strong>{formatTwoDigit(row.loaCount)} / {formatTwoDigit(row.evaluatedCount)}</strong><small>{formatTwoDigit(row.loaPercentage)}% attained</small></td>
                  <td><span className={`assessment-result-attainment-pill ${row.attained ? 'is-attained' : 'is-not-attained'}`}>{row.attained ? 'Attained' : 'Not attained'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    )
  }

  const renderOverallAttainmentTabs = () => {
    if (!isOverallAnalyticsView) return null
    const activeTab = overallAttainmentTabs.find((tab) => tab.key === overallAnalyticsTab) || overallAttainmentTabs[0]

    return (
      <section className="assessment-overall-attainment-panel" aria-label="Overall level of attainment">
        <div className="assessment-overall-attainment-toolbar">
          <div className="assessment-overall-attainment-tabs" role="tablist" aria-label="Attainment category">
            {overallAttainmentTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                className={overallAnalyticsTab === tab.key ? 'is-active' : ''}
                onClick={() => setOverallAnalyticsTab(tab.key)}
                aria-selected={overallAnalyticsTab === tab.key}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="assessment-overall-attainment-level">Level Of Attainment - 5</span>
        </div>

        <div className="assessment-overall-attainment-table-wrap">
          <table className="assessment-overall-attainment-table">
            <thead>
              <tr>
                <th>{activeTab.column}</th>
                <th>Level of Attainment</th>
                <th>Attained/Not Attained</th>
              </tr>
            </thead>
            <tbody>
              {overallAttainmentRows.length ? overallAttainmentRows.map((row) => (
                <tr key={`${overallAnalyticsTab}-${row.name}`}>
                  <td>
                    <span className={`assessment-overall-attainment-name ${row.attained ? '' : 'is-not-attained'}`}>
                      <Info size={11} strokeWidth={2.4} />
                      {row.name}
                    </span>
                  </td>
                  <td>{row.level}</td>
                  <td>
                    <span className={`assessment-overall-attainment-status ${row.attained ? 'is-attained' : 'is-not-attained'}`}>
                      {row.attained ? 'Attained' : 'Not Attained'}
                    </span>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan="3">No attainment data available</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    )
  }

  const renderThinkingDashboard = (series) => {
    const thinkingItems = Array.isArray(series) ? series : []
    const defaultFocus = thinkingItems.reduce((leading, item) => (
      Number(item.percentage) > Number(leading?.percentage) ? item : leading
    ), thinkingItems[0] || { label: 'HoT - Higher Order Thinking', percentage: 0, value: 0 })
    const focus = thinkingItems.find((item) => item.label === activeThinkingLabel) || defaultFocus
    const percentage = Math.max(0, Math.min(100, Number(focus?.percentage) || 0))
    const isHotFocus = /hot|higher/i.test(focus?.label || '')
    // The needle starts at LoT (left), passes through the balanced midpoint,
    // and ends at HoT (right). Rotating around the SVG centre keeps it aligned
    // at every percentage without overlapping the readout.
    const needleAngle = -90 + (percentage * 1.8)

    return (
      <div className={`assessment-result-thinking-dashboard ${isHotFocus ? 'is-hot-focus' : 'is-lot-focus'}`}>
        <div className="assessment-result-thinking-gauge" aria-label={`${focus.label}: ${percentage}%`}>
          <span className="assessment-result-thinking-axis-label is-balanced">Balanced</span>
          <span className="assessment-result-thinking-axis-label is-lot">LoT</span>
          <span className="assessment-result-thinking-axis-label is-hot">HoT</span>
          <svg viewBox="0 0 360 250" role="img" aria-hidden="true">
            <path className="assessment-result-thinking-track" d="M 52 188 A 128 128 0 0 1 308 188" pathLength="100" />
            <path
              className="assessment-result-thinking-value"
              d="M 52 188 A 128 128 0 0 1 308 188"
              pathLength="100"
              style={{ '--thinking-progress': percentage }}
            />
            <g className="assessment-result-thinking-needle-group" transform={`rotate(${needleAngle} 180 188)`}>
              <line className="assessment-result-thinking-needle" x1="180" y1="188" x2="180" y2="104" />
            </g>
            <circle className="assessment-result-thinking-needle-hub" cx="180" cy="188" r="11" />
            <circle className="assessment-result-thinking-needle-core" cx="180" cy="188" r="4" />
          </svg>
          <div className="assessment-result-thinking-readout">
            <em>Current thinking focus</em>
            <strong className="mono">{percentage}%</strong>
          </div>
        </div>
        <div className="assessment-result-thinking-kpis" aria-label="Thinking level breakdown">
          {thinkingItems.map((item) => {
            const isHot = /hot|higher/i.test(item.label)
            const selected = item.label === focus.label
            return (
              <button
                key={item.label}
                type="button"
                className={`${isHot ? 'is-hot' : 'is-lot'} ${selected ? 'is-focus' : ''}`}
                onClick={() => setActiveThinkingLabel(item.label)}
                aria-pressed={selected}
              >
                <span className="assessment-result-thinking-kpi-head">
                  <i aria-hidden="true" />
                  <strong>{item.label}</strong>
                  <b className="mono">{item.percentage}%</b>
                </span>
                <em>{item.value} question{Number(item.value) === 1 ? '' : 's'}</em>
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  const renderQuestionTagPerformance = () => {
    if (!isReadOnlyQuestionView) return null
    const analyticsSource = isStudentResultView ? studentResultTagAnalytics : resultTagAnalytics
    const categorySeries = analyticsSource.questionCategory
    const thinkingSeries = analyticsSource.thinkingLevel

    return (
      <section className="assessment-result-tag-analytics" aria-label="Question tags performance">
        <div className="assessment-result-tag-analytics-head">
          <div>
            <span>Learning analytics</span>
            <h3>Performance by learning dimension</h3>
          </div>
          <p>{formatTwoDigit(assessmentQuestions.length)} questions analysed</p>
        </div>
        <div className="assessment-result-chart-grid">
          <article className="assessment-result-chart-card is-category is-mastery">
            <header className="assessment-result-chart-card-head">
              <i aria-hidden="true"><Award size={18} strokeWidth={2.1} /></i>
              <div>
                <h4>Progress Based Mastery</h4>
                <p>Question distribution by mastery category</p>
              </div>
            </header>
            {renderMasteryRingChart(categorySeries)}
          </article>

          <article className="assessment-result-chart-card is-cognitive">
            <header className="assessment-result-chart-card-head">
              <i aria-hidden="true"><GraduationCap size={18} strokeWidth={2.1} /></i>
              <div>
                <h4>Cognitive Levels - Bloom's Taxonomy</h4>
                <p>Coverage across Bloom's cognitive levels</p>
              </div>
            </header>
            {renderRadarChart(analyticsSource.cognitiveLevel)}
          </article>

          <article className="assessment-result-chart-card is-thinking">
            <header className="assessment-result-chart-card-head">
              <i aria-hidden="true"><TrendingUp size={18} strokeWidth={2.1} /></i>
              <div>
                <h4>Thinking Level</h4>
                <p>Higher and lower order thinking balance</p>
              </div>
            </header>
            {renderThinkingDashboard(thinkingSeries)}
          </article>

          <article className="assessment-result-chart-card is-function">
            <header className="assessment-result-chart-card-head">
              <i aria-hidden="true"><ClipboardCheck size={18} strokeWidth={2.1} /></i>
              <div>
                <h4>Cognitive Function</h4>
                <p>Mental processes represented by the questions</p>
              </div>
            </header>
            {renderFunctionRadialChart(analyticsSource.cognitiveFunction)}
          </article>

          <article className="assessment-result-chart-card is-full is-skill">
            <header className="assessment-result-chart-card-head">
              <i aria-hidden="true"><Goal size={18} strokeWidth={2.1} /></i>
              <div>
                <h4>Skill Focus Categories</h4>
                <p>Clinical and professional skill coverage</p>
              </div>
            </header>
            {renderSkillBars(analyticsSource.skillFocus)}
          </article>
        </div>
      </section>
    )
  }

  const renderStudentResultQuestionGrid = () => {
    const renderCompactQuestion = (question, questionIndex, sectionKey) => {
      const isDescriptive = isDescriptiveQuestionType(question?.type)
      const baseKey = getQuestionKey(question, `${sectionKey}-${questionIndex}`)
      const displayNumber = questionDisplayNumbers[baseKey] || questionIndex + 1
      const resultMeta = getStudentQuestionResultMeta(question, displayNumber - 1)
      const detailKey = resultMeta.questionKey || baseKey
      const isExpanded = (isDescriptive ? expandedDescriptiveAnswerKeys[detailKey] : expandedMcqQuestions[detailKey]) ?? true
      const toggleDetails = () => {
        if (isDescriptive) {
          setExpandedDescriptiveAnswerKeys((current) => ({ ...current, [detailKey]: !(current[detailKey] ?? true) }))
          return
        }
        setExpandedMcqQuestions((current) => ({ ...current, [detailKey]: !(current[detailKey] ?? true) }))
      }

      return (
        <article key={detailKey} className={`single-question-review-row ${resultMeta.isCorrect ? 'is-correct' : resultMeta.status === 'Incorrect' ? 'is-incorrect' : 'is-neutral'}`}>
          <button type="button" className="single-question-review-main" onClick={toggleDetails} aria-expanded={isExpanded}>
            <span className="single-question-review-number">{String(displayNumber).padStart(2, '0')}</span>
            <span className="single-question-review-title">
              <strong>{getQuestionText(question, `${isDescriptive ? 'Descriptive' : 'MCQ'} question ${displayNumber}`)}</strong>
              <small>{isDescriptive ? getSummaryTypeLabel(question?.type) : 'MCQ'} / Max mark {formatTwoDigit(resultMeta.maxMarks)}</small>
            </span>
            <span className="single-question-review-score mono">{formatDecimal(resultMeta.obtainedMarks)} / {formatTwoDigit(resultMeta.maxMarks)}</span>
            <span className={`single-question-review-status ${resultMeta.isCorrect ? 'is-correct' : resultMeta.status === 'Incorrect' ? 'is-incorrect' : 'is-neutral'}`}>{resultMeta.status}</span>
            <span className={`single-question-review-threshold ${resultMeta.thresholdAchieved ? 'is-achieved' : 'is-not-achieved'}`}>{resultMeta.status === 'Pending' ? 'Pending' : resultMeta.thresholdAchieved ? 'Threshold met' : 'Below threshold'}</span>
            <ChevronDown size={16} strokeWidth={2.4} className={isExpanded ? 'is-open' : ''} />
          </button>
          {isExpanded ? (
            <div className="single-question-review-detail">
              {isDescriptive && descriptiveInputEnabled(assessment) && (() => {
                const attempt = readStoredAttempt(assessment, resultStudent)
                const responses = normalizeDescriptiveResponses(descriptiveQuestions, attempt.descriptiveAnswers)
                return descriptiveResponseItems(question, descriptiveQuestions.indexOf(question)).map((item, index) => {
                  const maximum = getQuestionMarksTotal(item.item)
                  const meta = getDescriptiveResultMeta(item.item, item.key, maximum)
                  return <div className="single-result-response-part" key={item.key}>
                    <div className="single-result-response-part-head">
                      <strong>{descriptiveSections(question).length ? `${String.fromCharCode(97 + index)}. ${getQuestionText(item.item)}` : 'Your answer'}</strong>
                      <span className="mono">{formatDecimal(meta.obtainedMarks)} / {maximum}</span>
                      <span className={`single-question-review-status ${meta.thresholdAchieved ? 'is-correct' : 'is-incorrect'}`}>{studentQuestionStatus([activeQuestionEvaluationState[item.key]], meta.obtainedMarks, maximum)} ? {meta.thresholdAchieved ? 'Threshold met' : 'Below threshold'}</span>
                    </div>
                    <SubmittedDescriptiveAnswer answer={responses[item.key]} submitted={attempt.isDescriptiveSubmitted || attempt.isAssessmentSubmitted} label="Student answer" />
                    {getAnswerKeyText(item.item) && <div className="single-result-response-key">{renderDescriptiveAnswerKeyContent(item.item)}</div>}
                    <DescriptiveEvaluationReport assessment={assessment} result={activeQuestionEvaluationState[item.key]} answer={responses[item.key]} question={item.item} maxMarks={maximum} />
                  </div>
                })
              })()}
              {isDescriptive ? (!descriptiveInputEnabled(assessment) && renderDescriptiveAnswerKeyContent(question)) : (
                <>
                  {renderMcqOptions(question, submittedOption(readStoredAttempt(assessment, resultStudent), getOnlineMcqQuestionKey(question, mcqQuestions.indexOf(question)), getQuestionOptions(question).length))}
                  {renderMcqAnswerKeyOnly(question)}
                </>
              )}
            </div>
          ) : null}
        </article>
      )
    }

    return (
      <section className="single-result-question-grid is-compact-review" aria-label="Question result grid">
        <div className="assessment-student-result-section-head">
          <div>
            <span>Question review</span>
          </div>
          <p>{formatTwoDigit(assessmentQuestions.length)} questions</p>
        </div>
        {previewSectionGroups.length ? (
          previewSectionGroups.map((section, sectionIndex) => {
            const sectionLabel = ['I', 'II', 'III', 'IV', 'V', 'VI'][sectionIndex] || `${sectionIndex + 1}`
            const isDescriptiveSection = section.questions.some((question) => isDescriptiveQuestionType(question?.type))
            const isSectionCollapsed = collapsedQuestionSections[section.key] ?? false

            return (
              <section key={section.key} className={`single-question-review-section ${isDescriptiveSection ? 'is-descriptive' : 'is-mcq'}`} aria-label={section.title}>
                <header>
                  <button type="button" onClick={() => toggleQuestionSection(section.key)} aria-expanded={!isSectionCollapsed}>
                    <span>{sectionLabel}. {section.title}</span>
                    <em>{formatTwoDigit(section.questions.length)} questions / {formatTwoDigit(section.marks)} marks</em>
                    {isSectionCollapsed ? <ChevronDown size={16} strokeWidth={2.5} /> : <ChevronUp size={16} strokeWidth={2.5} />}
                  </button>
                </header>
                {!isSectionCollapsed ? (
                  <div className="single-question-review-list">
                    <div className="single-question-review-columns" aria-hidden="true">
                      <span>#</span>
                      <span>Question</span>
                      <span>Score</span>
                      <span>Status</span>
                      <span>Threshold</span>
                      <span />
                    </div>
                    {section.questions.map((question, questionIndex) => renderCompactQuestion(question, questionIndex, section.key))}
                  </div>
                ) : null}
              </section>
            )
          })
        ) : (
          <div className="assessment-student-evaluation-empty">
            <AlertCircle size={26} strokeWidth={2.3} />
            <strong>No questions found for this assessment</strong>
            <p>Attach MCQ or descriptive questions to this exam before reviewing the result.</p>
          </div>
        )}
      </section>
    )
  }

  const renderSingleStudentLearningAnalytics = () => {
    return (
      <section className="single-student-learning" aria-label="Assessment question coverage">
        <AssessmentAnalyticsGraphGrid
          tagAnalytics={studentResultTagAnalytics}
          coverage
          showCategoryCoverage
          bloomThresholds={thresholdConfig.bloomsThresholds}
          swapFunctionSkillVisuals
        />
      </section>
    )
  }

  useEffect(() => {
    const refreshResults = () => {
      const rows = readStorageObject(ASSESSMENT_PUBLISHED_STORAGE_KEY)
      const latest = Array.isArray(rows) ? rows.find(row => getAssessmentControlId(row) === getAssessmentControlId(assessment)) : null
      if (latest) setAssessment(current => JSON.stringify(current) === JSON.stringify(latest) ? current : latest)
      const currentAssessment = latest || assessment
      setStudentEvaluationStatuses(readStorageObject(getStudentEvaluationStatusStorageKey(currentAssessment)))
      setStudentSessions(readStorageObject(STUDENT_EXAM_SESSION_KEY))
      setSubmissionStatuses(readStorageObject(STUDENT_EXAM_SUBMISSION_STATUS_KEY))
      if (selectedStudent) setQuestionEvaluationState(readStorageObject(getStudentQuestionEvaluationStorageKey(currentAssessment, selectedStudent)))
    }
    const onStorage = () => refreshResults()
    window.addEventListener(RESULT_RELEASE_EVENT, refreshResults)
    window.addEventListener('storage', onStorage)
    // Reconciliation may finish before this page subscribes; always read persisted completion on entry.
    refreshResults()
    const timer = window.setInterval(refreshResults, 1000)
    return () => { window.clearInterval(timer); window.removeEventListener(RESULT_RELEASE_EVENT, refreshResults); window.removeEventListener('storage', onStorage) }
  }, [assessment, selectedStudent])

  useEffect(() => {
    const syncStudentSessions = () => setStudentSessions(readStorageObject(STUDENT_EXAM_SESSION_KEY))
    const syncSubmissionStatuses = () => setSubmissionStatuses(readStorageObject(STUDENT_EXAM_SUBMISSION_STATUS_KEY))

    const handleStorage = (event) => {
      if (event.key === STUDENT_EXAM_SESSION_KEY) syncStudentSessions()
      if (event.key === STUDENT_EXAM_SUBMISSION_STATUS_KEY) syncSubmissionStatuses()
    }

    window.addEventListener('storage', handleStorage)
    window.addEventListener(STUDENT_EXAM_SESSION_EVENT, syncStudentSessions)
    window.addEventListener(STUDENT_EXAM_SUBMISSION_STATUS_EVENT, syncSubmissionStatuses)

    return () => {
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener(STUDENT_EXAM_SESSION_EVENT, syncStudentSessions)
      window.removeEventListener(STUDENT_EXAM_SUBMISSION_STATUS_EVENT, syncSubmissionStatuses)
    }
  }, [])

  useEffect(() => {
    setCurrentPage(1)
  }, [attendanceFilter, statusFilter, studentSearch])

  useEffect(() => {
    if (!isEvaluationFilterOpen) return undefined

    const closeFilters = (event) => {
      if (!event.target?.closest?.('.assessment-evaluation-filter-menu-wrap')) {
        setIsEvaluationFilterOpen(false)
      }
    }

    document.addEventListener('pointerdown', closeFilters)
    return () => document.removeEventListener('pointerdown', closeFilters)
  }, [isEvaluationFilterOpen])

  useEffect(() => {
    setCurrentPage((page) => Math.min(page, totalPages))
  }, [totalPages])

  useEffect(() => {
    const storedQuestionState = readStorageObject(getStudentQuestionEvaluationStorageKey(assessment, selectedStudent))
    setQuestionEvaluationState(Object.keys(storedQuestionState).length ? storedQuestionState : isOfflineAssessment(assessment) ? selectedStudent?.mockEvaluationState || {} : {})
  }, [assessment, selectedStudent])

  useEffect(() => {
    if (isStudentResultView || !isStudentEvaluationView || selectedStudent || !presentEvaluationRows.length) return
    openStudentEvaluation(presentEvaluationRows[0])
  }, [isStudentEvaluationView, isStudentResultView, presentEvaluationRows, selectedStudent])

  useEffect(() => {
    if (!selectedStudent) return
    if (isMyAssessmentStudentResult) return
    const matchedRow = normalizedRows.find((row) => row.id === selectedStudent.id)
    const isAbsentSelected = matchedRow ? matchedRow.isAbsent : normalizeEvaluationAttendance(selectedStudent.attendance || selectedStudent.attendanceStatus) === 'A'
    if (!isAbsentSelected) return

    window.sessionStorage.removeItem(ASSESSMENT_EVALUATION_STUDENT_KEY)
    setSelectedStudent(null)
    onAlert?.({ tone: 'warning', message: 'Absent student cannot be evaluated.' })
    onNavigate?.(APP_PAGES.ASSESSMENT_EVALUATION)
  }, [isMyAssessmentStudentResult, normalizedRows, onAlert, onNavigate, selectedStudent])

  useEffect(() => {
    if (isStudentResultView || isEvaluationLocked) return
    if (!selectedStudent) return
    const studentId = selectedStudent.id
    const nextStatus = selectedStudentEvaluationStatus

    const currentRecord = studentEvaluationStatuses[studentId] || {}
    const nextMarkedEvaluated = nextStatus === 'Completed' ? Boolean(currentRecord.markedEvaluated) : false
    if (currentRecord.status === nextStatus && Boolean(currentRecord.markedEvaluated) === nextMarkedEvaluated && selectedStudent.evaluationStatus === nextStatus) return
    const nextStatuses = { ...studentEvaluationStatuses, [studentId]: { ...currentRecord, status: nextStatus, markedEvaluated: nextMarkedEvaluated, updatedAt: new Date().toISOString() } }
    const nextStudent = { ...selectedStudent, evaluationStatus: nextStatus }
    try {
      saveEvaluationTransaction([
        { storage: window.localStorage, key: getStudentEvaluationStatusStorageKey(assessment), value: nextStatuses },
        { storage: window.sessionStorage, key: ASSESSMENT_EVALUATION_STUDENT_KEY, value: nextStudent },
      ])
    } catch {
      onAlert?.({ tone: 'warning', message: 'Evaluation status could not be saved. Please retry.' })
      return
    }
    setStudentEvaluationStatuses(nextStatuses)
    if (selectedStudent.evaluationStatus !== nextStatus) setSelectedStudent(nextStudent)
  }, [assessment, isStudentResultView, isEvaluationLocked, onAlert, selectedStudent, selectedStudentEvaluationStatus, studentEvaluationStatuses])

  useEffect(() => {
    if (isStudentResultView || isEvaluationLocked) return
    if (!selectedStudent || isOffline || !mcqQuestions.length) return
    const automation = getAssessmentAutomation(assessment?.setup || assessment || {}, { hasMcq: true, hasDescriptive: false })
    if (!automation.rows[0].evaluation) return
    const attempt = readStoredAttempt(assessment, selectedStudent)
    if (!attempt.isMcqSubmitted && !attempt.isAssessmentSubmitted) return
    const answers = attempt?.answers || {}
    if (!answers || typeof answers !== 'object') return

    const autoResults = {}
    mcqQuestions.forEach((question, index) => {
      const questionKey = getQuestionKey(question, `mcq-${index + 1}`)
      if (questionEvaluationState[questionKey]) return

      const storedAnswer = answers[getOnlineMcqQuestionKey(question, index)]
      if (storedAnswer === null || storedAnswer === undefined || storedAnswer === '') return
      const selectedOptionIndex = Number(storedAnswer)
      if (!Number.isInteger(selectedOptionIndex)) return

      const correctIndexes = getCorrectOptionIndexes(question)
      const maxMarks = getQuestionMarksTotal(question) || 1
      autoResults[questionKey] = correctIndexes.includes(selectedOptionIndex)
        ? { status: 'correct', marks: maxMarks, autoEvaluated: true }
        : { status: 'wrong', marks: 0, autoEvaluated: true }
    })

    if (!Object.keys(autoResults).length) return
    saveQuestionEvaluationState((current) => ({ ...autoResults, ...current }))
  }, [assessment, selectedStudent, isOffline, assessmentQuestions, questionEvaluationState, isStudentResultView, isEvaluationLocked])

  if (isMyAssessmentStudentResult) {
    const result = getStudentReleasedResult(assessment, selectedStudent?.id)
    const manuallyPublished = !assessment?.automatedResultRelease && [assessment?.resultStatus, assessment?.evaluationStatus].some(status => status === 'Published')
    if (result?.status !== 'published' && !manuallyPublished) return <section className="assessment-create-placeholder" role="status">
      <h2>Result Not Ready</h2><p>Your result will appear after evaluation and publication.</p>
      <button type="button" className="tool-btn green" onClick={() => onNavigate?.(APP_PAGES.MY_ASSESSMENT)}>Back to My Assessments</button>
    </section>
  }

  if (isOverallAnalyticsView) {
    const eligibleStates = normalizedRows.filter(row => !row.isAbsent).map(row => readStorageObject(getStudentQuestionEvaluationStorageKey(assessment, row)))
    const unitsFor = (question, index) => {
      if (isDescriptiveQuestionType(question?.type) && descriptiveInputEnabled(assessment)) {
        return descriptiveResponseItems(question, descriptiveQuestions.indexOf(question)).map(({ key, item }) => ({ key, maxMarks: getQuestionMarksTotal(item) || parseMarksValue(item.marks) }))
      }
      return getQuestionStatKeys(question, index).map(key => ({ key, maxMarks: overallQuestionStats[key]?.maxMarks ?? getQuestionMarksTotal(question) }))
    }
    const questionSections = previewSectionGroups.map((section, sectionIndex) => {
      const units = section.questions.flatMap(unitsFor)
      const cohort = eligibleStates.filter(state => getEvaluatedScores(units, [state]).length)
      const questions = section.questions.map((question, index) => {
        const questionUnits = unitsFor(question, index)
        const scores = getEvaluatedScores(questionUnits, cohort)
        const summary = getSectionScoreSummary(questionUnits, cohort)
        const marks = questionUnits.reduce((total, unit) => total + unit.maxMarks, 0)
        const loaCount = scores.filter(score => marks > 0 && score >= marks * getQuestionThresholdPercent(question) / 100).length
        return {
          id: getQuestionKey(question, `overall-${sectionIndex}-${index}`), title: getQuestionText(question),
          typeLabel: isDescriptiveQuestionType(question.type) ? getSummaryTypeLabel(question.type) : 'MCQ',
          competency: getTagValues(question.competencies?.length ? question.competencies : question.competency).join(', '),
          thinking: getTagValues(question.thinkingLevel).join(', '), marks,
          classAverageMarks: summary.averageMarks,
          classAveragePercentage: summary.averageMarks !== null && marks ? Math.round(summary.averageMarks / marks * 100) : null,
          evaluatedCount: scores.length, loaCount, loaPercentage: scores.length ? Math.round(loaCount / scores.length * 100) : null,
        }
      })
      return { key: section.key || String(sectionIndex), title: section.title, questions,
        totalMarks: units.reduce((sum, unit) => sum + unit.maxMarks, 0), ...getSectionScoreSummary(units, eligibleStates) }
    })
    const overallDashboardQuestions = questionSections.flatMap(section => section.questions)
    const attainmentByTab = Object.fromEntries(overallAttainmentTabs.map(tab => {
      const groups = new Map()
      previewSectionGroups.forEach(section => section.questions.forEach((question, index) => {
        getOverallQuestionGroupValues(question, tab.key, index).forEach(name => groups.set(name, [...(groups.get(name) || []), ...unitsFor(question, index)]))
      }))
      return [tab.key, [...groups].map(([name, units]) => {
        const uniqueUnits = [...new Map(units.map(unit => [unit.key, unit])).values()]
        const summary = getSectionScoreSummary(uniqueUnits, eligibleStates)
        const maxMarks = uniqueUnits.reduce((sum, unit) => sum + unit.maxMarks, 0)
        const percentage = summary.averageMarks !== null && maxMarks ? Math.round(summary.averageMarks / maxMarks * 100) : null
        return { name, ...summary, maxMarks, percentage, level: getAnalyticsLevel(percentage, thresholdConfig.attainmentLevels) }
      })]
    }))
    const downloadAnalytics = async (format = 'excel') => {
      const report = [['Assessment', assessmentName], ['Student ID', 'Name', 'Status', 'Marks', 'Percentage'],
        ...normalizedRows.map(row => [row.id, row.name, row.evalStatus, row.evalStatus === 'Completed' ? row.obtainedMarks : null, row.evalStatus === 'Completed' ? row.percentage : null]),
        [], ['Section', 'Questions', 'Max marks', 'Class average', 'Average %', 'Evaluated students', 'Eligible students'],
        ...questionSections.map(section => [section.title, section.questions.length, section.totalMarks, section.averageMarks, section.averageMarks !== null && section.totalMarks ? Math.round(section.averageMarks / section.totalMarks * 100) : null, section.evaluatedCount, section.eligibleCount]),
        [], ['Section', 'Question', 'Type', 'Max marks', 'Class average', 'Average %', 'Students attained', 'Evaluated students', 'Attainment %'],
        ...questionSections.flatMap(section => section.questions.map(q => [section.title, q.title, q.typeLabel, q.marks, q.classAverageMarks, q.classAveragePercentage, q.evaluatedCount ? q.loaCount : null, q.evaluatedCount, q.loaPercentage])),
        [], ['Grouping', 'Name', 'Class average', 'Max marks', 'Percentage', 'Level', 'Evaluated students'],
        ...overallAttainmentTabs.flatMap(tab => attainmentByTab[tab.key].map(row => [tab.label, row.name, row.averageMarks, row.maxMarks, row.percentage, row.level, row.evaluatedCount]))]
      if (format === 'pdf') {
        const { downloadAssessmentReportPdf } = await import('../services/assessmentReportPdf')
        await downloadAssessmentReportPdf(report, assessmentName, ['Students', 'Section summary', 'Question analysis', 'Attainment'], 'analytics')
      } else {
        const { downloadAnalyticsWorkbook } = await import('../services/assessmentAnalyticsWorkbook')
        await downloadAnalyticsWorkbook(report, assessmentName)
      }
    }

    return (
      <AssessmentOverallAnalyticsDashboard
        assessmentName={assessmentName}
        academicYear={academicYear}
        examMode={examMode}
        examType={examType}
        examCategory={examCategory}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onExit={exitToEvaluationTab}
        onBack={backToStudentList}
        onDownload={downloadAnalytics}
        rows={normalizedRows}
        questionSummary={questionSummary}
        overallPercentage={overallPercentage}
        attainmentThreshold={attainmentThreshold}
        bloomThresholds={thresholdConfig.bloomsThresholds}
        tagAnalytics={resultTagAnalytics}
        attainmentTabs={overallAttainmentTabs}
        attainmentTab={overallAnalyticsTab}
        onAttainmentTabChange={setOverallAnalyticsTab}
        attainmentRows={attainmentByTab[overallAnalyticsTab]}
        questions={overallDashboardQuestions}
        questionSections={questionSections}
        onOpenStudent={(row) => openStudentResult(row, 'overall-analytics')}
      />
    )
  }

  if (isStudentResultView && (!resultStudent || normalizedRows.find(row => row.id === resultStudent.id)?.evalStatus !== 'Completed'
    || mcqScoringSummary.evaluated + descriptiveScoringSummary.evaluated !== studentScoringSummary.total || !studentScoringSummary.total)) {
    return <section className="assessment-create-placeholder" role="status">
      <h2>Result pending</h2><p>The completed result will be available after all scored items have been evaluated.</p>
      <button type="button" className="tool-btn green" onClick={backToStudentList}>Back</button>
    </section>
  }

  if (isStudentResultView && resultStudent) {
    return (
      <section className="single-student-result-workspace">
        <header className="single-student-topbar">
          <div className="single-student-topbar-inner">
            <div className="single-student-title">
              <button type="button" onClick={backToStudentList} aria-label="Back to student results" title="Back to student results">
                <ArrowLeft size={18} strokeWidth={2.3} />
              </button>
              <span className="single-student-logo" aria-hidden="true">
                {logoPreview ? <img src={logoPreview} alt={logoName} /> : <span>{String(assessmentName).charAt(0).toUpperCase()}</span>}
              </span>
              <div>
                <h1>{assessmentName}</h1>
                <p><strong>{examMode}</strong> / {headerSubtitle}</p>
              </div>
            </div>
            <div className="single-student-actions">
              <button type="button" className="is-icon" onClick={onToggleTheme} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
                {theme === 'dark' ? <Sun size={17} strokeWidth={2.3} /> : <Moon size={17} strokeWidth={2.3} />}
              </button>
              <button type="button" className="is-exit" onClick={exitToEvaluationTab}>
                <LogOut size={15} strokeWidth={2.4} />
                Exit
              </button>
            </div>
          </div>
        </header>

        <main className="single-student-shell">
          <section className={`single-result-hero is-compact ${studentResultOutcome?.achieved ? 'is-achieved' : 'is-not-achieved'}`}>
            <div className="single-student-person">
              <span>{String(resultStudent.name || 'S').charAt(0).toUpperCase()}</span>
              <div>
                <h2>{resultStudent.name}</h2>
                <p>
                  <small>{resultStudent.id}</small>
                  <small>{resultStudent.attendanceStatus || (resultStudent.attendance === 'P' ? 'Present' : 'Absent')}</small>
                  <strong>{resultStudent.evaluationStatus || resultStudent.evalStatus || selectedStudentEvaluationStatus}</strong>
                </p>
              </div>
            </div>

            <div className="single-result-outcome">
              <div>
                <span>Performance summary</span>
                <h3>{studentResultOutcome?.resultLabel || 'Result pending'}</h3>
                <p>{studentResultOutcome?.thresholdLabel || `Required threshold: ${formatTwoDigit(attainmentThreshold)}%`}</p>
              </div>
              <div className="single-student-score-strip" role="img" aria-label={`Overall score ${formatTwoDigit(studentPercentage)} percent`}>
                <span><strong>{formatTwoDigit(studentPercentage)}%</strong><em>Overall</em></span>
                <i aria-hidden="true"><b style={{ width: `${Math.max(0, Math.min(100, studentPercentage))}%` }} /></i>
              </div>
            </div>
            <div className="single-result-kpis">
              {studentResultSummaryItems.map((item) => (
                <article key={item.label} className={`is-${item.tone}`}>
                  <i aria-hidden="true"><item.icon size={16} strokeWidth={2.3} /></i>
                  <span>
                    <small>{item.label}</small>
                    <strong>{item.value}</strong>
                    <em>{item.helper}</em>
                  </span>
                </article>
              ))}
            </div>
            <button type="button" className="single-student-download" onClick={downloadStudentResultPdf} disabled={studentResultDownloading} aria-busy={studentResultDownloading} aria-label={studentResultDownloading ? "Preparing result PDF" : "Download student result PDF"} title="Download student result">
              <Download size={15} strokeWidth={2.4} />
            </button>
          </section>

          {renderSingleStudentLearningAnalytics()}
          {renderStudentResultQuestionGrid()}
        </main>
      </section>
    )
  }

  const renderEvaluationStudentHeader = () => (
          <div className={`assessment-student-evaluation-head ${isOverallAnalyticsView ? 'is-overall-analytics-head' : ''} ${!isReadOnlyQuestionView ? 'is-student-evaluation-head' : ''}`}>
            {isStudentResultView || view === 'student' ? null : shouldHideOverallAnalyticsBack ? (
              <span aria-hidden="true" />
            ) : (
              <button type="button" className="assessment-student-back-icon" onClick={backToStudentList} title="Back to Student List" aria-label="Back to Student List">
                <ArrowLeft size={18} strokeWidth={2.4} />
              </button>
            )}
            <div>
              <h2>{isOverallAnalyticsView ? 'Overall Analytics' : selectedStudent.name}</h2>
              {isOverallAnalyticsView ? null : (
                <p className="assessment-student-evaluation-subtitle">
                  <span>{selectedStudent.id}</span>
                  <span className="assessment-student-evaluation-divider">/</span>
                  <span>{(currentStudentRow || selectedStudent).attendance === 'P' ? 'Present' : 'Absent'}</span>
                  {view !== 'student' && <>
                    <span className="assessment-student-evaluation-divider">/</span>
                    <strong className={selectedStudentEvaluationStatus === 'Completed' ? 'is-completed' : 'is-not-completed'}>{selectedStudentEvaluationStatus}</strong>
                  </>}
                </p>
              )}
            </div>
            {isStudentResultView ? (
              <button type="button" className="assessment-student-download-result-btn" onClick={downloadStudentResultPdf}>
                <Download size={16} strokeWidth={2.4} />
                Download Result PDF
              </button>
            ) : isOverallAnalyticsView ? (
              <div className="assessment-overall-head-actions">
                <ReportDownloadMenu className="assessment-overall-download-btn" onDownload={downloadEvaluationExcel} />
                <form className="assessment-overall-student-search" onSubmit={handleOverallStudentSearchSubmit}>
                  <Search size={15} strokeWidth={2.4} aria-hidden="true" />
                  <input
                    type="search"
                    value={overallStudentSearch}
                    onChange={(event) => setOverallStudentSearch(event.target.value)}
                    placeholder="Search by Student ID or Name"
                  />
                  {overallStudentSearch.trim() ? (
                    <div className="assessment-overall-student-suggestions" role="listbox" aria-label="Matching students">
                      {overallStudentSuggestions.length ? overallStudentSuggestions.map((row) => (
                        <button
                          type="button"
                          key={row.id}
                          role="option"
                          onMouseDown={(event) => {
                            event.preventDefault()
                            setOverallStudentSearch('')
                            openStudentResult(row)
                          }}
                        >
                          <span>
                            <strong>{row.name}</strong>
                            <small>{row.id}</small>
                          </span>
                          <em className={row.evalStatus === 'Completed' ? 'is-completed' : row.isAbsent ? 'is-absent' : ''}>{row.evalStatus}</em>
                        </button>
                      )) : (
                        <p>No student found</p>
                      )}
                    </div>
                  ) : null}
                </form>
              </div>
            ) : view === 'student' ? null : (
              <div className="assessment-student-head-actions">
                <button
                  type="button"
                  className="assessment-student-view-students-btn"
                  onClick={() => setIsStudentDrawerOpen(true)}
                >
                  <Users size={15} strokeWidth={2.4} />
                  View Students
                </button>
              </div>
            )}
          </div>
  )

  const evaluationHeader = (
      <header className="assessment-evaluation-top-header">
        <div className="assessment-evaluation-brand-block">
          {view === 'student' && <button type="button" className="assessment-student-back-icon" onClick={backToStudentList} title="Back to student list" aria-label="Back to student list"><ArrowLeft size={18} /></button>}
          {isStudentResultView ? (
            <button
              type="button"
              className="assessment-evaluation-result-back"
              onClick={backToStudentList}
              aria-label="Back to student results"
              title="Back to student results"
            >
              <ArrowLeft size={18} strokeWidth={2.3} />
            </button>
          ) : null}
          <span className="assessment-evaluation-logo" aria-hidden="true">
            {logoPreview ? (
              <img src={logoPreview} alt={logoName} />
            ) : (
              <span>{String(assessmentName).charAt(0).toUpperCase()}</span>
            )}
          </span>
          <div className="assessment-evaluation-title-block">
            <h1>{assessmentName}</h1>
            <p>
              <span className={`assessment-evaluation-mode-text is-${String(examMode).toLowerCase().includes('offline') ? 'offline' : 'online'}`}>
                {examMode}
              </span>
              {' / '}
              {headerSubtitle}
            </p>
          </div>
        </div>

        {view === 'student' && selectedStudent && renderEvaluationStudentHeader()}
        <div className="assessment-evaluation-right-block">
          <div className="assessment-evaluation-header-actions" aria-label="Evaluation actions">
            <button
              type="button"
              className="assessment-evaluation-icon-btn"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun size={17} strokeWidth={2.3} /> : <Moon size={17} strokeWidth={2.3} />}
            </button>
            <button
              type="button"
              className="assessment-evaluation-exit-btn"
              onClick={exitToEvaluationTab}
            >
              <LogOut size={15} strokeWidth={2.4} />
              Exit
            </button>
          </div>
        </div>
        {view === 'student' && selectedStudent && (
            <EvaluationSummary progress={reviewProgress} mcqCount={mcqQuestions.length} descriptiveCount={descriptiveQuestions.length}
              marks={studentScoringSummary.obtainedMarks} maxMarks={studentScoringSummary.maxMarks} percentage={studentPercentage}
              mcqMarks={mcqScoringSummary.obtainedMarks} descriptiveMarks={descriptiveScoringSummary.obtainedMarks}
              outcome={studentResultOutcome?.resultLabel || ''} complete={reviewComplete} finalised={isSelectedStudentMarkedEvaluated}
              responses={mcqResponsesAvailable || descriptiveResponsesAvailable ? evaluationProgress(reviewGroups.filter((group, index) => index < mcqQuestions.length ? mcqResponsesAvailable : descriptiveResponsesAvailable), activeQuestionEvaluationState) : null} />
        )}
      </header>
  )

  return (
    <section className={`assessment-evaluation-workspace ${view === 'student' ? 'student-evaluation-theme logbook-scope' : view === 'list' ? 'evaluation-table-theme logbook-scope' : ''} ${isStudentResultView ? 'is-analytics-result-workspace' : ''}`}>
      {view !== 'list' && evaluationHeader}

      {isStudentEvaluationView || isOverallAnalyticsView ? (
        selectedStudent || isOverallAnalyticsView ? (
        <section className={`assessment-student-evaluation-card ${isReadOnlyQuestionView ? 'is-result-view' : ''} ${isStudentResultView ? 'is-student-result-page' : ''}`} aria-label={isOverallAnalyticsView ? 'Overall assessment analytics' : isStudentResultView ? 'Selected student result' : 'Selected student evaluation'}>
          {view !== 'student' && renderEvaluationStudentHeader()}

          {!isReadOnlyQuestionView ? (
            <aside
              className={`assessment-student-drawer ${isStudentDrawerOpen ? 'is-open' : ''}`}
              aria-hidden={!isStudentDrawerOpen}
              onClick={() => setIsStudentDrawerOpen(false)}
            >
              <div className="assessment-student-drawer-panel" role="dialog" aria-modal="true" aria-label="Students list" onClick={(event) => event.stopPropagation()}>
                <header className="assessment-student-drawer-head">
                  <div>
                    <h3>Students</h3>
                    <p>{formatTwoDigit(studentDrawerRows.length)} of {formatTwoDigit(presentEvaluationRows.length)} students</p>
                  </div>
                  <button type="button" onClick={() => setIsStudentDrawerOpen(false)} aria-label="Close students drawer">
                    <X size={16} strokeWidth={2.5} />
                  </button>
                </header>
                <label className="assessment-student-drawer-search">
                  <Search size={14} strokeWidth={2.3} aria-hidden="true" />
                  <input
                    type="search"
                    value={studentDrawerSearch}
                    onChange={(event) => setStudentDrawerSearch(event.target.value)}
                    placeholder="Search student..."
                  />
                </label>
                <div className="assessment-student-drawer-table-wrap">
                  <table className="assessment-student-drawer-table">
                    <thead>
                      <tr>
                        <th>Student Name</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {studentDrawerRows.length ? studentDrawerRows.map((row) => {
                        const isCurrent = selectedStudent?.id === row.id
                        const isCompleted = row.evalStatus === 'Completed'
                        return (
                          <tr key={row.id}>
                            <td>
                              <span className="assessment-student-drawer-name">
                                <strong>{row.name}</strong>
                                <span className="assessment-student-drawer-id-status">
                                  <small>{row.id}</small>
                                  <span className={`assessment-student-drawer-status ${row.evalStatus === 'Completed' ? 'is-completed' : 'is-pending'}`}>
                                    {row.evalStatus}
                                  </span>
                                </span>
                              </span>
                            </td>
                            <td>
                              {isCompleted ? (
                                <span className="assessment-student-drawer-actions">
                                  <button
                                    type="button"
                                    className="is-edit"
                                    onClick={() => openDrawerEvaluationActionConfirm('edit', row)}
                                    title="Edit Evaluation"
                                    aria-label={`Edit evaluation for ${row.name}`}
                                  >
                                    <Pencil size={13} strokeWidth={2.4} />
                                  </button>
                                  <button
                                    type="button"
                                    className="is-result"
                                    onClick={() => openStudentResultFromDrawer(row)}
                                    title="View Result"
                                    aria-label={`View result for ${row.name}`}
                                  >
                                    <FileText size={13} strokeWidth={2.4} />
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  className={isCurrent ? 'is-current' : ''}
                                  onClick={() => openStudentFromDrawer(row)}
                                  disabled={isCurrent}
                                >
                                  {isCurrent ? 'Selected' : 'Start Evaluation'}
                                </button>
                              )}
                            </td>
                          </tr>
                        )
                      }) : (
                        <tr>
                          <td colSpan="2">No students found.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </aside>
          ) : null}

          {isStudentResultView ? (
            <section className={`assessment-student-result-overview ${studentResultOutcome?.achieved ? 'is-achieved' : 'is-not-achieved'}`} aria-label="Student performance summary">
              <div className="assessment-student-result-score">
                <div className="assessment-student-result-score-copy">
                  <span><Award size={14} strokeWidth={2.4} /> Performance summary</span>
                  <h3>{studentResultOutcome?.resultLabel || 'Result pending'}</h3>
                  <p>{studentResultOutcome?.thresholdLabel || `Required threshold: ${formatTwoDigit(attainmentThreshold)}%`}</p>
                </div>
                <div className="assessment-student-result-ring" role="img" aria-label={`Overall score ${formatTwoDigit(studentPercentage)} percent`}>
                  <svg viewBox="0 0 120 120" aria-hidden="true">
                    <circle className="is-track" cx="60" cy="60" r="50" pathLength="100" />
                    <circle
                      className="is-value"
                      cx="60"
                      cy="60"
                      r="50"
                      pathLength="100"
                      style={{ strokeDasharray: `${Math.max(0, Math.min(100, studentPercentage))} 100` }}
                    />
                  </svg>
                  <span><strong>{formatTwoDigit(studentPercentage)}%</strong><em>Overall</em></span>
                </div>
              </div>
              <div className="assessment-student-result-stat-grid">
                {studentResultSummaryItems.map((item) => (
                  <article key={item.label} className={`is-${item.tone}`}>
                    <i aria-hidden="true"><item.icon size={16} strokeWidth={2.3} /></i>
                    <span>
                      <em>{item.label}</em>
                      <strong>{item.value}</strong>
                      <small>{item.helper}</small>
                    </span>
                  </article>
                ))}
              </div>
            </section>
          ) : view === 'student' ? null : (
            <div className={`assessment-student-detail-grid ${isOverallAnalyticsView ? 'is-overall-analytics-grid' : ''}`}>
              {detailItems.map((item) => (
                <span key={item.label} className={item.tone ? `is-${item.tone}` : ''}>
                  {item.icon ? <i aria-hidden="true"><item.icon size={15} strokeWidth={2.3} /></i> : null}
                  <span>
                    <em>
                      {item.label}
                      {item.badge ? <b>({item.badge})</b> : null}
                    </em>
                    <strong>{item.value}</strong>
                    {item.subValue ? <small>{item.subValue}</small> : null}
                  </span>
                </span>
              ))}
            </div>
          )}

          {renderOverallAttainmentTabs()}

          {renderQuestionTagPerformance()}

          {isStudentResultView ? renderStudentResultQuestionAnalytics() : (
          <section className="assessment-student-question-area" aria-label={isOverallAnalyticsView ? 'Overall question analytics workspace' : 'Question evaluation workspace'}>
            {previewSectionGroups.length ? (
              previewSectionGroups.map((section, sectionIndex) => {
                const sectionLabel = ['I', 'II', 'III', 'IV', 'V', 'VI'][sectionIndex] || `${sectionIndex + 1}`
                const isDescriptiveSection = section.questions.some((question) => isDescriptiveQuestionType(question?.type))
                const sectionStatus = getSectionEvaluationStatus(section)
                const isSectionCollapsed = collapsedQuestionSections[section.key] ?? (isReadOnlyQuestionView ? false : true)

                return (
                  <section
                    key={section.key}
                    className={`assessment-student-question-section ${isDescriptiveSection ? 'is-descriptive' : 'is-mcq'} ${isSectionCollapsed ? 'is-collapsed' : ''}`}
                    aria-label={section.title}
                  >
                    <header
                      role="button"
                      tabIndex={0}
                      onClick={() => toggleQuestionSection(section.key)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          toggleQuestionSection(section.key)
                        }
                      }}
                    >
                      <h3>{sectionLabel}. {section.title}</h3>
                      <span className="assessment-section-head-meta">
                        {isReadOnlyQuestionView ? null : renderSectionStatusBadge(sectionStatus)}
                        <span className={`assessment-section-mark-badge ${isOverallAnalyticsView ? 'is-section-average' : ''}`}>
                          {isOverallAnalyticsView ? `Section Avg : ${formatTwoDigit(getOverallSectionAverage(section))}%` : `${formatTwoDigit(section.marks)} Marks`}
                        </span>
                        <button
                          type="button"
                          className="assessment-section-toggle"
                          onClick={(event) => {
                            event.stopPropagation()
                            toggleQuestionSection(section.key)
                          }}
                          aria-expanded={!isSectionCollapsed}
                          aria-label={`${isSectionCollapsed ? 'Expand' : 'Collapse'} ${section.title}`}
                        >
                          {isSectionCollapsed ? <ChevronDown size={16} strokeWidth={2.5} /> : <ChevronUp size={16} strokeWidth={2.5} />}
                        </button>
                      </span>
                    </header>
                    {!isSectionCollapsed ? (
                      <div className="assessment-question-list">
                        {section.questions.map((question, questionIndex) => {
                          const questionKey = getQuestionKey(question, `${section.key}-${questionIndex}`)
                          const displayNumber = questionDisplayNumbers[questionKey] || questionIndex + 1

                          return isDescriptiveQuestionType(question?.type)
                            ? renderDescriptiveQuestion(question, questionIndex, displayNumber)
                            : renderMcqQuestion(question, questionIndex, displayNumber)
                        })}
                      </div>
                    ) : null}
                  </section>
                )
              })
            ) : (
              <div className="assessment-student-evaluation-empty">
                <AlertCircle size={26} strokeWidth={2.3} />
                <strong>No questions found for this assessment</strong>
                <p>Attach MCQ or descriptive questions to this exam before starting student evaluation.</p>
              </div>
            )}
          </section>
          )}
          {isReadOnlyQuestionView ? null : view === 'student' ? (
            <EvaluationActionBar
              onStudents={() => setIsStudentDrawerOpen(true)} evaluated={reviewProgress.evaluated} total={reviewProgress.total}
              completedStudents={completedPresentEvaluations} totalStudents={totalPresentEvaluations} hasPending={reviewProgress.evaluated < reviewProgress.total}
              marked={isSelectedStudentMarkedEvaluated} canComplete={canMarkSelectedStudentEvaluated} onNextPending={() => focusNextPending(lastPendingCard.current.studentId === selectedStudent?.id ? lastPendingCard.current.key : null, false, true)} onComplete={handleEvaluationFooterAction} />
          ) : (
            <nav className="assessment-student-floating-controls" aria-label="Student evaluation navigation">
              <span className="assessment-student-completed-badge">
                No. of Evaluation Completed : {formatTwoDigit(completedPresentEvaluations)} out of {formatTwoDigit(totalPresentEvaluations)}
              </span>
              <span className="assessment-student-floating-actions">
                <button
                  type="button"
                  className={`assessment-student-floating-btn is-mark-evaluated ${isSelectedStudentMarkedEvaluated ? 'is-evaluated' : canMarkSelectedStudentEvaluated ? 'is-ready' : ''}`}
                  onClick={handleEvaluationFooterAction}
                  disabled={!canMarkSelectedStudentEvaluated && !isSelectedStudentMarkedEvaluated}
                >
                  {isSelectedStudentMarkedEvaluated ? <ChevronRight size={16} strokeWidth={2.5} /> : <Check size={16} strokeWidth={2.5} />}
                  {view === 'student' ? (isSelectedStudentMarkedEvaluated ? 'Next student' : 'Complete evaluation') : (isSelectedStudentMarkedEvaluated ? 'Continue to Next' : 'Mark as Evaluated')}
                </button>
              </span>
            </nav>
          )}
        </section>
        ) : (
          <section className="assessment-student-evaluation-card" aria-label="Selected student evaluation">
            <div className="assessment-student-evaluation-empty">
              <AlertCircle size={26} strokeWidth={2.3} />
              <strong>No student selected</strong>
              <p>Go back to the student evaluation list and choose Start Evaluation for a student.</p>
              <button type="button" className="assessment-evaluation-exit-btn" onClick={backToStudentList}>
                <ArrowLeft size={16} strokeWidth={2.4} />
                Back to Student List
              </button>
            </div>
          </section>
        )
      ) : (
      <>
      <section className="assessment-evaluation-table-card" aria-label="Student evaluation tracking">
        {view === 'list' && evaluationHeader}
        <div className="assessment-evaluation-metrics" aria-label="Evaluation summary">
          {metricItems.map((item) => {
            const Icon = item.icon
            return (
              <span key={item.label} className={`is-${item.tone}`}>
                <i aria-hidden="true"><Icon size={15} strokeWidth={2.3} /></i>
                <span>
                  <em>{item.label}</em>
                  <strong>{item.value}</strong>
                  {item.detail && <small>{item.detail}</small>}
                </span>
              </span>
            )
          })}
        </div>
        <div className="assessment-evaluation-table-tools">
          <div className="assessment-evaluation-left-tools">
            <label className="assessment-evaluation-search-field">
              <Search size={15} strokeWidth={2.4} aria-hidden="true" />
              <input
                type="search"
                value={studentSearch}
                onChange={(event) => setStudentSearch(event.target.value)}
                placeholder="Search by student name or ID" aria-label="Search students"
              />
            </label>
            <div className="assessment-evaluation-filter-menu-wrap">
              <button
                type="button"
                className={`assessment-evaluation-filter-icon-btn ${evaluationFilterCount ? 'has-active-filters' : ''}`}
                onClick={() => setIsEvaluationFilterOpen((current) => !current)}
                aria-expanded={isEvaluationFilterOpen}
                aria-label="Open evaluation filters"
                title="Filters"
              >
                <Filter size={16} strokeWidth={2.4} />
                <strong>Filter</strong>
                {evaluationFilterCount ? <span>{evaluationFilterCount}</span> : null}
              </button>
              {isEvaluationFilterOpen ? (
                <div className="assessment-evaluation-filter-menu" role="dialog" aria-label="Evaluation filters">
                  <label>
                    <span>Attendance</span>
                    <select value={attendanceFilter} onChange={(event) => setAttendanceFilter(event.target.value)}>
                      <option value="all">All</option>
                      <option value="P">Present</option>
                      <option value="A">Absent</option>
                    </select>
                  </label>
                  <label>
                    <span>Status</span>
                    <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                      <option value="all">All</option>
                      <option value="Not started">Not started</option><option value="In progress">In progress</option><option value="Submitted">Submitted</option><option value="Pending evaluation">Pending evaluation</option>
                      <option value="Completed">Completed</option>
                      <option value="Absent">Absent</option>
                    </select>
                  </label>
                </div>
              ) : null}
            </div>
          </div>
          <div className="assessment-evaluation-toolbar-actions">
            <button type="button" className="assessment-evaluation-threshold-btn" onClick={openThresholdConfirm} disabled={isEvaluationLocked}>
              <Percent size={15} strokeWidth={2.4} />
              Threshold Configuration
            </button>
            <button type="button" className="assessment-evaluation-publish-btn" onClick={viewOverallAnalytics}>
              <ChartColumnBig size={15} strokeWidth={2.4} />
              View Overall Analytics
            </button>
          </div>
        </div>
        <div className="assessment-evaluation-table-wrap">
          <table className="assessment-evaluation-table">
            <thead>
              <tr>
                <th>{sortLabel('studentId', 'Student ID')}</th>
                <th>{sortLabel('attendance', 'Attendance')}</th>
                <th>{sortLabel('studentName', 'Student Name')}</th>
                <th>{sortLabel('status', 'Eval. Status')}</th>
                <th>MCQ</th>
                <th>Descriptive</th>
                <th title="Counts separately scored questions and subquestions">Attempted items</th>
                <th>{sortLabel('maxMark', 'Max Mark')}</th>
                <th>Obt. Marks</th>
                <th>Percentage</th>
                <th>Threshold</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {!pagedRows.length && <tr><td colSpan={12} className="evaluation-table-empty">No students match your search or filters.</td></tr>}
              {pagedRows.map((row) => {
                const { isAbsent, evalStatus } = row
                const canUseCompletedActions = !isAbsent && evalStatus === 'Completed'
                return (
                  <tr key={row.id} className={isAbsent ? 'is-absent-row' : undefined}>
                    <td>{row.id}</td>
                    <td>
                      {isOffline ? (
                        <span className="assessment-evaluation-attendance-toggle" role="group" aria-label={`Attendance for ${row.name}`}>
                          <button
                            type="button"
                            className={row.attendance === 'P' ? 'is-present is-active' : 'is-present'}
                            onClick={() => updateManualAttendance(row.id, 'P')}
                            aria-label={`Mark ${row.name} present`}
                            aria-pressed={row.attendance === 'P'}
                            title="Present"
                            disabled={isEvaluationLocked || evalStatus === 'Completed'}
                          >
                            P
                          </button>
                          <button
                            type="button"
                            className={row.attendance === 'A' ? 'is-absent is-active' : 'is-absent'}
                            onClick={() => updateManualAttendance(row.id, 'A')}
                            aria-label={`Mark ${row.name} absent`}
                            aria-pressed={row.attendance === 'A'}
                            title="Absent"
                            disabled={isEvaluationLocked || evalStatus === 'Completed'}
                          >
                            A
                          </button>
                        </span>
                      ) : (
                        <span className={`assessment-evaluation-attendance is-${String(row.attendance).toLowerCase()}`}>{row.attendance}</span>
                      )}
                    </td>
                    <td>{row.name}</td>
                    <td><span className={`assessment-evaluation-status ${isAbsent ? 'is-absent' : evalStatus === 'Completed' ? 'is-completed' : 'is-yet-to-start'}`}>{evalStatus}</span>{row.publicationStatus && <small className="evaluation-publication-status">{row.publicationStatus}</small>}</td>
                    <td>{row.mcq}</td>
                    <td>{row.descriptive}</td>
                    <td>{row.attemptedQuestions}</td>
                    <td>{row.maxMark}</td>
                    <td>{row.obtainedMarks}</td>
                    <td>{row.percentage}</td>
                    <td>
                      {row.resultOutcome ? (
                        <span className={`assessment-evaluation-result-status ${row.resultOutcome.achieved ? 'is-achieved' : 'is-not-achieved'}`}>
                          {row.resultOutcome.resultLabel}
                        </span>
                      ) : '-'}
                    </td>
                    <td>
                      {!isAbsent && <div className="assessment-evaluation-row-actions">
                        {!row.hasAutomaticEvaluation && <button
                          type="button"
                          className="is-icon is-edit"
                          onClick={() => openEvaluationActionConfirm('edit', row)}
                          aria-label={`Edit evaluation for ${row.name}`}
                          title={canUseCompletedActions ? 'Edit Evaluation' : 'Available after completion'}
                          data-tooltip={canUseCompletedActions ? 'Edit Evaluation' : undefined}
                          disabled={isEvaluationLocked || !canUseCompletedActions}
                        >
                          <Pencil size={14} strokeWidth={2.4} />
                        </button>}
                        <button
                          type="button"
                          className={row.hasAutomaticEvaluation ? 'is-icon is-edit' : evalStatus === 'Completed' ? 'is-view-result' : 'is-primary'}
                          aria-label={row.hasAutomaticEvaluation ? `Edit evaluation for ${row.name}` : undefined}
                          title={row.hasAutomaticEvaluation ? 'Edit evaluation' : undefined}
                          onClick={() => (row.hasAutomaticEvaluation ? openStudentEvaluation(row) : evalStatus === 'Completed' ? openStudentResult(row) : openStudentEvaluation(row))}
                          disabled={isAbsent}
                        >
                          {row.hasAutomaticEvaluation ? <Pencil size={16} aria-hidden="true" /> : evalStatus === 'Completed' && <FileText size={16} strokeWidth={2} aria-hidden="true" />}
                          {!row.hasAutomaticEvaluation && (evalStatus === 'Completed' ? 'View Result' : 'Start Evaluation')}
                        </button>
                        {row.hasAutomaticEvaluation && evalStatus === 'Completed' && <button
                          type="button"
                          className="is-view-result"
                          onClick={() => openStudentResult(row)}
                        >
                          <FileText size={16} strokeWidth={2} aria-hidden="true" />
                          View Result
                        </button>}
                      </div>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {assessment.resultApproval?.remarks && <p role="status"><strong>Result review remarks:</strong> {assessment.resultApproval.remarks}</p>}
        <footer className="assessment-evaluation-table-footer">
          <ReportDownloadMenu className="assessment-evaluation-floating-btn is-download" onDownload={downloadEvaluationExcel} />
        <div className="assessment-evaluation-floating-card" aria-label="Evaluation result actions">

          <button type="button" className="assessment-evaluation-floating-btn is-approval" onClick={sendEvaluationToApproval} disabled={resultActionsDisabled || !onSendToApproval} title={isResultReviewPending ? 'Results are awaiting review.' : undefined}>
            <Check size={15} strokeWidth={2.4} />
            {isResultReviewPending ? 'Awaiting result approval' : assessment.resultApproval?.status === 'Approval Rejected' ? 'Resubmit results' : 'Send results for approval'}
          </button>
          <button type="button" className="assessment-evaluation-floating-btn is-publish" onClick={directPublishEvaluationResult} disabled={isManualResultPublishDisabled} title={assessment.resultApproval?.requestId ? 'Results submitted for review must follow the approval route.' : isResultAutoPublishEnabled ? 'Auto Publish is enabled. Results publish automatically after evaluation.' : isResultAlreadyPublished ? 'Results are already published.' : undefined}>
            <Award size={15} strokeWidth={2.4} />
            Direct Publish Result
          </button>
        </div>
          <div className="evaluation-table-pagination">
          <span>Showing {pageFrom}-{pageTo} of {sortedRows.length}</span>
          <div>
            <button type="button" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={currentPage <= 1}>
              Previous
            </button>
            <button type="button" onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={currentPage >= totalPages}>
              Next
            </button>
          </div>
          </div>
        </footer>
      </section>

      </>
      )}
      {isThresholdConfirmOpen ? (
        <div className="assessment-evaluation-confirm-overlay" role="dialog" aria-modal="true" aria-labelledby="threshold-config-confirm-title">
          <article className="assessment-evaluation-confirm-modal">
            <span className="assessment-evaluation-confirm-icon is-threshold" aria-hidden="true">
              <Percent size={24} strokeWidth={2.4} />
            </span>
            <h2 id="threshold-config-confirm-title">Are you sure edit this Threshold Configuration in this assessment?</h2>
            <p>{assessmentName}</p>
            <div className="assessment-evaluation-confirm-actions">
              <button type="button" className="is-secondary" onClick={() => setIsThresholdConfirmOpen(false)}>No</button>
              <button type="button" className="is-primary" onClick={confirmThresholdConfigurationEdit}>Yes</button>
            </div>
          </article>
        </div>
      ) : null}
      {isThresholdConfigOpen ? (
        <div className="assessment-threshold-config-overlay evaluation-threshold-theme" role="dialog" aria-modal="true" aria-labelledby="assessment-threshold-config-title">
          <article className="assessment-threshold-config-modal">
            <header className="assessment-threshold-config-head">
              <span aria-hidden="true">
                <Settings size={18} strokeWidth={2.4} />
              </span>
              <div>
                <h2 id="assessment-threshold-config-title">Assessment thresholds</h2>
                <p>{assessmentName}</p>
              </div>
              <button type="button" onClick={closeThresholdConfig} aria-label="Close threshold configuration">
                <X size={18} strokeWidth={2.4} />
              </button>
            </header>

            {thresholdError && <p role="alert" className="assessment-threshold-error">{thresholdError}</p>}
            <div className="assessment-threshold-config-grid">
              <section className="assessment-threshold-panel" aria-label="Attainment levels threshold">
                <div className="assessment-threshold-panel-head">
                  <span>
                    <SlidersHorizontal size={15} strokeWidth={2.4} />
                    Attainment levels
                  </span>
                  <button type="button" onClick={setThresholdDefaults}>Set as Default</button>
                </div>
                <div className="assessment-threshold-column-labels" aria-hidden="true"><span>Level</span><span>Minimum %</span><span>Maximum %</span><span /></div>
                <div className="assessment-threshold-levels">
                  {thresholdDraft.attainmentLevels.map((row, index) => (
                    <div className="assessment-threshold-level-row" key={`threshold-level-${index}`}>
                      <input
                        type="number"
                        min="0"
                        value={row.level}
                        onChange={(event) => updateThresholdLevel(index, 'level', event.target.value)}
                        aria-label={`Level ${index + 1}`}
                      />
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={row.minPercentage}
                        onChange={(event) => updateThresholdLevel(index, 'minPercentage', event.target.value)}
                        aria-label={`Level ${index + 1} minimum percentage`}
                      />
                      
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={row.maxPercentage}
                        onChange={(event) => updateThresholdLevel(index, 'maxPercentage', event.target.value)}
                        aria-label={`Level ${index + 1} maximum percentage`}
                      />
                      <button type="button" className="is-delete" onClick={() => removeThresholdLevel(index)} aria-label={`Delete level ${index + 1}`}>
                        <Trash2 size={15} strokeWidth={2.4} />
                      </button>
                    </div>
                  ))}
                </div>
                <button type="button" className="assessment-threshold-add-btn" onClick={addThresholdLevel} aria-label="Add threshold level">
                  <Plus size={17} strokeWidth={2.4} /> Add level
                </button>
              </section>

              <section className="assessment-threshold-panel" aria-label="Thinking level threshold">
                <div className="assessment-threshold-panel-head">
                  <span>
                    <Settings size={15} strokeWidth={2.4} />
                    Thinking levels
                  </span>
                  <button type="button" onClick={setThresholdDefaults}>Set as Default</button>
                </div>
                <div className="assessment-threshold-tabs" role="tablist" aria-label="Thinking threshold type">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={thinkingThresholdTab === 'hotLot'}
                    className={thinkingThresholdTab === 'hotLot' ? 'is-active' : ''}
                    onClick={() => setThinkingThresholdTab('hotLot')}
                  >
                    HoT / LoT
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={thinkingThresholdTab === 'blooms'}
                    className={thinkingThresholdTab === 'blooms' ? 'is-active' : ''}
                    onClick={() => setThinkingThresholdTab('blooms')}
                  >
                    Blooms
                  </button>
                </div>
                {thinkingThresholdTab === 'hotLot' ? (
                  <div className="assessment-threshold-form">
                    <label>
                      <span>LoT Threshold *</span>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={thresholdDraft.lotThreshold}
                        onChange={(event) => updateThinkingThreshold('lotThreshold', event.target.value)}
                      />
                    </label>
                    <label>
                      <span>HoT Threshold *</span>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={thresholdDraft.hotThreshold}
                        onChange={(event) => updateThinkingThreshold('hotThreshold', event.target.value)}
                      />
                    </label>
                  </div>
                ) : (
                  <div className="assessment-threshold-form is-blooms">
                    {BLOOMS_THRESHOLD_FIELDS.map(([key, label]) => (
                      <label key={key}>
                        <span>{label} Threshold</span>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={thresholdDraft.bloomsThresholds[key]}
                          onChange={(event) => updateBloomsThreshold(key, event.target.value)}
                        />
                      </label>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <footer className="assessment-threshold-config-actions">
              <button type="button" className="is-update" onClick={updateThresholdConfiguration}>Update Threshold Configuration</button>
              <button type="button" className="is-clear" onClick={clearThresholdDraft}>Clear</button>
              <button type="button" className="is-close" onClick={closeThresholdConfig}>Close</button>
            </footer>
          </article>
        </div>
      ) : null}
      {resultApprovalOpen && <AssessmentPublicationDialog action="Send to Approval" name={`${assessmentName} results`} theme={theme} onCancel={() => setResultApprovalOpen(false)} onConfirm={submitEvaluationToApproval} />}
      {isDirectPublishConfirmOpen && <SaveChangesDialog title="Publish assessment results?" description={assessmentName} theme={theme}
        onCancel={() => setIsDirectPublishConfirmOpen(false)} onSave={confirmDirectPublishEvaluationResult}
        busy={resultSaving} error={resultSaveError} saveLabel="Publish results" busyLabel="Publishing..." />}
      {confirmAction ? (
        <div className="assessment-evaluation-confirm-overlay" role="dialog" aria-modal="true" aria-labelledby="assessment-evaluation-confirm-title">
          <article className="assessment-evaluation-confirm-modal">
            <span className={`assessment-evaluation-confirm-icon is-${confirmAction.type}`} aria-hidden="true">
              <Pencil size={24} strokeWidth={2.4} />
            </span>
            <h2 id="assessment-evaluation-confirm-title">
              Are you sure edit this evaluation?
            </h2>
            <p>{confirmAction.row.name} / {confirmAction.row.id}</p>
            <div className="assessment-evaluation-confirm-actions">
              <button type="button" className="is-secondary" onClick={closeEvaluationActionConfirm}>No</button>
              <button type="button" className="is-primary" onClick={confirmEvaluationAction}>Yes</button>
            </div>
          </article>
        </div>
      ) : null}
    </section>
  )
}

