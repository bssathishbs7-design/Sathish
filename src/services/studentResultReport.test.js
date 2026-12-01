import test from 'node:test'
import assert from 'node:assert/strict'
import { studentQuestionStatus, buildStudentResultReport } from './studentResultReport.js'
test('result statuses distinguish pending unanswered partial and complete marks',()=>{
 assert.equal(studentQuestionStatus([undefined],0,5),'Pending')
 assert.equal(studentQuestionStatus([{status:'not-attempted'}],0,5),'Not attempted')
 assert.equal(studentQuestionStatus([{status:'evaluated'}],3,5),'Partially correct')
 assert.equal(studentQuestionStatus([{status:'evaluated'}],5,5),'Correct')
 assert.equal(studentQuestionStatus([{status:'wrong'}],0,5),'Incorrect')
})
test('report includes all questions and answer details without screen state',()=>{
 const report={assessmentName:'Exam',studentName:'Student',studentId:'S1',score:3,maximum:5,percentage:60,outcome:'Achieved',coverage:[['Thinking','LoT',2]],questions:Array.from({length:12},(_,i)=>({section:'Section A',title:`Q${i+1}`,marks:1,maximum:1,status:'Correct',threshold:'Met',details:[['Student answer','A'],['Answer key','A']]}))}
 const sections=buildStudentResultReport(report)
 assert.equal(sections.length,14)
 assert.ok(sections[12].rows.some(row=>row[1]==='Q12'))
 assert.ok(sections[12].rows.some(row=>row[0]==='Answer key'))
})
