import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeEvaluationAttendance, resolveEvaluationAttendance } from './evaluationAttendance.js'

test('attendance labels and codes produce the same evaluation eligibility', () => {
  for (const value of ['A', 'Absent', ' absent ', 'ABSENT']) {
    assert.equal(normalizeEvaluationAttendance(value), 'A')
  }
  for (const value of ['P', 'Present', ' present ', 'PRESENT']) {
    assert.equal(normalizeEvaluationAttendance(value), 'P')
  }
  for (const value of [null, undefined, '', 'unknown']) {
    assert.equal(normalizeEvaluationAttendance(value), '')
  }
})

test('online participation overrides stale absent roster labels', () => {
  for (const attached of ['A', 'Absent', 'P', undefined]) {
    assert.equal(resolveEvaluationAttendance({ offline: false, attached, present: true }), 'P')
  }
})

test('offline manual absence stays authoritative even when an old attempt exists', () => {
  assert.equal(resolveEvaluationAttendance({ offline: true, manual: 'Absent', attached: 'P', present: true }), 'A')
  assert.equal(resolveEvaluationAttendance({ offline: true, manual: 'Present', attached: 'A' }), 'P')
})

test('no participation does not fabricate attendance', () => {
  assert.equal(resolveEvaluationAttendance({ offline: false, attached: 'A', live: true }), 'A')
  assert.equal(resolveEvaluationAttendance({ offline: false, live: true }), '-')
  assert.equal(resolveEvaluationAttendance({ offline: false, live: false }), 'A')
})
