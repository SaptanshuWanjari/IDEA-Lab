import { useState, useMemo } from 'react'
import {
  Package,
  Lock,
  Download,
  CheckCircle2,
  FileText,
  AlertTriangle,
  BarChart3,
} from 'lucide-react'
import { useApp } from '../App'
import { useApi } from '../hooks/useApi'
import { api, pilotApi } from '../lib/api'
import type { MAPOut, RegulationOut, ReportOut, ReportSnapshotOut } from '../lib/types'
import { Card, SectionHead, StatusChip, statusToneFor, EmptyState } from '../components/ui'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/Select'

interface ReportMapRow extends MAPOut {
  department?: string | null
  evidence_attached_count?: number
  evidence_approved_count?: number
  evidence?: Array<{
    file_name: string
    uploaded_at?: string | null
    decision: string
    approved: boolean
  }>
}

interface DeptScoreItem {
  dept: string
  score: number
  openMaps: number
}

const BENCHMARK_TARGET = 90

export default function ReportsPage() {
  const { toast, selectedId } = useApp()
  const [generating, setGenerating] = useState(false)
  const [report, setReport] = useState<ReportOut | null>(null)
  const [planId, setPlanId] = useState('')
  const [snapshot, setSnapshot] = useState<ReportSnapshotOut | null>(null)
  const [freezing, setFreezing] = useState(false)
  const [confirmFreeze, setConfirmFreeze] = useState(false)
  const [deptSort, setDeptSort] = useState<'attention' | 'default' | 'highest'>('attention')
  const [inspectedFolioId, setInspectedFolioId] = useState<string | null>(null)
  const [snapshotHistory, setSnapshotHistory] = useState<ReportSnapshotOut[]>([])

  const { data: regulations } = useApi<RegulationOut[]>(
    () => api.get<RegulationOut[]>('/regulations/'),
    [],
  )

  const regList = regulations ?? []

  const activeFolio = useMemo(() => {
    const id = inspectedFolioId ?? selectedId ?? regList[0]?.id
    return regList.find(r => r.id === id) ?? regList[0]
  }, [inspectedFolioId, selectedId, regList])

  const sortedDepts = useMemo(() => {
    const list: DeptScoreItem[] = []
    if (report?.maps && report.maps.length > 0) {
      const byDept: Record<string, { total: number; done: number }> = {}
      for (const m of report.maps) {
        const d = (m as { department?: string }).department || m.owner_department_id || 'Unassigned'
        if (!byDept[d]) byDept[d] = { total: 0, done: 0 }
        byDept[d].total += 1
        if (['completed', 'approved'].includes((m.status || '').toLowerCase())) {
          byDept[d].done += 1
        }
      }
      for (const [dept, s] of Object.entries(byDept)) {
        const score = Math.round((s.done / s.total) * 100)
        list.push({
          dept,
          score,
          openMaps: s.total - s.done,
        })
      }
    }
    if (deptSort === 'attention') {
      return list.sort((a, b) => {
        const aBelow = a.score < BENCHMARK_TARGET
        const bBelow = b.score < BENCHMARK_TARGET
        if (aBelow !== bBelow) return aBelow ? -1 : 1
        return a.score - b.score
      })
    }
    if (deptSort === 'highest') {
      return list.sort((a, b) => b.score - a.score)
    }
    return list
  }, [deptSort, report])

  const totalMapsCount = report?.total_count ?? 0
  const completedMapsCount = report?.completed_count ?? 0
  const mapCompletionPct =
    report && report.total_count > 0
      ? Math.round((report.completed_count / report.total_count) * 100)
      : 0

  const handleGenerate = async () => {
    const id = activeFolio?.id ?? selectedId ?? regList[0]?.id
    if (!id) {
      toast('warning', 'Select a regulation first', 'Register a circular to compile an audit package.')
      return
    }
    setGenerating(true)
    try {
      let res: ReportOut
      try {
        res = await api.get<ReportOut>(`/reports/${id}/report`)
      } catch {
        res = await api.post<ReportOut>(`/regulations/${id}/report`)
      }
      setReport(res)
      toast('success', 'Audit package ready', res.title ?? 'Report compiled and ready to export.')
    } catch (err: unknown) {
      toast('error', 'Compilation failed', err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setGenerating(false)
    }
  }

  const handleFreezeSnapshot = async () => {
    const id = activeFolio?.id ?? selectedId ?? regList[0]?.id
    if (!id || !planId.trim()) {
      toast('warning', 'Plan ID required', 'Enter the approved plan ID to freeze a snapshot.')
      return
    }
    if (!confirmFreeze) {
      setConfirmFreeze(true)
      return
    }
    setFreezing(true)
    try {
      const snap = await pilotApi.createSnapshot({ regulation_version_id: id, plan_id: planId.trim() })
      setSnapshot(snap)
      setSnapshotHistory(prev => [snap, ...prev])
      setConfirmFreeze(false)
      toast('success', 'Snapshot frozen', `Snapshot ${snap.id.slice(0, 8)}… is immutable.`)
    } catch (err: unknown) {
      toast('error', 'Snapshot failed', err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setFreezing(false)
    }
  }

  const generateMarkdownReport = (
    item: { id: string; name: string; status?: string; date?: string },
    r: ReportOut | null,
  ) => {
    const now = new Date().toISOString()
    const folio = r?.title ?? item.name
    const regId = r?.regulation_id ?? item.id
    const status = r?.status ?? item.status ?? 'Active'
    const effectiveDate = r?.effective_date ?? item.date
    const completedCount = r?.completed_count ?? 0
    const totalCount = r?.total_count ?? 0
    const completionPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

    const lines: string[] = []
    lines.push(`# RBI Audit Package: ${folio}`)
    lines.push('')
    lines.push('---')
    lines.push('')
    lines.push('## Metadata')
    lines.push('')
    lines.push('| Field | Value |')
    lines.push('|-------|-------|')
    lines.push(`| **Folio ID** | ${regId} |`)
    lines.push(`| **Title** | ${folio} |`)
    lines.push(`| **Regulatory Authority** | Reserve Bank of India (RBI) |`)
    lines.push(`| **Status** | ${status} |`)
    lines.push(`| **Effective Date** | ${effectiveDate ?? '—'} |`)
    lines.push(`| **Generated At** | ${now} |`)
    lines.push(`| **Immutability Standard** | PravahOS WORM Audit Log |`)
    lines.push(`| **Snapshot ID** | ${r?.generated_at ? 'from-report' : 'live'} |`)
    lines.push('')
    lines.push('---')
    lines.push('')
    lines.push('## Executive Summary')
    lines.push('')
    lines.push('| Metric | Value |')
    lines.push('|--------|-------|')
    lines.push(`| **Compliance Score** | ${totalCount > 0 ? `${completionPct}%` : '—'} |`)
    lines.push(`| **MAP Completion** | ${completionPct}% (${completedCount}/${totalCount}) |`)
    lines.push(`| **Evidence Coverage** | ${totalCount > 0 ? `${completionPct}%` : '—'} |`)
    lines.push(`| **Total MAPs** | ${totalCount} |`)
    lines.push(`| **Completed MAPs** | ${completedCount} |`)
    lines.push(`| **Open MAPs** | ${totalCount - completedCount} |`)
    lines.push('')
    lines.push('---')
    lines.push('')

    if (r?.maps && r.maps.length > 0) {
      lines.push('## Measurable Action Points (MAPs)')
      lines.push('')
      lines.push('| MAP ID | Description | Status | Department | Confidence | Evidence Attached | Evidence Approved |')
      lines.push('|--------|-------------|--------|------------|------------|-------------------|-------------------|')
      for (const rawMap of r.maps) {
        const m = rawMap as ReportMapRow
        const evAttached = m.evidence_attached_count ?? 0
        const evApproved = m.evidence_approved_count ?? 0
        const dept = m.department ?? m.owner_department_id ?? 'Unassigned'
        lines.push(`| ${m.id.slice(0, 8)} | ${m.description.slice(0, 80)}… | ${m.status} | ${dept} | ${m.confidence ?? '—'} | ${evAttached} | ${evApproved} |`)
      }
      lines.push('')
      lines.push('---')
      lines.push('')

      lines.push('### MAP Details')
      lines.push('')
      for (const rawMap of r.maps) {
        const m = rawMap as ReportMapRow
        const dept = m.department ?? m.owner_department_id ?? 'Unassigned'
        const clauses = Array.isArray(m.source_clauses)
          ? m.source_clauses.join(', ')
          : m.source_clauses ?? ''
        lines.push(`#### MAP: ${m.description}`)
        lines.push('')
        lines.push(`- **ID**: ${m.id}`)
        lines.push(`- **Status**: ${m.status}`)
        lines.push(`- **Department**: ${dept}`)
        lines.push(`- **Confidence**: ${m.confidence ?? '—'}`)
        lines.push(`- **Reasoning**: ${m.reasoning ?? '—'}`)
        lines.push(`- **Source Clauses**: ${clauses || '—'}`)
        lines.push('')

        if (m.evidence && m.evidence.length > 0) {
          lines.push('**Evidence:**')
          lines.push('')
          lines.push('| File Name | Uploaded At | Decision | Approved |')
          lines.push('|-----------|-------------|----------|----------|')
          for (const e of m.evidence) {
            lines.push(`| ${e.file_name} | ${e.uploaded_at ?? '—'} | ${e.decision} | ${e.approved ? 'Yes' : 'No'} |`)
          }
          lines.push('')
        } else {
          lines.push('_No evidence attached_')
          lines.push('')
        }
        lines.push('---')
        lines.push('')
      }
    } else {
      lines.push('## Measurable Action Points (MAPs)')
      lines.push('')
      lines.push('_No MAP data available for this folio._')
      lines.push('')
      lines.push('---')
      lines.push('')
    }

    lines.push('## Departmental Breakdown')
    lines.push('')
    if (report?.maps && report.maps.length > 0) {
      const byDept: Record<string, { total: number; done: number }> = {}
      for (const m of report.maps) {
        const d = m.owner_department_id || 'Unassigned'
        if (!byDept[d]) byDept[d] = { total: 0, done: 0 }
        byDept[d].total += 1
        if (['completed', 'approved'].includes((m.status || '').toLowerCase())) {
          byDept[d].done += 1
        }
      }
      lines.push('| Department | Completion | Open MAPs |')
      lines.push('|------------|------------|-----------|')
      for (const [d, s] of Object.entries(byDept)) {
        const pct = Math.round((s.done / s.total) * 100)
        lines.push(`| ${d} | ${pct}% | ${s.total - s.done} |`)
      }
    } else {
      lines.push('_No departmental MAP data available._')
    }
    lines.push('')
    lines.push('---')
    lines.push('')
    lines.push('## Integrity & Audit Trail')
    lines.push('')
    lines.push('- **Immutability**: All historical reports are frozen under PravahOS WORM (Write Once, Read Many) audit log.')
    lines.push('- **SHA-256 Verification**: Artifact hashes are computed for every obligation, MAP, and evidence record at snapshot creation.')
    lines.push('- **Data Cutoff**: Report reflects state as of the generation timestamp; subsequent edits do not affect this package.')
    lines.push('- **Correlation ID**: Each snapshot carries a correlation ID for end-to-end traceability.')
    lines.push('')
    lines.push('---')
    lines.push('')
    lines.push(`*Generated by PravahOS on ${new Date(now).toLocaleString('en-IN', { dateStyle: 'full', timeStyle: 'long' })}*`)
    lines.push('')

    return lines.join('\n')
  }

  const handleDownload = (item: { id: string; name: string; status?: string; date?: string }) => {
    const r = report && report.regulation_id === item.id ? report : null
    const markdown = generateMarkdownReport(item, r)
    const blob = new Blob([markdown], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `RBI_Audit_Package_${item.name.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 30)}_${item.id.slice(0, 8)}.md`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    toast('info', 'Report download', `${item.name} — audit package Markdown downloaded.`)
  }

  return (
    <div className="space-y-5">
      {/* Canvas Header + Single Action Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#141413] m-0 leading-tight">
            Audit packages
          </h1>
          <p className="text-[13px] text-[#52524E] m-0 mt-1">
            Compile inspection packages by folio and seal immutable WORM audit snapshots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {regList.length > 0 && (
            <Select
              value={activeFolio?.id ?? ''}
              onValueChange={v => {
                setInspectedFolioId(v)
                setReport(null)
              }}
            >
              <SelectTrigger aria-label="Select folio" className="min-w-[220px] max-w-[300px]">
                <SelectValue placeholder="Select circular folio" />
              </SelectTrigger>
              <SelectContent>
                {regList.map(r => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.title ?? r.id.slice(0, 8)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <button
            onClick={() => {
              if (activeFolio) {
                handleDownload({
                  id: activeFolio.id,
                  name: activeFolio.title ?? 'Folio',
                  status: activeFolio.status,
                })
              }
            }}
            disabled={!activeFolio}
            className="h-8.5 px-3 rounded-[6px] border border-[#D0D0C8] bg-white hover:bg-[#F7F7F5] text-[#141413] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5 text-[#52524E]" />
            <span>Export .md</span>
          </button>

          <button
            onClick={handleGenerate}
            disabled={generating || !activeFolio}
            className="h-8.5 px-3.5 rounded-[6px] bg-[#0D9488] hover:bg-[#0F766E] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            <Package className="w-3.5 h-3.5" />
            <span>{generating ? 'Compiling…' : report ? 'Recompile package' : 'Compile package'}</span>
          </button>
        </div>
      </div>

      {/* 4-Cell Distinct Hairline Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E5E5E0] rounded-lg divide-y lg:divide-y-0 divide-x divide-[#E5E5E0]">
        <div className="p-4">
          <span className="text-[12px] font-medium text-[#52524E]">Package readiness</span>
          <div className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#141413] tabular-nums">
            {totalMapsCount > 0 ? `${mapCompletionPct}%` : '—'}
          </div>
          <span className="text-[11.5px] text-[#6B6B65] truncate block">
            {activeFolio?.title ?? 'No folio selected'}
          </span>
        </div>

        <div className="p-4">
          <span className="text-[12px] font-medium text-[#52524E]">Closed MAPs</span>
          <div className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#141413] tabular-nums">
            {report ? `${completedMapsCount} / ${totalMapsCount}` : '—'}
          </div>
          <span className="text-[11.5px] text-[#6B6B65] tabular-nums">
            {report ? `${totalMapsCount - completedMapsCount} remaining open` : 'Compile to calculate'}
          </span>
        </div>

        <div className="p-4">
          <span className="text-[12px] font-medium text-[#52524E]">Verified artifacts</span>
          <div className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#0F766E] tabular-nums">
            {report ? completedMapsCount : '—'}
          </div>
          <span className="text-[11.5px] text-[#6B6B65]">Maker-checker signed off</span>
        </div>

        <div className="p-4">
          <span className="text-[12px] font-medium text-[#52524E]">Frozen snapshots</span>
          <div className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#141413] tabular-nums">
            {snapshotHistory.length}
          </div>
          <span className="text-[11.5px] text-[#6B6B65] font-mono">
            {snapshot ? `Latest ${snapshot.id.slice(0, 8)}…` : 'WORM ledger'}
          </span>
        </div>
      </div>

      {/* Primary Two-Column Workbench */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 7 Cols: Folio Ledger + Departmental Readiness */}
        <Card className="lg:col-span-7 space-y-5">
          {/* Active Package Banner (only when compiled) */}
          {report && (
            <div className="flex items-center justify-between gap-3 p-3 rounded-[6px] bg-[#F0FDFA] border border-[#99F6E4]">
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[#141413] m-0 truncate">
                    {report.title ?? 'Audit package compiled'}
                  </p>
                  <p className="text-[11.5px] text-[#52524E] m-0 tabular-nums">
                    {new Date(report.generated_at).toLocaleDateString('en-IN')} · {report.completed_count}/{report.total_count} MAPs completed
                  </p>
                </div>
              </div>
              <button
                onClick={() => handleDownload({ id: report.regulation_id, name: report.title })}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0F766E] bg-white border border-[#99F6E4] hover:bg-[#F7F7F5] px-2.5 py-1 rounded-[4px] transition-colors shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            </div>
          )}

          {/* Circular Folios Table */}
          <div>
            <SectionHead
              icon={<FileText className="w-[18px] h-[18px]" />}
              title="Circular folios"
              sub="Click any folio to inspect or export its RBI audit package."
              right={
                <span className="text-[12px] text-[#6B6B65] tabular-nums">
                  {regList.length} registered
                </span>
              }
            />

            {regList.length === 0 ? (
              <EmptyState
                icon={<FileText className="w-5 h-5" />}
                title="No folios to report on"
                hint="Register a circular folio to begin generating audit packages."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="pv-table">
                  <thead>
                    <tr>
                      <th>Circular</th>
                      <th>Folio ID</th>
                      <th>Status</th>
                      <th>Date</th>
                      <th className="text-right">Export</th>
                    </tr>
                  </thead>
                  <tbody>
                    {regList.map(r => {
                      const isCurrent = activeFolio?.id === r.id
                      const dateStr = new Date(r.created_at).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                      return (
                        <tr
                          key={r.id}
                          onClick={() => {
                            setInspectedFolioId(r.id)
                            setReport(null)
                          }}
                          className={`cursor-pointer ${isCurrent ? 'bg-[#F0FDFA]' : ''}`}
                        >
                          <td className="max-w-xs">
                            <span className="font-medium text-[#141413] block truncate">
                              {r.title ?? '(untitled)'}
                            </span>
                          </td>
                          <td className="font-mono text-[12px] text-[#52524E] whitespace-nowrap">
                            {r.id.slice(0, 8)}
                          </td>
                          <td>
                            <StatusChip tone={statusToneFor(r.status)}>
                              {r.status}
                            </StatusChip>
                          </td>
                          <td className="text-[12px] text-[#6B6B65] tabular-nums whitespace-nowrap">
                            {dateStr}
                          </td>
                          <td className="text-right whitespace-nowrap">
                            <button
                              onClick={e => {
                                e.stopPropagation()
                                handleDownload({
                                  id: r.id,
                                  name: r.title ?? 'Folio',
                                  status: r.status,
                                  date: dateStr,
                                })
                              }}
                              className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0F766E] hover:underline cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>.md</span>
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Departmental Readiness (Unified single block) */}
          <div className="pt-4 border-t border-[#EFEFEA]">
            <SectionHead
              icon={<BarChart3 className="w-[18px] h-[18px]" />}
              title="Departmental completion"
              sub={`Completion rate against ${BENCHMARK_TARGET}% inspection benchmark.`}
              right={
                <div className="inline-flex items-center bg-[#F7F7F5] p-0.5 rounded-[6px] border border-[#E5E5E0]">
                  {(['attention', 'default', 'highest'] as const).map(mode => (
                    <button
                      key={mode}
                      onClick={() => setDeptSort(mode)}
                      className={`px-2 py-1 rounded-[4px] text-[11.5px] font-medium capitalize transition-colors cursor-pointer ${
                        deptSort === mode
                          ? 'bg-white text-[#141413] border border-[#E5E5E0]'
                          : 'text-[#6B6B65] hover:text-[#141413]'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              }
            />

            {sortedDepts.length === 0 ? (
              <div className="py-6 text-center text-[12.5px] text-[#6B6B65] border border-dashed border-[#D0D0C8] rounded-[6px] bg-[#F7F7F5]">
                Compile the selected folio above to inspect department scores and open MAP counts.
              </div>
            ) : (
              <div className="space-y-3">
                {sortedDepts.map(d => {
                  const isBelowTarget = d.score < BENCHMARK_TARGET
                  return (
                    <div key={d.dept} className="space-y-1.5">
                      <div className="flex items-center justify-between text-[12.5px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-medium text-[#141413]">{d.dept}</span>
                          {isBelowTarget && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#B45309] bg-[#FFFBEB] border border-[#FDE68A] px-1.5 py-0.5 rounded-[4px]">
                              <AlertTriangle className="w-3 h-3" />
                              Below {BENCHMARK_TARGET}%
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 tabular-nums">
                          <span className="text-[11.5px] text-[#6B6B65]">{d.openMaps} open</span>
                          <span className="font-semibold text-[#141413]">{d.score}%</span>
                        </div>
                      </div>
                      <div className="w-full bg-[#EFEFEA] rounded-[2px] h-1.5 overflow-hidden">
                        <div
                          className={`h-full rounded-[2px] transition-[width] duration-300 ${
                            isBelowTarget ? 'bg-[#B45309]' : 'bg-[#0D9488]'
                          }`}
                          style={{ width: `${d.score}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </Card>

        {/* Right 5 Cols: WORM Freeze Controls + Snapshot Registry */}
        <Card className="lg:col-span-5 space-y-5">
          <div data-testid="snapshot-panel">
            <SectionHead
              icon={<Lock className="w-[18px] h-[18px]" />}
              title="Immutable WORM snapshot"
              sub="Seal an approved plan ID to preserve a tamper-proof inspection record."
            />

            <div className="space-y-2.5">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  data-testid="snapshot-plan-input"
                  value={planId}
                  onChange={e => {
                    setPlanId(e.target.value)
                    setConfirmFreeze(false)
                  }}
                  placeholder="Approved plan ID (e.g. plan-q3)"
                  className="flex-1 h-8.5 px-3 text-[12.5px] font-mono bg-[#F7F7F5] border border-[#D0D0C8] rounded-[6px] text-[#141413] placeholder-[#6B6B65] focus:outline-none focus:bg-white focus:border-[#0D9488] transition-colors"
                />
                <button
                  data-testid="freeze-snapshot"
                  onClick={handleFreezeSnapshot}
                  disabled={freezing || !planId.trim()}
                  className="h-8.5 px-3.5 rounded-[6px] bg-[#0D9488] hover:bg-[#0F766E] text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors shrink-0 cursor-pointer disabled:opacity-50"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>{freezing ? 'Freezing…' : confirmFreeze ? 'Confirm freeze' : 'Freeze snapshot'}</span>
                </button>
              </div>

              {confirmFreeze && (
                <div className="p-2.5 rounded-[6px] bg-[#FFFBEB] border border-[#FDE68A] text-[12px] text-[#92400E] flex items-center justify-between gap-2">
                  <span>
                    Confirm freeze for plan <strong className="font-mono">{planId}</strong>?
                  </span>
                  <button
                    onClick={() => setConfirmFreeze(false)}
                    className="text-[11.5px] font-medium underline text-[#92400E] shrink-0 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {snapshot && (
                <div
                  data-testid="snapshot-indicator"
                  className="text-[12px] text-[#0F766E] bg-[#F0FDFA] border border-[#99F6E4] rounded-[6px] px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-1.5 truncate font-mono text-[11.5px]">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {snapshot.id.slice(0, 8)}… · {snapshot.data_cutoff ?? new Date().toISOString().slice(0, 10)}
                    </span>
                  </div>
                  <StatusChip tone="ok">WORM sealed</StatusChip>
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-[#EFEFEA] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-semibold text-[#141413]">Snapshot registry</span>
              <span className="text-[11.5px] text-[#6B6B65] tabular-nums">
                {snapshotHistory.length} sealed
              </span>
            </div>

            {snapshotHistory.length === 0 ? (
              <div className="p-4 rounded-[6px] border border-dashed border-[#D0D0C8] bg-[#F7F7F5] text-center text-[12.5px] text-[#6B6B65]">
                No snapshots frozen in this session yet.
              </div>
            ) : (
              <div className="space-y-2">
                {snapshotHistory.map((s, idx) => (
                  <div
                    key={s.id || idx}
                    className="p-3 rounded-[6px] border border-[#E5E5E0] bg-[#F7F7F5]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[12px] font-medium text-[#141413]">
                        {s.id.slice(0, 14)}…
                      </span>
                      <StatusChip tone="ok">Frozen</StatusChip>
                    </div>
                    <div className="flex items-center justify-between text-[11.5px] text-[#6B6B65] mt-1.5">
                      <span>
                        Plan <span className="font-mono text-[#141413]">{s.plan_id}</span>
                      </span>
                      <span className="tabular-nums">
                        {s.data_cutoff ? s.data_cutoff.slice(0, 10) : 'Current'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <p className="text-[11.5px] text-[#6B6B65] m-0 leading-relaxed">
              WORM guarantee: frozen snapshots preserve state at cutoff and cannot be altered by subsequent MAP updates.
            </p>
          </div>
        </Card>
      </div>
    </div>
  )
}
