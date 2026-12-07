import { useState, useMemo } from 'react'
import { Plus, Search, ArrowRight, AlertCircle, FileText, Inbox, Trash2 } from 'lucide-react'
import { useApp } from '../App'
import { useApi } from '../hooks/useApi'
import { api } from '../lib/api'
import { openFilePicker } from '../lib/fileHelper'
import type { RegulationOut } from '../lib/types'
import CleanDbModal from '../components/CleanDbModal'
import {
  Card,
  StatusChip,
  statusToneFor,
  EmptyState,
} from '../components/ui'

const statusFilters = ['All', 'Active', 'In Progress', 'Review', 'Pending', 'Completed']

export default function RegulationsPage() {
  const { navigate, toast } = useApp()
  const [search, setSearch] = useState('')
  const [filterStatus, setFilterStatus] = useState('All')
  const [uploading, setUploading] = useState(false)
  const [showCleanDbModal, setShowCleanDbModal] = useState(false)

  const {
    data: regulations,
    loading,
    error,
    refetch,
  } = useApi<RegulationOut[]>(
    () => api.get<RegulationOut[]>('/regulations/'),
    [],
  )

  const allRegs = regulations ?? []

  const counts = useMemo(() => {
    const map: Record<string, number> = { All: allRegs.length }
    for (const s of statusFilters.slice(1)) {
      map[s] = allRegs.filter(r => r.status === s).length
    }
    return map
  }, [allRegs])

  const filtered = allRegs.filter(
    r =>
      (filterStatus === 'All' || r.status === filterStatus) &&
      ((r.title ?? '').toLowerCase().includes(search.toLowerCase()) ||
        r.id.toLowerCase().includes(search.toLowerCase())),
  )

  const handleUpload = async () => {
    setUploading(true)
    try {
      const picked = await openFilePicker({
        accept: '.pdf',
        extensions: ['pdf'],
      })
      if (!picked || !picked.blob) {
        setUploading(false)
        return
      }
      const fd = new FormData()
      fd.append('file', picked.blob, picked.fileName)
      const reg = await api.postForm<RegulationOut>('/regulations/', fd)
      toast('success', 'Circular registered', reg.title ?? picked.fileName)
      refetch()
      navigate('regulation-detail', reg.id)
    } catch (err: unknown) {
      toast(
        'error',
        'Upload failed',
        err instanceof Error ? err.message : 'Unknown error',
      )
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Canvas Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#141413] m-0 leading-tight">
            RBI circulars
          </h1>
          <p className="text-[13px] text-[#52524E] m-0 mt-1">
            Manage registered regulatory circulars, intake dates, and folio references.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowCleanDbModal(true)}
            className="h-9 px-3 rounded-[6px] border border-[#FECACA] bg-white hover:bg-[#FEF2F2] text-[#B91C1C] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Reset generated policies, MAP tasks, and audit logs"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clean DB</span>
          </button>
          <button
            onClick={handleUpload}
            disabled={uploading}
            className="h-9 px-3.5 rounded-[6px] bg-[#0D9488] hover:bg-[#0F766E] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>{uploading ? 'Registering…' : 'Register circular'}</span>
          </button>
        </div>
      </div>

      {/* 4-Cell Hairline Summary Ledger */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E5E5E0] rounded-lg divide-y lg:divide-y-0 divide-x divide-[#E5E5E0]">
        <div className="p-4">
          <span className="text-[12px] font-medium text-[#52524E]">Total circulars</span>
          <div className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#141413] tabular-nums">
            {allRegs.length}
          </div>
          <span className="text-[11.5px] text-[#6B6B65]">Registered folios</span>
        </div>
        <div className="p-4">
          <span className="text-[12px] font-medium text-[#52524E]">Active</span>
          <div className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#141413] tabular-nums">
            {counts.Active ?? 0}
          </div>
          <span className="text-[11.5px] text-[#0F766E]">In ongoing tracking</span>
        </div>
        <div className="p-4">
          <span className="text-[12px] font-medium text-[#52524E]">In progress / review</span>
          <div className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#141413] tabular-nums">
            {(counts['In Progress'] ?? 0) + (counts.Review ?? 0) + (counts.Pending ?? 0)}
          </div>
          <span className="text-[11.5px] text-[#B45309]">Awaiting completion</span>
        </div>
        <div className="p-4">
          <span className="text-[12px] font-medium text-[#52524E]">Completed</span>
          <div className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#141413] tabular-nums">
            {counts.Completed ?? 0}
          </div>
          <span className="text-[11.5px] text-[#6B6B65]">Audit-ready folios</span>
        </div>
      </div>

      {/* Main Ledger Card */}
      <Card>
        {/* Toolbar: Underline Status Filter Tabs + Search Input */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#EFEFEA] pb-3 mb-4">
          <div className="flex items-center gap-4 flex-wrap">
            {statusFilters.map(s => {
              const active = filterStatus === s
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setFilterStatus(s)}
                  className={`pb-1.5 -mb-[13px] border-b-2 text-[12.5px] font-medium whitespace-nowrap transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? 'border-[#0D9488] text-[#141413]'
                      : 'border-transparent text-[#6B6B65] hover:text-[#141413]'
                  }`}
                >
                  <span>{s}</span>
                  <span className={`text-[11px] tabular-nums ${active ? 'text-[#0F766E]' : 'text-[#6B6B65]'}`}>
                    {counts[s] ?? 0}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6B65] pointer-events-none" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search title or folio ID…"
              className="w-full h-8.5 pl-8.5 pr-3 text-[12.5px] bg-[#F7F7F5] border border-[#D0D0C8] rounded-[6px] text-[#141413] placeholder-[#6B6B65] focus:outline-none focus:bg-white focus:border-[#0D9488] transition-colors"
              aria-label="Search circulars"
            />
          </div>
        </div>

        {error && (
          <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-[6px] p-3 mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-[12.5px] font-medium text-[#B91C1C]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              onClick={refetch}
              className="px-3 py-1 rounded-[4px] border border-[#FECACA] bg-white hover:bg-[#FEF2F2] text-[#B91C1C] text-[12px] font-medium transition-colors cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Content */}
        {loading ? (
          <div className="flex flex-col gap-2 py-2">
            {[1, 2, 3, 4, 5].map(i => (
              <div key={i} className="h-11 bg-[#F2F2EE] rounded-[6px]" />
            ))}
          </div>
        ) : filtered.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="pv-table">
              <thead>
                <tr>
                  <th>Folio</th>
                  <th>Circular title</th>
                  <th>Status</th>
                  <th>Registered</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(row => (
                  <tr
                    key={row.id}
                    onClick={() => navigate('regulation-detail', row.id)}
                    className="cursor-pointer"
                  >
                    <td className="font-mono text-[12px] text-[#52524E] whitespace-nowrap">
                      {row.id.slice(0, 8)}…
                    </td>
                    <td className="max-w-md">
                      <span className="text-[13px] font-medium text-[#141413] block truncate">
                        {row.title ?? '(untitled)'}
                      </span>
                    </td>
                    <td>
                      <StatusChip tone={statusToneFor(row.status)}>
                        {row.status}
                      </StatusChip>
                    </td>
                    <td className="text-[12.5px] text-[#52524E] tabular-nums whitespace-nowrap">
                      {new Date(row.created_at).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="text-right whitespace-nowrap">
                      <button
                        onClick={e => {
                          e.stopPropagation()
                          navigate('regulation-detail', row.id)
                        }}
                        className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#0F766E] hover:text-[#115E59] hover:underline cursor-pointer"
                      >
                        <span>Open folio</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : allRegs.length === 0 ? (
          <EmptyState
            icon={<Inbox className="w-5 h-5" />}
            title="No circulars registered"
            hint="Register a circular PDF to begin tracking regulatory intake and folios."
            action={
              <button
                onClick={handleUpload}
                disabled={uploading}
                className="h-8.5 px-3.5 rounded-[6px] bg-[#0D9488] hover:bg-[#0F766E] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Register circular</span>
              </button>
            }
          />
        ) : (
          <EmptyState
            icon={<FileText className="w-5 h-5" />}
            title="No matching circulars found"
            hint="Adjust your search keywords or status filter to view registered folios."
            action={
              <button
                onClick={() => {
                  setSearch('')
                  setFilterStatus('All')
                }}
                className="h-8.5 px-3 rounded-[6px] border border-[#D0D0C8] bg-white hover:bg-[#F7F7F5] text-[#141413] text-[12.5px] font-medium transition-colors cursor-pointer"
              >
                Clear filters
              </button>
            }
          />
        )}
      </Card>

      <CleanDbModal
        open={showCleanDbModal}
        onClose={() => setShowCleanDbModal(false)}
        onSuccess={() => refetch()}
      />
    </div>
  )
}
