import { apiFetch, safeParseJson } from './apiClient'

/**
 * Universal Clinical PDF Downloader with Bearer authentication, automatic
 * on-the-fly fallback, and explicit .pdf filename handling.
 */
export async function downloadClinicalPdf({
  scan,
  patient = null,
  doctor = null,
  onStart = null,
  onFinish = null,
  onError = null
}) {
  if (!scan) {
    if (onError) onError('No scan record selected.')
    return
  }

  if (onStart) onStart()

  try {
    let res = null
    const scanId = scan.id || scan.saved_scan_id || scan._id

    // 1. If valid persisted scan ID, try authenticated GET /api/scans/:id/pdf
    if (scanId && !String(scanId).startsWith('temp_')) {
      try {
        const getRes = await apiFetch(`/api/scans/${scanId}/pdf`)
        if (getRes.ok) {
          res = getRes
        } else if (getRes.status === 401 || getRes.status === 403) {
          const errData = await safeParseJson(getRes)
          throw new Error(errData.error || 'Access denied for clinical PDF report.')
        }
      } catch (getErr) {
        if (getErr.message?.includes('Access denied')) throw getErr
        console.warn('GET /api/scans/:id/pdf fallback to POST:', getErr)
      }
    }

    // 2. If GET did not succeed or scan is transient, POST to /api/scans/pdf
    if (!res || !res.ok) {
      res = await apiFetch('/api/scans/pdf', {
        method: 'POST',
        body: JSON.stringify({
          scan: { ...scan, id: scanId || scan.id },
          patient: patient || { full_name: scan.patient_name || 'Patient' },
          doctor: doctor || { full_name: scan.doctor_name || 'Attending Clinician' }
        })
      })
    }

    if (!res.ok) {
      const errJson = await safeParseJson(res)
      throw new Error(errJson.error || `Server responded with HTTP ${res.status}`)
    }

    // 3. Receive binary PDF blob
    const blob = await res.blob()
    const pdfBlob = new Blob([blob], { type: 'application/pdf' })
    const blobUrl = window.URL.createObjectURL(pdfBlob)

    // 4. Construct clean file name
    const patientName = patient?.full_name || scan?.patient_name || 'Patient'
    const safePatient = patientName.replace(/[^a-zA-Z0-9]/g, '_')
    const safeScanId = String(scanId || 'scan').slice(0, 10).replace(/[^a-zA-Z0-9]/g, '_')
    const fileName = `PERLNEST_Clinical_Report_${safePatient}_${safeScanId}.pdf`

    // 5. Trigger download with explicit file name
    const link = document.createElement('a')
    link.href = blobUrl
    link.download = fileName
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    setTimeout(() => {
      window.URL.revokeObjectURL(blobUrl)
    }, 2000)

    if (onFinish) onFinish('Report downloaded successfully!')
  } catch (err) {
    console.error('Failed to download clinical PDF:', err)
    if (onError) onError(err.message || 'Could not download report.')
  }
}
