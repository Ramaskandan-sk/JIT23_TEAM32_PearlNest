import test from 'node:test'
import assert from 'node:assert/strict'
import {
  getRowFinding,
  formatScanDate,
  formatScanTime,
  normalizeFdi,
  formatScanImageSrc,
  formatDoctorName,
  getShortDisplayName,
  calculateTreatmentBreakdown
} from './findingMath.js'

test('getRowFinding extracts string findings and boolean flags cleanly', () => {
  assert.equal(getRowFinding(null), 'Clear')
  assert.equal(getRowFinding({ Finding: '  Caries  ' }), 'Caries')
  assert.equal(getRowFinding({ finding: 'Implant' }), 'Implant')
  assert.equal(
    getRowFinding({ Caries: 'Yes', Filling: 'Yes', Crown: 'No', Implant: 'No' }),
    'Caries, Filling'
  )
  assert.equal(getRowFinding({ Caries: 'No', Filling: 'No' }), 'Clear')
})

test('normalizeFdi validates numeric tooth identifiers', () => {
  assert.equal(normalizeFdi('36'), 36)
  assert.equal(normalizeFdi(11), 11)
  assert.equal(normalizeFdi(''), null)
  assert.equal(normalizeFdi(0), null)
  assert.equal(normalizeFdi('bad'), null)
})

test('formatDoctorName prevents double Dr. prefix', () => {
  assert.equal(formatDoctorName('Dr. Sarah Mitchell, DDS'), 'Dr. Sarah Mitchell, DDS')
  assert.equal(formatDoctorName('dr philip'), 'dr philip')
  assert.equal(formatDoctorName('Elena Rostova, DMD'), 'Dr. Elena Rostova, DMD')
  assert.equal(formatDoctorName(''), 'Dr. Sarah Mitchell, DDS')
})

test('getShortDisplayName avoids truncating doctor names to Dr.', () => {
  assert.equal(getShortDisplayName('Dr. Sarah Mitchell, DDS'), 'Dr. Mitchell')
  assert.equal(getShortDisplayName('Alex Johnson'), 'Alex')
  assert.equal(getShortDisplayName(''), 'Account')
})

test('formatScanImageSrc preserves URLs/data URIs and prefixes raw base64', () => {
  assert.equal(formatScanImageSrc(null), null)
  assert.equal(formatScanImageSrc('/api/media/scans/test.png'), '/api/media/scans/test.png')
  assert.equal(formatScanImageSrc('data:image/jpeg;base64,abc'), 'data:image/jpeg;base64,abc')
  assert.equal(formatScanImageSrc('iVBORw0KGgo='), 'data:image/png;base64,iVBORw0KGgo=')
})

test('formatScanDate and formatScanTime handle valid and invalid timestamps gracefully', () => {
  const iso = '2026-05-15T14:30:00Z'
  assert.notEqual(formatScanDate({ scan_date: iso }), 'Recent')
  assert.notEqual(formatScanTime({ created_at: iso }), '')
  assert.equal(formatScanDate({ scan_date: 'not-a-date' }), 'Recent')
  assert.equal(formatScanTime(null), '')
})

test('calculateTreatmentBreakdown applies uninsured cash discount correctly', () => {
  const procs = [
    { name: 'Exam', category: 'diagnostic', fee: 100 },
    { name: 'Filling', category: 'basic', fee: 200 }
  ]
  const res = calculateTreatmentBreakdown(procs, { id: 'none', discountPct: 15 })
  assert.equal(res.totalUcrFee, 300)
  assert.equal(res.totalInsuranceCovered, 0)
  assert.equal(res.discountAmount, 45)
  assert.equal(res.patientEstimatedCopay, 255)
})

test('calculateTreatmentBreakdown deducts deductible from basic/major and spares diagnostic', () => {
  const procs = [
    { name: 'OPG Scan', category: 'diagnostic', fee: 120 },
    { name: 'Filling', category: 'basic', fee: 200 },
    { name: 'Crown', category: 'major', fee: 1000 }
  ]
  const plan = {
    id: 'ppo',
    deductible: 50,
    preventivePct: 100,
    basicPct: 80,
    majorPct: 50
  }
  const res = calculateTreatmentBreakdown(procs, plan)
  // diagnostic: 120 * 100% = 120
  // basic: 50 deductible consumed -> (200 - 50) * 80% = 120
  // major: 0 deductible left -> 1000 * 50% = 500
  // total covered = 740, total UCR = 1320, copay = 580
  assert.equal(res.totalUcrFee, 1320)
  assert.equal(res.totalInsuranceCovered, 740)
  assert.equal(res.patientEstimatedCopay, 580)
})
