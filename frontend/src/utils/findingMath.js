/**
 * Pure clinical finding, formatting, and ADA coverage calculation helpers
 * (kept framework-free so they can run directly under Node test runner and Vite).
 */

export function getRowFinding(row) {
  if (!row) return 'Clear'

  if (row.Finding && typeof row.Finding === 'string' && row.Finding.trim()) {
    return row.Finding.trim()
  }
  if (row.finding && typeof row.finding === 'string' && row.finding.trim()) {
    return row.finding.trim()
  }
  if (row.Findings && typeof row.Findings === 'string' && row.Findings.trim()) {
    return row.Findings.trim()
  }

  const findings = []
  if (String(row.Caries).toLowerCase() === 'yes' || row.Caries === true) findings.push('Caries')
  if (String(row.Filling).toLowerCase() === 'yes' || row.Filling === true) findings.push('Filling')
  if (String(row.Crown).toLowerCase() === 'yes' || row.Crown === true) findings.push('Crown')
  if (String(row.Implant).toLowerCase() === 'yes' || row.Implant === true) findings.push('Implant')
  if (String(row.Composite).toLowerCase() === 'yes' || row.Composite === true) findings.push('Composite filling')
  if (String(row.Amalgam).toLowerCase() === 'yes' || row.Amalgam === true) findings.push('Amalgam filling')

  if (findings.length > 0) {
    return findings.join(', ')
  }

  return 'Clear'
}

export function formatScanDate(scan, options = {}) {
  if (!scan) return 'Recent'
  const rawDate = scan.scan_date || scan.created_at || scan.timestamp
  if (!rawDate) return 'Recent'
  try {
    const d = new Date(rawDate)
    if (isNaN(d.getTime())) return 'Recent'
    return d.toLocaleDateString(options.locale || 'en-US', options)
  } catch {
    return 'Recent'
  }
}

export function formatScanTime(scan) {
  if (!scan) return ''
  const rawDate = scan.scan_date || scan.created_at || scan.timestamp
  if (!rawDate) return ''
  try {
    const d = new Date(rawDate)
    if (isNaN(d.getTime())) return ''
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch {
    return ''
  }
}

export function normalizeFdi(fdi) {
  if (fdi === null || fdi === undefined || fdi === '') return null
  const n = Number(fdi)
  return Number.isFinite(n) && n > 0 ? n : null
}

export function formatScanImageSrc(rawSrc) {
  if (!rawSrc || typeof rawSrc !== 'string') return null
  const trimmed = rawSrc.trim()
  if (!trimmed) return null
  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/')
  ) {
    return trimmed
  }
  return `data:image/png;base64,${trimmed}`
}

export function formatDoctorName(name) {
  const clean = (name || '').trim()
  if (!clean) return 'Dr. Sarah Mitchell, DDS'
  if (/^dr\.?\s/i.test(clean)) return clean
  return `Dr. ${clean}`
}

export function getShortDisplayName(name) {
  const clean = (name || '').trim()
  if (!clean) return 'Account'
  const withoutTitle = clean.replace(/^dr\.?\s+/i, '').trim()
  const baseName = withoutTitle.split(',')[0].trim()
  const tokens = baseName.split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return 'Account'
  if (/^dr\.?\s+/i.test(clean)) {
    return `Dr. ${tokens[tokens.length > 1 ? 1 : 0]}`
  }
  return tokens[0]
}

export function calculateTreatmentBreakdown(procedures = [], activePlan = {}) {
  const totalUcrFee = procedures.reduce((sum, item) => sum + Number(item.fee || 0), 0)

  if (!activePlan || activePlan.id === 'none') {
    const discountPct = activePlan?.discountPct ?? 15
    const lineItems = procedures.map((proc) => {
      const fee = Number(proc.fee || 0)
      const disc = Math.round(((fee * discountPct) / 100) * 100) / 100
      return {
        ...proc,
        estimatedCovered: 0,
        estimatedCopay: Math.max(0, Math.round((fee - disc) * 100) / 100),
      }
    })
    const discountAmount = Math.round(((totalUcrFee * discountPct) / 100) * 100) / 100
    return {
      lineItems,
      totalUcrFee,
      totalInsuranceCovered: 0,
      discountAmount,
      patientEstimatedCopay: Math.max(0, Math.round((totalUcrFee - discountAmount) * 100) / 100),
    }
  }

  let totalCovered = 0
  let deductibleRemaining = Number(activePlan.deductible || 0)

  const lineItems = procedures.map((proc) => {
    const fee = Number(proc.fee || 0)
    let pct = 0
    if (proc.category === 'preventive' || proc.category === 'diagnostic') {
      pct = activePlan.preventivePct || 0
    } else if (proc.category === 'basic') {
      pct = activePlan.basicPct || 0
    } else if (proc.category === 'major') {
      pct = activePlan.majorPct || 0
    }

    let feeToInsure = fee
    if (proc.category !== 'preventive' && proc.category !== 'diagnostic' && deductibleRemaining > 0) {
      const deductApplied = Math.min(deductibleRemaining, fee)
      deductibleRemaining -= deductApplied
      feeToInsure = Math.max(0, fee - deductApplied)
    }

    const covered = Math.round(((feeToInsure * pct) / 100) * 100) / 100
    const copay = Math.max(0, Math.round((fee - covered) * 100) / 100)
    totalCovered += covered
    return {
      ...proc,
      estimatedCovered: covered,
      estimatedCopay: copay,
    }
  })

  const totalInsuranceCovered = Math.round(totalCovered * 100) / 100
  const patientEstimatedCopay = Math.max(0, Math.round((totalUcrFee - totalInsuranceCovered) * 100) / 100)

  return {
    lineItems,
    totalUcrFee,
    totalInsuranceCovered,
    discountAmount: 0,
    patientEstimatedCopay,
  }
}
