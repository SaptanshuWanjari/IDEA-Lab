import { useState, useMemo, useRef, useEffect } from 'react'
import {
  LayoutList,
  Kanban as KanbanIcon,
  Search,
  X,
  AlertCircle,
  Clock,
  ArrowRight,
  MoreVertical,
  Calendar,
  FileText,
  RotateCcw,
  UploadCloud,
  CheckCircle2,
  ListTodo,
  ExternalLink,
  ArrowUpRight,
  AlertTriangle,
} from 'lucide-react'
import { useApp } from '../App'
import { useApi } from '../hooks/useApi'
import { api } from '../lib/api'
import type { MAPOut } from '../lib/types'
import { StatusChip, EmptyState } from '../components/ui'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/Select'
import {
  OFFICERS,
  enrichBackendMap,
  type KanbanTask,
  type PriorityLevel,
  type WorkflowStatus,
  type Officer,
} from '../data/mapDemoData'

interface ColumnMeta {
  id: WorkflowStatus
  label: string
  sub: string
  dotClass: string
}

const COLUMNS: ColumnMeta[] = [
  {
    id: 'Pending',
    label: 'Pending',
    sub: 'Intake and awaiting assignment',
    dotClass: 'bg-[#6B6B65]',
  },
  {
    id: 'InProgress',
    label: 'In Progress',
    sub: 'Active remediation underway',
    dotClass: 'bg-[#D97706]',
  },
  {
    id: 'Completed',
    label: 'Completed',
    sub: 'Evidence verified and signed off',
    dotClass: 'bg-[#0D9488]',
  },
  {
    id: 'Rejected',
    label: 'Rejected',
    sub: 'Returned for revision',
    dotClass: 'bg-[#B91C1C]',
  },
]

function PriorityIndicator({ priority }: { priority: PriorityLevel }) {
  const styles: Record<PriorityLevel, { text: string; dot: string }> = {
    Critical: { text: 'text-[#991B1B]', dot: 'bg-[#991B1B]' },
    High: { text: 'text-[#B91C1C]', dot: 'bg-[#B91C1C]' },
    Medium: { text: 'text-[#92400E]', dot: 'bg-[#D97706]' },
    Low: { text: 'text-[#52524E]', dot: 'bg-[#8A8A82]' },
  }
  const s = styles[priority] ?? styles.Low
  return (
    <span className={`inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap ${s.text}`}>
      <span className={`w-1.5 h-1.5 rounded-[1px] shrink-0 ${s.dot}`} aria-hidden="true" />
      <span>{priority}</span>
    </span>
  )
}

function statusChipTone(status: WorkflowStatus): 'ok' | 'bad' | 'warn' | 'neutral' {
  if (status === 'Completed') return 'ok'
  if (status === 'Rejected') return 'bad'
  if (status === 'InProgress') return 'warn'
  return 'neutral'
}

function ErrorBanner({ msg, onRetry }: { msg: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="bg-[#FEF2F2] border border-[#FECACA] rounded-md px-4 py-3 flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-2 text-[13px] font-medium text-[#991B1B]">
        <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0" strokeWidth={1.75} aria-hidden="true" />
        <span>{msg}</span>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="px-3 h-7 rounded border border-[#FECACA] bg-white hover:bg-[#FEF2F2] text-[#991B1B] text-[12px] font-medium transition-colors cursor-pointer"
      >
        Retry
      </button>
    </div>
  )
}

function TaskDetailDrawer({
  task,
  onClose,
  onTransition,
  onReassign,
  onOpenReview,
  onOpenEvidence,
}: {
  task: KanbanTask | null
  onClose: () => void
  onTransition: (taskId: string, targetStatus: WorkflowStatus, reason?: string) => void
  onReassign: (taskId: string, officer: Officer) => void
  onOpenReview: (taskId: string) => void
  onOpenEvidence: (taskId: string) => void
}) {
  const [rejectReason, setRejectReason] = useState('')
  const [showRejectBox, setShowRejectBox] = useState(false)

  useEffect(() => {
    if (!task) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [task, onClose])

  if (!task) return null

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`MAP details for ${task.id}`}
    >
      <div
        className="fixed inset-0 bg-[#141413]/40"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-xl bg-white h-full shadow-[var(--shadow-pop)] flex flex-col border-l border-[#E5E5E0] z-10">
        <div className="px-6 py-4 border-b border-[#E5E5E0] flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="font-mono text-[12px] font-medium text-[#52524E] bg-[#F7F7F5] border border-[#E5E5E0] px-2 py-0.5 rounded">
              {task.id}
            </span>
            <PriorityIndicator priority={task.priority} />
            <StatusChip tone={statusChipTone(task.status)}>
              {task.status === 'InProgress' ? 'In Progress' : task.status}
            </StatusChip>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded flex items-center justify-center text-[#6B6B65] hover:text-[#141413] hover:bg-[#F2F2EE] transition-colors cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6 pv-kanban-scroll">
          <div>
            <div className="text-[12.5px] font-medium text-[#0F766E] mb-1.5 flex items-center gap-1.5 flex-wrap">
              <span>{task.circular_title}</span>
              <span className="text-[#D0D0C8]" aria-hidden="true">·</span>
              <span className="text-[#6B6B65] font-normal">{task.department}</span>
            </div>
            <h2 className="text-[17px] font-semibold text-[#141413] leading-snug m-0">
              {task.description}
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-4 p-4 rounded-md bg-[#F7F7F5] border border-[#E5E5E0]">
            <div>
              <div className="text-[12px] font-medium text-[#6B6B65] mb-1.5">
                Owner
              </div>
              <div className="flex items-center gap-2.5">
                <div className="w-6 h-6 rounded bg-[#EAEAE4] text-[#141413] flex items-center justify-center text-[11px] font-semibold shrink-0">
                  {task.owner.avatar}
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[#141413] m-0 leading-tight truncate">
                    {task.owner.name}
                  </p>
                  <p className="text-[12px] text-[#6B6B65] m-0 truncate">
                    {task.owner.role}
                  </p>
                </div>
              </div>
            </div>

            <div>
              <div className="text-[12px] font-medium text-[#6B6B65] mb-1.5">
                Deadline and effort
              </div>
              <div className="flex items-center gap-1.5 text-[13px] text-[#141413] tabular-nums flex-wrap">
                <Calendar className="w-3.5 h-3.5 text-[#6B6B65] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="font-medium">{task.due_label}</span>
                {task.is_overdue && (
                  <span className="text-[12px] font-medium text-[#B91C1C]">
                    +{task.overdue_days}d overdue
                  </span>
                )}
              </div>
              <div className="text-[12px] text-[#6B6B65] tabular-nums mt-0.5">
                {task.estimated_days} days estimated effort
              </div>
            </div>
          </div>

          <div>
            <h4 className="text-[13px] font-semibold text-[#141413] mb-2 flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#0D9488]" strokeWidth={1.75} aria-hidden="true" />
              <span>Regulatory clauses</span>
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {task.source_clauses.map((clause, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded text-[12px] font-mono font-medium bg-[#F7F7F5] text-[#141413] border border-[#E5E5E0]"
                >
                  {clause}
                </span>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-[13px] font-semibold text-[#141413] m-0 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#0D9488]" strokeWidth={1.75} aria-hidden="true" />
                <span>Required evidence</span>
              </h4>
              <button
                type="button"
                onClick={() => onOpenEvidence(task.id)}
                className="text-[12.5px] font-medium text-[#0D9488] hover:text-[#0F766E] inline-flex items-center gap-1.5 bg-transparent border-0 p-0 cursor-pointer"
              >
                <UploadCloud className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Upload in Vault</span>
              </button>
            </div>
            <div className="p-3.5 rounded bg-[#F7F7F5] border border-[#E5E5E0] text-[13px] text-[#52524E] leading-relaxed">
              {task.evidence_required}
            </div>
          </div>

          <div>
            <h4 className="text-[13px] font-semibold text-[#141413] mb-2">
              Reassign officer
            </h4>
            <div className="grid grid-cols-2 gap-2">
              {OFFICERS.slice(0, 4).map(officer => {
                const isSelected = task.owner.id === officer.id
                return (
                  <button
                    key={officer.id}
                    type="button"
                    onClick={() => onReassign(task.id, officer)}
                    className={`p-2.5 rounded border text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#0D9488] bg-[#F0FDFA]'
                        : 'border-[#E5E5E0] bg-white hover:bg-[#F7F7F5]'
                    }`}
                  >
                    <div className="w-6 h-6 rounded bg-[#EAEAE4] text-[#141413] flex items-center justify-center text-[11px] font-semibold shrink-0">
                      {officer.avatar}
                    </div>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-medium text-[#141413] m-0 truncate">
                        {officer.name}
                      </p>
                      <p className="text-[12px] text-[#6B6B65] m-0 truncate">
                        {officer.dept}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E5E5E0]">
            <h4 className="text-[13px] font-semibold text-[#141413] mb-2.5">
              Workflow actions
            </h4>

            <div className="flex flex-wrap gap-2">
              {task.status !== 'InProgress' && (
                <button
                  type="button"
                  onClick={() => onTransition(task.id, 'InProgress')}
                  className="pv-btn-outline"
                >
                  Move to In Progress
                </button>
              )}

              {task.status !== 'Completed' && (
                <button
                  type="button"
                  onClick={() => onTransition(task.id, 'Completed')}
                  className="pv-btn-primary"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Mark as Completed</span>
                </button>
              )}

              {task.status !== 'Pending' && (
                <button
                  type="button"
                  onClick={() => onTransition(task.id, 'Pending')}
                  className="pv-btn-outline"
                >
                  Return to Pending
                </button>
              )}

              {task.status !== 'Rejected' && (
                <button
                  type="button"
                  onClick={() => setShowRejectBox(!showRejectBox)}
                  className="h-8 px-3 rounded bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA] text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Return for Revision</span>
                </button>
              )}
            </div>

            {showRejectBox && (
              <div className="mt-3 p-3.5 rounded bg-[#FEF2F2] border border-[#FECACA]">
                <label
                  htmlFor="drawer-reject-reason"
                  className="block text-[12px] font-medium text-[#991B1B] mb-1.5"
                >
                  Reason for revision or rejection
                </label>
                <textarea
                  id="drawer-reject-reason"
                  value={rejectReason}
                  onChange={e => setRejectReason(e.target.value)}
                  placeholder="Explain required corrections or missing compliance evidence..."
                  rows={2}
                  className="w-full text-[13px] p-2.5 rounded border border-[#FECACA] bg-white text-[#141413] outline-none focus:border-[#B91C1C]"
                />
                <div className="mt-2.5 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRejectBox(false)}
                    className="pv-btn-ghost"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onTransition(task.id, 'Rejected', rejectReason || 'Returned for revision')
                      setShowRejectBox(false)
                      setRejectReason('')
                    }}
                    className="h-8 px-3 bg-[#B91C1C] hover:bg-[#991B1B] text-white text-[12.5px] font-medium rounded border-0 cursor-pointer transition-colors"
                  >
                    Confirm rejection
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#E5E5E0]">
            <h4 className="text-[13px] font-semibold text-[#141413] mb-3">
              Activity and audit trail
            </h4>
            <div className="space-y-3">
              {task.history?.map((event, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-[13px]">
                  <div className="w-1.5 h-1.5 rounded-[1px] bg-[#0D9488] mt-2 shrink-0" aria-hidden="true" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-[#141413] m-0">
                      {event.action}
                    </p>
                    {event.notes && (
                      <p className="text-[#52524E] text-[12.5px] m-0 mt-0.5">
                        {event.notes}
                      </p>
                    )}
                    <p className="text-[12px] text-[#6B6B65] tabular-nums m-0 mt-0.5">
                      {event.actor} · {event.timestamp}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-[#E5E5E0] bg-[#F7F7F5] flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => onOpenReview(task.id)}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0D9488] hover:text-[#0F766E] bg-transparent border-0 p-0 cursor-pointer"
          >
            <span>Open Full Maker-Checker Review</span>
            <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="pv-btn-outline"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

function ReasonModal({
  isOpen,
  title,
  subtitle,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  isOpen: boolean
  title: string
  subtitle: string
  confirmLabel: string
  onConfirm: (reason: string) => void
  onCancel: () => void
}) {
  const [reason, setReason] = useState('')

  useEffect(() => {
    if (!isOpen) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [isOpen, onCancel])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reason-modal-title"
    >
      <div className="fixed inset-0 bg-[#141413]/40" onClick={onCancel} aria-hidden="true" />
      <div className="relative w-full max-w-md bg-white rounded-md shadow-[var(--shadow-pop)] border border-[#E5E5E0] p-5 z-10">
        <h3 id="reason-modal-title" className="text-[15px] font-semibold text-[#141413] m-0 mb-1">
          {title}
        </h3>
        <p className="text-[13px] text-[#52524E] m-0 mb-3.5">{subtitle}</p>

        <textarea
          value={reason}
          onChange={e => setReason(e.target.value)}
          placeholder="State reason or rationale for audit trail..."
          rows={3}
          aria-label="Audit justification"
          className="w-full text-[13px] p-2.5 rounded border border-[#D0D0C8] bg-[#F7F7F5] focus:bg-white focus:border-[#0D9488] outline-none transition-colors"
          autoFocus
        />

        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="pv-btn-outline"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(reason)
              setReason('')
            }}
            className="pv-btn-primary"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

function KanbanCard({
  task,
  isDragging,
  onDragStart,
  onDragEnd,
  onClick,
  onQuickTransition,
  onOpenReview,
}: {
  task: KanbanTask
  isDragging: boolean
  onDragStart: (e: React.DragEvent) => void
  onDragEnd: (e: React.DragEvent) => void
  onClick: () => void
  onQuickTransition: (status: WorkflowStatus) => void
  onOpenReview: () => void
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [menuOpen])

  return (
    <div
      data-testid="map-task-row"
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
      className={`pv-kanban-card group relative bg-white rounded border border-[#E5E5E0] p-3.5 cursor-pointer select-none ${
        isDragging ? 'is-dragging' : ''
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="font-mono text-[12px] font-medium text-[#6B6B65] tracking-tight">
          {task.id}
        </span>
        <div className="flex items-center gap-2">
          <PriorityIndicator priority={task.priority} />

          <div className="relative" ref={menuRef} onClick={e => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className="w-6 h-6 rounded flex items-center justify-center text-[#6B6B65] hover:text-[#141413] hover:bg-[#F2F2EE] transition-colors cursor-pointer"
              aria-label="Card actions"
            >
              <MoreVertical className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>

            {menuOpen && (
              <div className="absolute right-0 top-7 w-44 bg-white rounded-md shadow-[var(--shadow-pop)] border border-[#E5E5E0] py-1 z-30 text-[12.5px] font-medium text-[#141413]">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    onClick()
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#F7F7F5] flex items-center gap-2 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5 text-[#6B6B65]" strokeWidth={1.75} />
                  <span>View details</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    onOpenReview()
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#F7F7F5] flex items-center gap-2 text-[#0D9488] cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#0D9488]" strokeWidth={1.75} />
                  <span>Review queue</span>
                </button>

                <div className="my-1 border-t border-[#EFEFEA]" />
                <div className="px-3 py-1 text-[12px] font-medium text-[#6B6B65]">
                  Move to
                </div>

                {task.status !== 'Pending' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      onQuickTransition('Pending')
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[#F7F7F5] text-[#52524E] cursor-pointer"
                  >
                    Pending
                  </button>
                )}
                {task.status !== 'InProgress' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      onQuickTransition('InProgress')
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[#F7F7F5] text-[#92400E] cursor-pointer"
                  >
                    In Progress
                  </button>
                )}
                {task.status !== 'Completed' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      onQuickTransition('Completed')
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[#F7F7F5] text-[#0F766E] cursor-pointer"
                  >
                    Completed
                  </button>
                )}
                {task.status !== 'Rejected' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false)
                      onQuickTransition('Rejected')
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-[#F7F7F5] text-[#B91C1C] cursor-pointer"
                  >
                    Rejected / Revision
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <h3 className="text-[13.5px] font-semibold text-[#141413] m-0 mb-1 leading-snug line-clamp-2 group-hover:text-[#0D9488] transition-colors">
        {task.description}
      </h3>

      <p className="text-[12px] text-[#52524E] m-0 mb-3 truncate">
        {task.circular_title}
      </p>

      <div className="border-t border-[#EFEFEA] pt-2.5 flex items-center justify-between gap-2 text-[12px]">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-6 h-6 rounded bg-[#EAEAE4] text-[#141413] flex items-center justify-center text-[11px] font-semibold shrink-0"
            title={`${task.owner.name} (${task.owner.role})`}
          >
            {task.owner.avatar}
          </div>
          <div className="min-w-0">
            <p className="text-[12.5px] font-medium text-[#141413] m-0 truncate leading-tight">
              {task.owner.name}
            </p>
            <p className="text-[12px] text-[#6B6B65] m-0 truncate leading-tight">
              {task.department}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0 tabular-nums">
          <p
            className={`text-[12.5px] font-medium m-0 leading-tight ${
              task.is_overdue ? 'text-[#B91C1C]' : 'text-[#141413]'
            }`}
          >
            {task.due_label}
          </p>
          <p
            className={`text-[12px] m-0 leading-tight ${
              task.is_overdue ? 'text-[#B91C1C]' : 'text-[#6B6B65]'
            }`}
          >
            {task.is_overdue
              ? `+${task.overdue_days}d late`
              : task.due_in_days === 0
                ? 'Due today'
                : task.due_in_days != null
                  ? `In ${task.due_in_days}d`
                  : 'On track'}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between text-[12px] text-[#6B6B65] pt-2 mt-2.5 border-t border-[#EFEFEA] tabular-nums">
        <div className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-[#6B6B65]" strokeWidth={1.75} aria-hidden="true" />
          <span>{task.estimated_days}d effort</span>
        </div>
        <ArrowUpRight className="w-4 h-4 text-[#6B6B65] group-hover:text-[#0D9488] transition-colors" strokeWidth={1.75} aria-hidden="true" />
      </div>
    </div>
  )
}

export default function MapTasksPage() {
  const { navigate, selectedId } = useApp()
  const [view, setView] = useState<'kanban' | 'list'>('kanban')

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedOwner, setSelectedOwner] = useState<string>('All')
  const [selectedPriority, setSelectedPriority] = useState<string>('All')
  const [selectedDept, setSelectedDept] = useState<string>('All')
  const [selectedDeadline, setSelectedDeadline] = useState<'All' | 'Overdue' | 'DueSoon'>('All')
  const [sortBy, setSortBy] = useState<'deadline' | 'priority' | 'effort' | 'id'>('deadline')

  const [tasks, setTasks] = useState<KanbanTask[]>([])
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null)
  const [dragOverCol, setDragOverCol] = useState<WorkflowStatus | null>(null)
  const [activeDrawerTask, setActiveDrawerTask] = useState<KanbanTask | null>(null)

  const [reasonModal, setReasonModal] = useState<{
    isOpen: boolean
    taskId: string
    targetStatus: WorkflowStatus
  }>({ isOpen: false, taskId: '', targetStatus: 'Pending' })

  const { data: apiMaps, loading, error, refetch } = useApi<MAPOut[]>(
    () => {
      const qs = selectedId ? `?regulation_id=${selectedId}` : ''
      return api.get<MAPOut[]>(`/maps/${qs}`)
    },
    [selectedId],
  )

  useEffect(() => {
    if (apiMaps !== undefined && apiMaps !== null) {
      const enriched = apiMaps.map((m, idx) => enrichBackendMap(m, idx, OFFICERS))
      setTasks(enriched)
    } else if (error) {
      setTasks([])
    }
  }, [apiMaps, error, selectedId])

  const availableDepts = useMemo(
    () => Array.from(new Set(tasks.map(t => t.department).filter(Boolean))).sort(),
    [tasks],
  )
  const availableOwners = useMemo(() => {
    const map = new Map<string, Officer>()
    for (const t of tasks) {
      if (t.owner?.name && !map.has(t.owner.name)) map.set(t.owner.name, t.owner)
    }
    return Array.from(map.values())
  }, [tasks])

  const filteredTasks = useMemo(() => {
    return tasks.filter(task => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const match =
          task.id.toLowerCase().includes(q) ||
          task.description.toLowerCase().includes(q) ||
          task.circular_title.toLowerCase().includes(q) ||
          task.owner.name.toLowerCase().includes(q) ||
          task.department.toLowerCase().includes(q)
        if (!match) return false
      }

      if (selectedOwner !== 'All' && task.owner.name !== selectedOwner) return false
      if (selectedPriority !== 'All' && task.priority !== selectedPriority) return false
      if (selectedDept !== 'All' && task.department !== selectedDept) return false
      if (selectedDeadline === 'Overdue' && !task.is_overdue) return false
      if (selectedDeadline === 'DueSoon' && !(task.due_in_days != null && task.due_in_days <= 7)) {
        return false
      }

      return true
    }).sort((a, b) => {
      if (sortBy === 'deadline') {
        if (a.is_overdue && !b.is_overdue) return -1
        if (!a.is_overdue && b.is_overdue) return 1
        return (b.overdue_days || 0) - (a.overdue_days || 0)
      }
      if (sortBy === 'priority') {
        const pOrder: Record<PriorityLevel, number> = { Critical: 4, High: 3, Medium: 2, Low: 1 }
        return pOrder[b.priority] - pOrder[a.priority]
      }
      if (sortBy === 'effort') {
        return b.estimated_days - a.estimated_days
      }
      return a.id.localeCompare(b.id)
    })
  }, [tasks, searchQuery, selectedOwner, selectedPriority, selectedDept, selectedDeadline, sortBy])

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedOwner !== 'All' ||
    selectedPriority !== 'All' ||
    selectedDept !== 'All' ||
    selectedDeadline !== 'All'

  const clearFilters = () => {
    setSearchQuery('')
    setSelectedOwner('All')
    setSelectedPriority('All')
    setSelectedDept('All')
    setSelectedDeadline('All')
  }

  const handleDragStart = (taskId: string, e: React.DragEvent) => {
    e.dataTransfer.setData('text/plain', taskId)
    setDraggingTaskId(taskId)
  }

  const handleDragEnd = () => {
    setDraggingTaskId(null)
    setDragOverCol(null)
  }

  const handleDrop = (targetCol: WorkflowStatus) => {
    if (!draggingTaskId) return
    const task = tasks.find(t => t.id === draggingTaskId)
    if (!task || task.status === targetCol) {
      setDraggingTaskId(null)
      setDragOverCol(null)
      return
    }

    if (targetCol === 'Rejected') {
      setReasonModal({
        isOpen: true,
        taskId: draggingTaskId,
        targetStatus: 'Rejected',
      })
      setDraggingTaskId(null)
      setDragOverCol(null)
      return
    }

    updateTaskStatus(draggingTaskId, targetCol)
    setDraggingTaskId(null)
    setDragOverCol(null)
  }

  const updateTaskStatus = (taskId: string, targetStatus: WorkflowStatus, reason?: string) => {
    setTasks(prev =>
      prev.map(t => {
        if (t.id === taskId) {
          const updatedHistory = [
            ...(t.history || []),
            {
              action: `Transitioned to ${targetStatus === 'InProgress' ? 'In Progress' : targetStatus}`,
              actor: 'Compliance Officer (You)',
              timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
              notes: reason || undefined,
            },
          ]
          return {
            ...t,
            status: targetStatus,
            is_overdue: targetStatus === 'Completed' ? false : t.is_overdue,
            history: updatedHistory,
          }
        }
        return t
      }),
    )

    if (activeDrawerTask && activeDrawerTask.id === taskId) {
      setActiveDrawerTask(prev => prev ? { ...prev, status: targetStatus } : null)
    }
  }

  const handleReassign = (taskId: string, newOfficer: Officer) => {
    setTasks(prev =>
      prev.map(t => {
        if (t.id === taskId) {
          const updatedHistory = [
            ...(t.history || []),
            {
              action: `Reassigned to ${newOfficer.name}`,
              actor: 'Compliance Officer (You)',
              timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
            },
          ]
          return {
            ...t,
            owner: newOfficer,
            department: newOfficer.dept,
            history: updatedHistory,
          }
        }
        return t
      }),
    )

    if (activeDrawerTask && activeDrawerTask.id === taskId) {
      setActiveDrawerTask(prev =>
        prev
          ? {
              ...prev,
              owner: newOfficer,
              department: newOfficer.dept,
            }
          : null,
      )
    }
  }

  const countsByStatus = useMemo(() => {
    const counts: Record<WorkflowStatus, number> = {
      Pending: 0,
      InProgress: 0,
      Completed: 0,
      Rejected: 0,
    }
    for (const t of tasks) counts[t.status] += 1
    return counts
  }, [tasks])

  const subtitle = selectedId
    ? `Scoped to circular ${selectedId.slice(0, 12)}... · ${filteredTasks.length} of ${tasks.length} MAPs shown.`
    : hasActiveFilters
      ? `Showing ${filteredTasks.length} of ${tasks.length} Measurable Action Points.`
      : `${tasks.length} Measurable Action Points tracked across owners and due dates.`

  return (
    <div className="space-y-5 w-full">
      {/* Page Title & View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="pv-h1">MAP Tasks</h1>
          <p className="pv-sub">{subtitle}</p>
        </div>

        <div
          role="group"
          aria-label="Task view mode"
          className="inline-flex items-center bg-[#F7F7F5] border border-[#E5E5E0] rounded p-0.5 self-start sm:self-auto shrink-0"
        >
          <button
            type="button"
            onClick={() => setView('kanban')}
            aria-pressed={view === 'kanban'}
            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-[3px] text-[13px] font-medium transition-colors cursor-pointer ${
              view === 'kanban'
                ? 'bg-white text-[#141413] border border-[#E5E5E0]'
                : 'text-[#52524E] hover:text-[#141413] border border-transparent'
            }`}
          >
            <KanbanIcon className="w-4 h-4 text-[#0D9488]" strokeWidth={1.75} aria-hidden="true" />
            <span>Kanban</span>
          </button>
          <button
            type="button"
            onClick={() => setView('list')}
            aria-pressed={view === 'list'}
            className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-[3px] text-[13px] font-medium transition-colors cursor-pointer ${
              view === 'list'
                ? 'bg-white text-[#141413] border border-[#E5E5E0]'
                : 'text-[#52524E] hover:text-[#141413] border border-transparent'
            }`}
          >
            <LayoutList className="w-4 h-4 text-[#0D9488]" strokeWidth={1.75} aria-hidden="true" />
            <span>List</span>
          </button>
        </div>
      </div>

      {/* Unified 4-cell Status Strip (matches Dashboard ledger) */}
      <section
        aria-label="MAP workflow status counts"
        className="bg-white border border-[#E5E5E0] rounded-md grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E5E0]"
      >
        {COLUMNS.map(col => (
          <div key={col.id} className="px-4 py-3.5">
            <div className="flex items-center gap-2 text-[13px] font-medium text-[#52524E]">
              <span className={`w-1.5 h-1.5 rounded-[1px] shrink-0 ${col.dotClass}`} aria-hidden="true" />
              <span>{col.label}</span>
            </div>
            <div className="mt-1 text-[22px] font-semibold text-[#141413] tabular-nums leading-tight">
              {countsByStatus[col.id]}
            </div>
          </div>
        ))}
      </section>

      {error && <ErrorBanner msg={error} onRetry={refetch} />}

      {/* Filter Toolbar */}
      <div className="bg-[#F7F7F5] border border-[#E5E5E0] rounded-md p-2.5 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[200px] lg:max-w-sm">
          <Search className="w-4 h-4 text-[#6B6B65] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" strokeWidth={1.75} aria-hidden="true" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Filter tasks, ID, circular..."
            aria-label="Filter MAP tasks"
            className="w-full h-8.5 pl-9 pr-8 bg-white border border-[#D0D0C8] rounded text-[13px] text-[#141413] placeholder:text-[#6B6B65] focus:border-[#0D9488] outline-none transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B6B65] hover:text-[#141413] cursor-pointer bg-transparent border-0 p-0"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Select value={selectedDept} onValueChange={setSelectedDept}>
            <SelectTrigger aria-label="Filter by department" className="min-w-[144px]">
              <SelectValue placeholder="All departments" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All departments</SelectItem>
              {availableDepts.map(d => (
                <SelectItem key={d} value={d}>
                  {d}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={selectedPriority} onValueChange={setSelectedPriority}>
            <SelectTrigger aria-label="Filter by priority" className="min-w-[126px]">
              <SelectValue placeholder="All priorities" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All priorities</SelectItem>
              <SelectItem value="Critical">Critical</SelectItem>
              <SelectItem value="High">High</SelectItem>
              <SelectItem value="Medium">Medium</SelectItem>
              <SelectItem value="Low">Low</SelectItem>
            </SelectContent>
          </Select>

          <Select value={selectedOwner} onValueChange={setSelectedOwner}>
            <SelectTrigger aria-label="Filter by owner" className="min-w-[124px]">
              <SelectValue placeholder="All owners" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All owners</SelectItem>
              {availableOwners.map(o => (
                <SelectItem key={o.id} value={o.name}>
                  {o.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={selectedDeadline}
            onValueChange={v => setSelectedDeadline(v as 'All' | 'Overdue' | 'DueSoon')}
          >
            <SelectTrigger aria-label="Filter by deadline" className="min-w-[132px]">
              <SelectValue placeholder="All deadlines" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All deadlines</SelectItem>
              <SelectItem value="Overdue">Overdue only</SelectItem>
              <SelectItem value="DueSoon">Due within 7 days</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={sortBy}
            onValueChange={v => setSortBy(v as 'deadline' | 'priority' | 'effort' | 'id')}
          >
            <SelectTrigger aria-label="Sort tasks" className="min-w-[138px]">
              <SelectValue placeholder="Sort: Deadline" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="deadline">Sort: Deadline</SelectItem>
              <SelectItem value="priority">Sort: Priority</SelectItem>
              <SelectItem value="effort">Sort: Est. days</SelectItem>
              <SelectItem value="id">Sort: Task ID</SelectItem>
            </SelectContent>
          </Select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="h-8.5 px-2.5 rounded bg-white border border-[#D0D0C8] hover:bg-[#EAEAE4] text-[#141413] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#6B6B65]" strokeWidth={1.75} aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Board or List Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className="h-[420px] bg-[#F7F7F5] border border-[#E5E5E0] rounded-md p-3 space-y-2.5">
              <div className="h-4 w-24 rounded bg-[#E5E5E0]" />
              <div className="h-28 rounded bg-white border border-[#E5E5E0]" />
              <div className="h-28 rounded bg-white border border-[#E5E5E0]" />
            </div>
          ))}
        </div>
      ) : view === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
          {COLUMNS.map(col => {
            const colTasks = filteredTasks.filter(t => t.status === col.id)
            const totalColTasks = tasks.filter(t => t.status === col.id).length
            const isOver = dragOverCol === col.id

            return (
              <div
                key={col.id}
                onDragOver={e => {
                  e.preventDefault()
                  if (dragOverCol !== col.id) setDragOverCol(col.id)
                }}
                onDragLeave={() => {
                  if (dragOverCol === col.id) setDragOverCol(null)
                }}
                onDrop={() => handleDrop(col.id)}
                className={`pv-kanban-column bg-[#F7F7F5] rounded-md border border-[#E5E5E0] flex flex-col h-[calc(100vh-340px)] min-h-[440px] overflow-hidden ${
                  isOver ? 'is-drag-over' : ''
                }`}
              >
                <div className="px-3.5 py-2.5 border-b border-[#E5E5E0] bg-white shrink-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-1.5 h-1.5 rounded-[1px] shrink-0 ${col.dotClass}`}
                        aria-hidden="true"
                      />
                      <h2 className="text-[14px] font-semibold text-[#141413] m-0">
                        {col.label}
                      </h2>
                    </div>
                    <span className="text-[12.5px] font-medium text-[#6B6B65] tabular-nums">
                      {hasActiveFilters ? `${colTasks.length}/${totalColTasks}` : colTasks.length}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#6B6B65] m-0 mt-0.5 leading-snug">
                    {col.sub}
                  </p>
                </div>

                <div className="pv-kanban-scroll flex-1 overflow-y-auto p-2.5 space-y-2.5">
                  {colTasks.map(task => (
                    <KanbanCard
                      key={task.id}
                      task={task}
                      isDragging={draggingTaskId === task.id}
                      onDragStart={e => handleDragStart(task.id, e)}
                      onDragEnd={handleDragEnd}
                      onClick={() => setActiveDrawerTask(task)}
                      onQuickTransition={target => updateTaskStatus(task.id, target)}
                      onOpenReview={() => navigate('map-review', task.id)}
                    />
                  ))}

                  {colTasks.length === 0 && (
                    <div className="h-32 border border-dashed border-[#D0D0C8] rounded bg-white/60 flex flex-col items-center justify-center p-4 text-center">
                      <p className="text-[12.5px] font-medium text-[#52524E] m-0">
                        No tasks in {col.label}
                      </p>
                      <p className="text-[12px] text-[#6B6B65] m-0 mt-0.5">
                        Drag cards here to update status
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      ) : filteredTasks.length === 0 ? (
        <EmptyState
          icon={<ListTodo className="w-5 h-5" strokeWidth={1.75} />}
          title="No MAP tasks match your filters"
          hint="Reset search or department filters to see all tasks."
        />
      ) : (
        <div className="bg-white border border-[#E5E5E0] rounded-md px-5 py-4">
          <div className="pv-table-wrap">
            <table className="pv-table">
              <thead>
                <tr>
                  <th>MAP ID</th>
                  <th className="w-[34%]">Action item</th>
                  <th>Owner</th>
                  <th>Department</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th className="text-right">Deadline</th>
                  <th className="text-right">Est. days</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredTasks.map(task => (
                  <tr
                    key={task.id}
                    data-testid="map-task-row"
                    tabIndex={0}
                    role="button"
                    aria-label={`Open MAP details for ${task.description}`}
                    onClick={() => setActiveDrawerTask(task)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setActiveDrawerTask(task)
                      }
                    }}
                    className="cursor-pointer group"
                  >
                    <td className="font-mono text-[12px] font-medium text-[#52524E] whitespace-nowrap">
                      {task.id}
                    </td>
                    <td className="max-w-sm">
                      <div className="font-medium text-[#141413] leading-snug group-hover:text-[#0D9488] transition-colors line-clamp-1">
                        {task.description}
                      </div>
                      <div className="text-[12px] text-[#6B6B65] truncate mt-0.5">
                        {task.circular_title}
                      </div>
                    </td>
                    <td className="whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded bg-[#EAEAE4] text-[#141413] flex items-center justify-center text-[11px] font-semibold shrink-0">
                          {task.owner.avatar}
                        </div>
                        <span className="text-[13px] font-medium text-[#141413]">
                          {task.owner.name}
                        </span>
                      </div>
                    </td>
                    <td className="text-[#52524E] whitespace-nowrap">
                      {task.department}
                    </td>
                    <td className="whitespace-nowrap">
                      <PriorityIndicator priority={task.priority} />
                    </td>
                    <td className="whitespace-nowrap">
                      <StatusChip tone={statusChipTone(task.status)}>
                        {task.status === 'InProgress' ? 'In Progress' : task.status}
                      </StatusChip>
                    </td>
                    <td className="text-right whitespace-nowrap tabular-nums">
                      {task.is_overdue ? (
                        <div>
                          <div className="text-[#141413]">{task.due_label}</div>
                          <div className="text-[12px] font-medium text-[#B91C1C]">
                            +{task.overdue_days}d overdue
                          </div>
                        </div>
                      ) : (
                        <span className="text-[#52524E]">{task.due_label}</span>
                      )}
                    </td>
                    <td className="text-right text-[#52524E] tabular-nums whitespace-nowrap">
                      {task.estimated_days} d
                    </td>
                    <td className="text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation()
                          navigate('map-review', task.id)
                        }}
                        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0D9488] hover:text-[#0F766E] px-2 py-1 rounded hover:bg-[#F0FDFA] bg-transparent border-0 transition-colors cursor-pointer"
                      >
                        <span>Review</span>
                        <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <TaskDetailDrawer
        task={activeDrawerTask}
        onClose={() => setActiveDrawerTask(null)}
        onTransition={(id, status, reason) => updateTaskStatus(id, status, reason)}
        onReassign={(id, officer) => handleReassign(id, officer)}
        onOpenReview={id => {
          setActiveDrawerTask(null)
          navigate('map-review', id)
        }}
        onOpenEvidence={() => {
          setActiveDrawerTask(null)
          navigate('evidence')
        }}
      />

      <ReasonModal
        isOpen={reasonModal.isOpen}
        title="Maker-checker rejection justification"
        subtitle="Moving this MAP to Rejected returns it to the assignee. Provide an audit reason for the register."
        confirmLabel="Confirm rejection"
        onConfirm={reason => {
          updateTaskStatus(reasonModal.taskId, 'Rejected', reason || 'Returned for revision')
          setReasonModal({ isOpen: false, taskId: '', targetStatus: 'Pending' })
        }}
        onCancel={() =>
          setReasonModal({ isOpen: false, taskId: '', targetStatus: 'Pending' })
        }
      />
    </div>
  )
}
