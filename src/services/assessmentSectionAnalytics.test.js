import test from 'node:test'
import assert from 'node:assert/strict'
import { getEvaluatedScores, getSectionScoreSummary, getAnalyticsLevel, analyticsCsv } from './assessmentSectionAnalytics.js'
const units = [{ key: 'a', maxMarks: 2 }, { key: 'b', maxMarks: 8 }]
test('pending and invalid scores are excluded, but genuine zero scores count', () => {
  const states = [{}, {a:{status:'wrong'},b:{status:'not-attempted'}}, {a:{status:'correct'},b:{status:'evaluated',marks:6}}, {a:{status:'correct'},b:{status:'pending',marks:8}}]
  assert.deepEqual(getEvaluatedScores(units, states), [0, 8])
  assert.equal(getSectionScoreSummary(units, states).averageMarks, 4)
  assert.equal(getSectionScoreSummary(units, [{}]).averageMarks, null)
})
test('section cohort produces question averages that add to the section average', () => {
  const states = [{a:{status:'correct'},b:{status:'evaluated',marks:6}}, {a:{status:'wrong'},b:{status:'evaluated',marks:4}}, {a:{status:'correct'}}]
  const cohort = states.filter(s => getEvaluatedScores(units, [s]).length)
  const questionSum = units.reduce((sum, unit) => sum + getSectionScoreSummary([unit], cohort).averageMarks, 0)
  assert.equal(questionSum, getSectionScoreSummary(units, states).averageMarks)
})
test('multi-part attainment uses student totals rather than averaging part counts', () => {
  const states = [{a:{status:'correct'},b:{status:'wrong'}}, {a:{status:'wrong'},b:{status:'evaluated',marks:4}}]
  assert.equal(getEvaluatedScores(units, states).filter(score => score >= 5).length, 0)
})
test('configured attainment ranges and pending states are respected', () => {
  const levels = [{level:'0',minPercentage:0,maxPercentage:39},{level:'1',minPercentage:40,maxPercentage:69},{level:'2',minPercentage:70,maxPercentage:100}]
  assert.equal(getAnalyticsLevel(60,levels),'1')
  assert.equal(getAnalyticsLevel(70,levels),'2')
  assert.equal(getAnalyticsLevel(null,levels),null)
})
test('CSV preserves pending, zero and escaped text safely', () => {
  const csv = analyticsCsv([['=formula', 'A,"B"', null, 0]])
  assert.ok(csv.includes('"\'=formula"'))
  assert.ok(csv.includes('"A,""B"""'))
  assert.ok(csv.includes('"Pending","0"'))
})
