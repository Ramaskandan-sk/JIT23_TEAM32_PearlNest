import React, { useState, useMemo, useEffect, useRef } from 'react'
import {
  FileSpreadsheet,
  Search,
  ChevronDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Download
} from 'lucide-react'
import { getRowFinding, renderFindingBadge, normalizeFdi } from '../utils/findingUtils'

export default function FindingsDataTable({
  rows = [],
  onExportCsv,
  isExportDisabled = false,
  isDoctor = true,
  selectedFdi = null,
  onSelectFdi = null,
}) {
  const [query, setQuery] = useState('')
  const [selectedFilter, setSelectedFilter] = useState('All')
  const [sortField, setSortField] = useState('FDI')
  const [sortDirection, setSortDirection] = useState('asc') // 'asc' | 'desc'

  const findingTypes = ['All', 'Caries', 'Implant', 'Filling', 'Composite filling', 'Amalgam filling', 'Crown']

  useEffect(() => {
    const fdiNum = normalizeFdi(selectedFdi)
    if (!fdiNum) return
    const rowEl = document.getElementById(`fdi-row-${fdiNum}`)
    if (rowEl) {
      rowEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [selectedFdi])

  // Filter rows
  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      const text = Object.values(row).join(' ').toLowerCase()
      const finding = getRowFinding(row)
      const matchesQuery = text.includes(query.toLowerCase()) || finding.toLowerCase().includes(query.toLowerCase())
      const matchesCategory =
        selectedFilter === 'All' ||
        finding.toLowerCase().includes(selectedFilter.toLowerCase())
      return matchesQuery && matchesCategory
    })
  }, [rows, query, selectedFilter])

  // Sort rows
  const sortedRows = useMemo(() => {
    const list = [...filteredRows]
    list.sort((a, b) => {
      let valA = a[sortField] ?? ''
      let valB = b[sortField] ?? ''

      // Numeric comparison
      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortDirection === 'asc' ? valA - valB : valB - valA
      }

      // FDI numeric comparison
      if (sortField === 'FDI' || sortField === 'fdi') {
        const numA = Number(valA) || 0
        const numB = Number(valB) || 0
        return sortDirection === 'asc' ? numA - numB : numB - numA
      }

      // String comparison
      const strA = String(valA).toLowerCase()
      const strB = String(valB).toLowerCase()
      if (strA < strB) return sortDirection === 'asc' ? -1 : 1
      if (strA > strB) return sortDirection === 'asc' ? 1 : -1
      return 0
    })
    return list
  }, [filteredRows, sortField, sortDirection])

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDirection('asc')
    }
  }

  const columns = [
    { key: 'FDI', label: 'FDI Tooth' },
    { key: 'Tooth Confidence', label: 'Tooth Confidence' },
    { key: 'Finding', label: 'Finding Classification' },
    { key: 'Finding Confidence', label: 'Finding Confidence' },
    { key: 'Overlap', label: 'Spatial Overlap (IoU)' },
  ]

  return (
    <div className="rounded-3xl border border-slate-200 bg-white overflow-hidden shadow-sm">
      {/* Table Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/80 px-6 py-4">
        <div className="flex items-center gap-3">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600 border border-sky-200">
            <FileSpreadsheet size={16} />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Tooth-Wise Findings Ledger</h3>
            <p className="text-xs text-slate-500">
              {rows.length} total tooth assignments linked via mask-to-bounding-box overlap.
            </p>
          </div>
        </div>

        {isDoctor ? (
          <button
            type="button"
            onClick={onExportCsv}
            disabled={isExportDisabled}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition disabled:opacity-40 shadow-xs"
          >
            <Download size={13} />
            <span>Export Clinical CSV</span>
          </button>
        ) : (
          <span className="text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-3.5 py-1.5 rounded-full flex items-center gap-1.5 shadow-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>Verified AI Summary • Review with Your Dentist</span>
          </span>
        )}
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 bg-white">
        {/* Search */}
        <div className="relative min-w-[240px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Filter by tooth or finding..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-full border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-xs text-slate-900 placeholder-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none transition"
          />
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {findingTypes.map((ft) => (
            <button
              key={ft}
              onClick={() => setSelectedFilter(ft)}
              className={`rounded-full px-3 py-1 font-medium text-[11px] transition ${
                selectedFilter === ft
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {ft}
            </button>
          ))}
        </div>
      </div>

      {/* Table Content */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  onClick={() => handleSort(col.key)}
                  className="py-3 px-5 cursor-pointer hover:bg-slate-100 transition select-none"
                >
                  <div className="flex items-center gap-1.5">
                    <span>{col.label}</span>
                    <ArrowUpDown size={11} className="text-slate-400" />
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sortedRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-xs text-slate-400">
                  {rows.length === 0
                    ? 'No analysis results yet. Run inference on a radiograph above.'
                    : 'No tooth assignments match your search filter.'}
                </td>
              </tr>
            ) : (
              sortedRows.map((row, idx) => {
                const toothNum = normalizeFdi(row.FDI || row.fdi || row.Tooth)
                const isSelected = normalizeFdi(selectedFdi) !== null && normalizeFdi(selectedFdi) === toothNum

                return (
                  <tr
                    key={`${toothNum || idx}-${idx}`}
                    id={toothNum ? `fdi-row-${toothNum}` : undefined}
                    onClick={() => onSelectFdi && toothNum && onSelectFdi(toothNum)}
                    className={`cursor-pointer transition select-none ${
                      isSelected
                        ? 'bg-sky-50 ring-1 ring-inset ring-sky-300 font-medium'
                        : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="py-3.5 px-5 font-mono font-bold text-sky-700">
                      <div className="flex items-center gap-2">
                        <span>Tooth {toothNum || '—'}</span>
                        {isSelected && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] uppercase font-bold bg-sky-200 text-sky-800">
                            Focused
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-5 font-mono text-slate-600">
                      {row['Tooth Confidence'] ? `${(Number(row['Tooth Confidence']) * 100).toFixed(1)}%` : '—'}
                    </td>
                    <td className="py-3.5 px-5">
                      {renderFindingBadge(getRowFinding(row))}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-slate-600">
                      {row['Finding Confidence'] ? `${(Number(row['Finding Confidence']) * 100).toFixed(1)}%` : '—'}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-slate-600">
                      {row.Overlap ? Number(row.Overlap).toFixed(3) : '—'}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
