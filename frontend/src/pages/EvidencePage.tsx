import { useState } from 'react'
import { FileUp, UploadCloud, X, CheckCircle2, FileText, Plus } from 'lucide-react'
import { useApp } from '../App'
import { api, pilotApi } from '../lib/api'
import { openFilePicker } from '../lib/fileHelper'
import EvidenceDecision from '../components/EvidenceDecision'
import type { AssessmentDraftOut, EvidenceReviewState } from '../lib/types'
import { canReviewRole } from '../lib/types'
import { Card, SectionHead, EmptyState } from '../components/ui'

function UploadModal({
  mapId,
  onClose,
  onUploaded,
}: {
  mapId: string | null
  onClose: () => void
  onUploaded: (name: string, evidenceId: string | null) => void
}) {
  const [uploading, setUploading] = useState(false)
  const [done, setDone] = useState(false)
  const [picked, setPicked] = useState<{ fileName: string; blob: Blob } | null>(null)
  const [error, setError] = useState('')

  const handlePick = async () => {
    const file = await openFilePicker({
      accept: '.pdf,.png,.jpg,.xlsx,.docx',
      extensions: ['pdf', 'png', 'jpg', 'jpeg', 'xlsx', 'docx'],
    })
    if (file && file.blob) {
      setPicked({ fileName: file.fileName, blob: file.blob })
    }
  }

  const handleUpload = async () => {
    if (!picked) return
    setUploading(true)
    setError('')
    try {
      let evidenceId: string | null = null
      if (mapId) {
        const fd = new FormData()
        fd.append('file', picked.blob, picked.fileName)
        const res = await api.postForm<Record<string, unknown>>(`/maps/${mapId}/complete`, fd)
        const raw = res as {
          evidence_id?: string
          evidenceId?: string
          id?: string
          evidence?: { id?: string }
        }
        evidenceId =
          raw.evidence_id ??
          raw.evidenceId ??
          raw.evidence?.id ??
          (typeof raw.id === 'string' ? raw.id : null)
      }
      setDone(true)
      onUploaded(picked.fileName, evidenceId)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 bg-[#141413]/45 z-50 flex items-center justify-center p-4"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="bg-white rounded-lg border border-[#E5E5E0] p-6 w-full max-w-md shadow-[var(--shadow-pop)]">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-[18px] font-semibold text-[#141413] m-0">
              Upload evidence
            </h2>
            <p className="text-[12.5px] text-[#52524E] m-0 mt-1">
              Filed under maker–checker — a different approver must approve.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-[6px] border border-[#E5E5E0] bg-[#F7F7F5] hover:bg-[#EAEAE4] text-[#52524E] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {done ? (
          <div className="text-center py-6">
            <div className="w-11 h-11 rounded-lg bg-[#F0FDFA] border border-[#99F6E4] text-[#0D9488] flex items-center justify-center mx-auto mb-3">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <p data-testid="upload-awaiting-approval" className="text-[14.5px] font-semibold text-[#141413] m-0">
              File submitted — awaiting approval
            </p>
            <p className="text-[12.5px] text-[#52524E] mt-1.5 mb-0">
              A different approver must approve before this item can complete.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {!picked ? (
              <button
                onClick={handlePick}
                className="w-full border border-dashed border-[#D0D0C8] hover:border-[#0D9488] rounded-[6px] p-6 text-center cursor-pointer bg-[#F7F7F5] hover:bg-[#F0FDFA]/50 transition-colors flex flex-col items-center justify-center gap-2 group"
              >
                <div className="w-9 h-9 rounded-[6px] bg-white border border-[#E5E5E0] group-hover:border-[#99F6E4] text-[#52524E] group-hover:text-[#0D9488] flex items-center justify-center transition-colors">
                  <UploadCloud className="w-4.5 h-4.5" />
                </div>
                <div>
                  <p className="text-[13px] font-medium text-[#141413] m-0">Select a file</p>
                  <p className="text-[12px] text-[#6B6B65] mt-0.5 m-0">PDF, DOC, XLS, PNG, JPG · Max 20 MB</p>
                </div>
              </button>
            ) : (
              <div className="flex items-center gap-3 p-3 rounded-[6px] bg-[#F7F7F5] border border-[#E5E5E0]">
                <div className="w-8 h-8 rounded-[4px] bg-white border border-[#E5E5E0] text-[#0D9488] flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-medium text-[#141413] m-0 truncate">{picked.fileName}</p>
                  <p className="text-[11.5px] text-[#6B6B65] m-0 tabular-nums">
                    {(picked.blob.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>
                <button
                  onClick={() => setPicked(null)}
                  className="w-6 h-6 rounded-[4px] flex items-center justify-center text-[#6B6B65] hover:text-[#141413] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {!mapId && (
              <p className="text-[12px] text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-[6px] p-2.5 m-0">
                No MAP in context — open a MAP and use “Upload Evidence” to link this file.
              </p>
            )}
            {error && (
              <p className="text-[12px] text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-[6px] p-2.5 m-0">
                {error}
              </p>
            )}

            <div className="flex gap-2 pt-1">
              <button
                onClick={handleUpload}
                disabled={uploading || !picked}
                className="flex-1 h-9 rounded-[6px] bg-[#0D9488] hover:bg-[#0F766E] text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                {uploading ? 'Filing…' : 'Submit evidence'}
              </button>
              <button
                onClick={onClose}
                className="px-4 h-9 rounded-[6px] border border-[#D0D0C8] bg-white hover:bg-[#F7F7F5] text-[#141413] text-[12.5px] font-medium transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

interface SessionUpload {
  name: string
  time: string
  ext: string
  evidenceId: string | null
  state: EvidenceReviewState
  assessment: AssessmentDraftOut | null
}

export default function EvidencePage() {
  const { toast, selectedId, user } = useApp()
  const [showUpload, setShowUpload] = useState(false)
  const [recentUploads, setRecentUploads] = useState<SessionUpload[]>([])
  const [deciding, setDeciding] = useState<string | null>(null)
  const canDecide = canReviewRole(user?.role)

  const handleDecision = async (index: number, decision: 'APPROVED' | 'REJECTED', rationale?: string) => {
    const item = recentUploads[index]
    if (!item?.evidenceId) {
      toast('warning', 'No evidence ID', 'This upload is not linked to a server-side evidence record yet.')
      return
    }
    setDeciding(item.name)
    try {
      await pilotApi.approveEvidence(item.evidenceId, { decision, rationale })
      setRecentUploads(prev => prev.map((u, i) =>
        i === index ? { ...u, state: decision === 'APPROVED' ? 'approved' : 'rejected' } : u,
      ))
      toast(decision === 'APPROVED' ? 'success' : 'warning', decision === 'APPROVED' ? 'Evidence approved' : 'Evidence rejected')
    } catch (err: unknown) {
      toast('error', 'Decision failed', err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setDeciding(null)
    }
  }

  return (
    <>
      {showUpload && (
        <UploadModal
          mapId={selectedId}
          onClose={() => setShowUpload(false)}
          onUploaded={(name, evidenceId) => {
            const ext = name.split('.').pop()?.toUpperCase() ?? 'FILE'
            setRecentUploads(prev => [{ name, time: 'just now', ext, evidenceId, state: 'file-submitted', assessment: null }, ...prev])
            toast('success', 'Evidence submitted', `${name} filed — awaiting a different approver`)
          }}
        />
      )}

      <div className="space-y-5">
        {/* Canvas Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#141413] m-0 leading-tight">
              Evidence vault
            </h1>
            <p className="text-[13px] text-[#52524E] m-0 mt-1">
              Submitted evidence files and maker-checker review status.
            </p>
          </div>

          <button
            onClick={() => setShowUpload(true)}
            className="h-9 px-3.5 rounded-[6px] bg-[#0D9488] hover:bg-[#0F766E] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>File evidence</span>
          </button>
        </div>

        {/* 4-Cell Hairline Summary Ledger */}
        <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E5E5E0] rounded-lg divide-y lg:divide-y-0 divide-x divide-[#E5E5E0]">
          <div className="p-4">
            <span className="text-[12px] font-medium text-[#52524E]">Session filings</span>
            <div className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#141413] tabular-nums">
              {recentUploads.length}
            </div>
            <span className="text-[11.5px] text-[#6B6B65]">Files submitted this session</span>
          </div>
          <div className="p-4">
            <span className="text-[12px] font-medium text-[#52524E]">Accepted types</span>
            <div className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#141413] tabular-nums">
              5
            </div>
            <span className="text-[11.5px] text-[#6B6B65]">PDF · DOC · XLS · PNG · JPG</span>
          </div>
          <div className="p-4">
            <span className="text-[12px] font-medium text-[#52524E]">Max file size</span>
            <div className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#141413] tabular-nums">
              20 MB
            </div>
            <span className="text-[11.5px] text-[#6B6B65]">Per-file upload limit</span>
          </div>
          <div className="p-4">
            <span className="text-[12px] font-medium text-[#52524E]">MAP linkage</span>
            <div className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#141413]">
              {selectedId ? 'Linked' : '—'}
            </div>
            <span className="text-[11.5px] text-[#6B6B65]">
              {selectedId ? (
                <>
                  Folio <span className="font-mono text-[#141413]">{selectedId.slice(0, 8)}…</span> in context
                </>
              ) : (
                'Open a MAP to link filings'
              )}
            </span>
          </div>
        </div>

        {/* Evidence Vault Card */}
        <Card>
          <SectionHead
            icon={<FileText className="w-[18px] h-[18px]" />}
            title="Session filings"
            sub={
              selectedId ? (
                <>
                  Filing against MAP{' '}
                  <strong className="font-mono text-[#141413]">{selectedId.slice(0, 8)}…</strong>{' '}
                  — approval requires a different approver.
                </>
              ) : (
                'Open a MAP task and attach supporting evidence for maker-checker review.'
              )
            }
          />

          {recentUploads.length > 0 ? (
            <div className="flex flex-col gap-3">
              {recentUploads.map((ev, i) => (
                <div
                  key={i}
                  data-testid="session-upload"
                  data-state={ev.state}
                  className="rounded-[6px] p-3.5 bg-[#F7F7F5] border border-[#E5E5E0] flex flex-col gap-2.5"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-[11px] font-medium bg-white border border-[#E5E5E0] rounded-[4px] px-2 py-0.5 text-[#52524E] shrink-0">
                      {ev.ext}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-medium text-[#141413] m-0 truncate">
                        {ev.name}
                      </p>
                      <p className="text-[11.5px] text-[#6B6B65] m-0">
                        {ev.time}
                      </p>
                    </div>
                  </div>
                  <div>
                    <EvidenceDecision
                      state={ev.state}
                      assessment={ev.assessment}
                      canDecide={canDecide}
                      busy={deciding === ev.name}
                      onApprove={rationale => void handleDecision(i, 'APPROVED', rationale)}
                      onReject={rationale => void handleDecision(i, 'REJECTED', rationale)}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={<FileUp className="w-5 h-5" />}
              title="No evidence filed yet"
              hint="Attach supporting documents to a MAP task. Every filing enters the maker-checker review workflow."
              action={
                <button
                  onClick={() => setShowUpload(true)}
                  className="h-8.5 px-3.5 rounded-[6px] bg-[#0D9488] hover:bg-[#0F766E] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>File evidence</span>
                </button>
              }
            />
          )}
        </Card>
      </div>
    </>
  )
}
