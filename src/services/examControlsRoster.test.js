import test from 'node:test'
import assert from 'node:assert/strict'
import { examControlsRoster } from './examControlsRoster.js'

test('tracking uses assignment roster fields and canonical student IDs', () => {
  for (const assessment of [
    { assignedStudents: [{ studentId: 'S1', studentName: 'Student One' }] },
    { setup: { students: [{ registerId: 'S1', name: 'Student One' }] } },
  ]) {
    const result = examControlsRoster(assessment, [{ S1: { invigilatorLock: { active: true } } }], [{ id: 'sample' }])
    assert.equal(result.length, 1)
    assert.equal(result[0].id, 'S1')
    assert.equal(result[0].name, 'Student One')
  }
})
test('activity identities are retained even when the assignment snapshot is stale', () => {
  const result = examControlsRoster({ students: [{ id: 'S1', name: 'One' }] }, [
    { S2: { name: 'Two', loginTime: '2026-11-30T10:00:00Z' } },
    { S2: { invigilatorLock: { active: true } }, S3: { accessRequest: { active: true } } },
  ])
  assert.deepEqual(result.map(student => student.id), ['S1', 'S2', 'S3'])
  assert.equal(result[1].name, 'Two')
})
test('sample roster is used only without assignment or activity identities', () => {
  const fallback = [{ id: 'sample' }]
  assert.deepEqual(examControlsRoster({}, [], fallback), fallback)
  assert.deepEqual(examControlsRoster({}, [{ S1: {} }], fallback), [{ id: 'S1', name: 'S1' }])
})
