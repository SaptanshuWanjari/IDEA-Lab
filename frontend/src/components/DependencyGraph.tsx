import { useState } from 'react'
import type { GraphNode, GraphEdge } from '../lib/types'
import {
  Layers,
  ArrowRight,
  ShieldAlert,
  Clock,
  Sparkles,
  Zap,
} from 'lucide-react'

export interface DependencyNode {
  id: string
  code: string
  label: string
  department: string
  phase: string
  status: 'Completed' | 'In Progress' | 'Pending Review' | 'Planned'
  durationDays: number
  slackDays: number
  critical: boolean
  risk: 'High' | 'Medium' | 'Low'
  owner: string
  description: string
  x: number
  y: number
}

export const DEFAULT_NODES: DependencyNode[] = [
  {
    id: 'rbi',
    code: 'MAP-101',
    label: 'RBI Circular Scope',
    department: 'Compliance',
    phase: 'Phase 1: Ingestion',
    status: 'Completed',
    durationDays: 5,
    slackDays: 0,
    critical: true,
    risk: 'Low',
    owner: 'Chief Compliance Officer',
    description: 'Decompose regulatory circular, extract obligations, and map departmental mandates.',
    x: 75,
    y: 180,
  },
  {
    id: 'it',
    code: 'MAP-102',
    label: 'IT Architecture & Infra',
    department: 'IT Infra',
    phase: 'Phase 2: Technical',
    status: 'In Progress',
    durationDays: 18,
    slackDays: 0,
    critical: true,
    risk: 'High',
    owner: 'Head of Core Banking Tech',
    description: 'Implement multi-region failover, encryption key rotation, and API logging pipelines.',
    x: 260,
    y: 95,
  },
  {
    id: 'risk',
    code: 'MAP-103',
    label: 'Risk Appetite Model',
    department: 'Risk Mgmt',
    phase: 'Phase 2: Assessment',
    status: 'In Progress',
    durationDays: 10,
    slackDays: 6,
    critical: false,
    risk: 'Medium',
    owner: 'Chief Risk Officer',
    description: 'Update risk tolerance parameters, credit exposure boundaries, and third-party scoring.',
    x: 260,
    y: 265,
  },
  {
    id: 'ops',
    code: 'MAP-104',
    label: 'Branch SOP Rollout',
    department: 'Operations',
    phase: 'Phase 3: Rollout',
    status: 'Planned',
    durationDays: 12,
    slackDays: 8,
    critical: false,
    risk: 'Medium',
    owner: 'Head of Retail Operations',
    description: 'Distribute revised standard operating procedures across 420 retail banking branches.',
    x: 465,
    y: 70,
  },
  {
    id: 'legal',
    code: 'MAP-105',
    label: 'Legal Covenant Review',
    department: 'Legal',
    phase: 'Phase 3: Validation',
    status: 'In Progress',
    durationDays: 14,
    slackDays: 0,
    critical: true,
    risk: 'High',
    owner: 'General Counsel',
    description: 'Validate borrower agreement clauses and verify vendor SLAs against statutory standards.',
    x: 465,
    y: 195,
  },
  {
    id: 'hr',
    code: 'MAP-106',
    label: 'Staff Mandatory Training',
    department: 'Human Resources',
    phase: 'Phase 3: Training',
    status: 'Planned',
    durationDays: 8,
    slackDays: 10,
    critical: false,
    risk: 'Low',
    owner: 'Chief People Officer',
    description: 'Conduct mandatory compliance certification modules for 1,200 frontline operations staff.',
    x: 465,
    y: 320,
  },
  {
    id: 'audit',
    code: 'MAP-107',
    label: 'Audit Sign-off & Dossier',
    department: 'Internal Audit',
    phase: 'Phase 4: Sign-off',
    status: 'Planned',
    durationDays: 10,
    slackDays: 0,
    critical: true,
    risk: 'Medium',
    owner: 'Head of Internal Audit',
    description: 'Verify remediation evidence, validate sampling checks, and file executive sign-off pack.',
    x: 650,
    y: 180,
  },
]

export const DEFAULT_EDGES: [string, string][] = [
  ['rbi', 'it'],
  ['rbi', 'risk'],
  ['it', 'ops'],
  ['it', 'legal'],
  ['risk', 'legal'],
  ['risk', 'hr'],
  ['legal', 'audit'],
  ['ops', 'audit'],
]

export const DEFAULT_CRITICAL_PATH = ['rbi', 'it', 'legal', 'audit']

export interface DependencyGraphProps {
  selectedNodeId?: string | null
  onSelectNode?: (nodeId: string | null) => void
  showCriticalOnly?: boolean
  departmentFilter?: string
  compact?: boolean
  customNodes?: GraphNode[]
  customEdges?: GraphEdge[]
  customCriticalPath?: string[]
  customDurations?: Record<string, number>
}

export default function DependencyGraph({
  selectedNodeId,
  onSelectNode,
  showCriticalOnly = false,
  departmentFilter = 'all',
  compact = false,
  customNodes,
  customEdges,
  customCriticalPath,
  customDurations,
}: DependencyGraphProps) {
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)

  // Use customNodes whenever provided; only fall back to DEFAULT_NODES if customNodes is undefined
  const hasCustom = customNodes !== undefined
  const nodes: DependencyNode[] = hasCustom
    ? customNodes.map((n, i) => {
        const angle = (i / Math.max(customNodes.length, 1)) * 2 * Math.PI
        const cx = 360, cy = 180, rx = 240, ry = 120
        const isCrit = (customCriticalPath || []).includes(n.id)
        return {
          id: n.id,
          code: `MAP-${(i + 1).toString().padStart(3, '0')}`,
          label: n.label || n.id.slice(0, 16),
          department: n.department || 'Unassigned',
          phase: `Step ${i + 1}`,
          status: (n.status as DependencyNode['status']) || 'In Progress',
          durationDays: customDurations?.[n.id] ?? 0,
          slackDays: isCrit ? 0 : 0,
          critical: isCrit,
          risk: isCrit ? 'High' : 'Low',
          owner: n.department || 'Unassigned',
          description: n.label || '',
          x: Math.round(cx + rx * Math.cos(angle)),
          y: Math.round(cy + ry * Math.sin(angle)),
        }
      })
    : DEFAULT_NODES

  const edges: [string, string][] = hasCustom
    ? (customEdges ?? []).map(e => [e.source, e.target])
    : DEFAULT_EDGES

  const criticalSet = new Set(hasCustom ? (customCriticalPath ?? []) : DEFAULT_CRITICAL_PATH)

  if (nodes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-14 text-center text-slate-500 border border-dashed border-slate-200 rounded-xl bg-slate-50/50">
        <Layers className="w-8 h-8 text-slate-300 mb-2" />
        <p className="text-sm font-semibold text-slate-700 m-0">No dependency graph data</p>
        <p className="text-xs text-slate-400 m-0 mt-1">
          Upload a circular and generate MAPs to view dependencies.
        </p>
      </div>
    )
  }

  const activeId = selectedNodeId || hoveredNodeId

  // Connected edges for active node
  const activeIncoming = new Set<string>()
  const activeOutgoing = new Set<string>()
  if (activeId) {
    edges.forEach(([u, v]) => {
      if (v === activeId) activeIncoming.add(u)
      if (u === activeId) activeOutgoing.add(v)
    })
  }

  const getNode = (id: string) => nodes.find(n => n.id === id)

  // Filter visible edges
  const visibleEdges = edges.filter(([a, b]) => {
    if (showCriticalOnly) {
      return criticalSet.has(a) && criticalSet.has(b)
    }
    if (departmentFilter !== 'all') {
      const na = getNode(a), nb = getNode(b)
      return na?.department.toLowerCase() === departmentFilter.toLowerCase() ||
             nb?.department.toLowerCase() === departmentFilter.toLowerCase()
    }
    return true
  })

  // Filter visible nodes
  const visibleNodes = nodes.filter(n => {
    if (showCriticalOnly && !criticalSet.has(n.id)) return false
    if (departmentFilter !== 'all' && n.department.toLowerCase() !== departmentFilter.toLowerCase()) {
      return false
    }
    return true
  })

  const W = 720
  const H = 360

  return (
    <div className="relative w-full overflow-hidden select-none">
      {/* SVG Container */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto max-h-[380px] overflow-visible"
        style={{ minHeight: compact ? 220 : 300 }}
      >
        <defs>
          {/* Arrow markers */}
          <marker
            id="pv-arrow-default"
            viewBox="0 0 10 10"
            refX="22"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#A1A19A" />
          </marker>
          <marker
            id="pv-arrow-critical"
            viewBox="0 0 10 10"
            refX="22"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0.5 L 10 5 L 0 9.5 z" fill="#0D9488" />
          </marker>
          <marker
            id="pv-arrow-active"
            viewBox="0 0 10 10"
            refX="22"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0.5 L 10 5 L 0 9.5 z" fill="#141413" />
          </marker>
        </defs>

        {/* Phase background swimlanes / guides */}
        {!compact && (
          <g>
            <line x1="170" y1="20" x2="170" y2="340" stroke="#E5E5E0" strokeDasharray="4 4" />
            <line x1="365" y1="20" x2="365" y2="340" stroke="#E5E5E0" strokeDasharray="4 4" />
            <line x1="560" y1="20" x2="560" y2="340" stroke="#E5E5E0" strokeDasharray="4 4" />
            <text x="80" y="24" textAnchor="middle" fill="#6B6B65" fontSize="10.5" fontWeight="500" fontFamily="IBM Plex Sans, system-ui, sans-serif">
              Phase 1 · Scope
            </text>
            <text x="260" y="24" textAnchor="middle" fill="#6B6B65" fontSize="10.5" fontWeight="500" fontFamily="IBM Plex Sans, system-ui, sans-serif">
              Phase 2 · Build
            </text>
            <text x="465" y="24" textAnchor="middle" fill="#6B6B65" fontSize="10.5" fontWeight="500" fontFamily="IBM Plex Sans, system-ui, sans-serif">
              Phase 3 · Operate
            </text>
            <text x="650" y="24" textAnchor="middle" fill="#6B6B65" fontSize="10.5" fontWeight="500" fontFamily="IBM Plex Sans, system-ui, sans-serif">
              Phase 4 · Audit
            </text>
          </g>
        )}

        {/* Edges */}
        {visibleEdges.map(([a, b]) => {
          const na = getNode(a)
          const nb = getNode(b)
          if (!na || !nb) return null

          const isCriticalEdge = criticalSet.has(a) && criticalSet.has(b)
          const isEdgeActive = activeId && (
            (activeId === a && activeOutgoing.has(b)) ||
            (activeId === b && activeIncoming.has(a))
          )
          const isDimmed = activeId && !isEdgeActive && activeId !== a && activeId !== b

          // Smooth bezier curve
          const dx = (nb.x - na.x) * 0.45
          const pathD = `M ${na.x} ${na.y} C ${na.x + dx} ${na.y}, ${nb.x - dx} ${nb.y}, ${nb.x} ${nb.y}`

          return (
            <g key={`${a}->${b}`}>
              {/* Thicker shadow/hover hit target */}
              <path
                d={pathD}
                fill="none"
                stroke="transparent"
                strokeWidth={14}
                className="cursor-pointer"
              />
              {/* Visual line */}
              <path
                d={pathD}
                fill="none"
                stroke={
                  isEdgeActive
                    ? '#141413'
                    : isCriticalEdge
                    ? '#0D9488'
                    : '#D0D0C8'
                }
                strokeWidth={isEdgeActive ? 2.2 : isCriticalEdge ? 2 : 1.4}
                strokeDasharray={isCriticalEdge && !isEdgeActive ? '5 3' : undefined}
                markerEnd={
                  isEdgeActive
                    ? 'url(#pv-arrow-active)'
                    : isCriticalEdge
                    ? 'url(#pv-arrow-critical)'
                    : 'url(#pv-arrow-default)'
                }
                opacity={isDimmed ? 0.2 : 1}
                className="transition-[stroke,opacity] duration-200"
              />
            </g>
          )
        })}

        {/* Nodes */}
        {visibleNodes.map((node) => {
          const isSelected = selectedNodeId === node.id
          const isHovered = hoveredNodeId === node.id
          const isCritical = criticalSet.has(node.id)
          const isRelated = activeId && (activeIncoming.has(node.id) || activeOutgoing.has(node.id))
          const isDimmed = activeId && activeId !== node.id && !isRelated

          return (
            <g
              key={node.id}
              transform={`translate(${node.x}, ${node.y})`}
              className="cursor-pointer transition-transform duration-200"
              onMouseEnter={() => setHoveredNodeId(node.id)}
              onMouseLeave={() => setHoveredNodeId(null)}
              onClick={() => onSelectNode?.(isSelected ? null : node.id)}
              opacity={isDimmed ? 0.35 : 1}
            >
              {/* Selection / hover ring */}
              {(isSelected || isHovered) && (
                <circle
                  r={30}
                  fill={isSelected ? 'rgba(13, 148, 136, 0.10)' : 'rgba(20, 20, 19, 0.05)'}
                  stroke={isSelected ? '#0D9488' : '#D0D0C8'}
                  strokeWidth={1}
                />
              )}

              {/* Node Card Container */}
              <circle
                r={24}
                fill={isCritical ? '#141413' : '#FFFFFF'}
                stroke={
                  isSelected
                    ? '#0D9488'
                    : isCritical
                    ? '#0D9488'
                    : '#D0D0C8'
                }
                strokeWidth={isSelected ? 2.25 : isCritical ? 2 : 1.5}
              />

              {/* Department indicator ring */}
              <circle
                r={19}
                fill="none"
                stroke={
                  node.status === 'Completed'
                    ? '#0D9488'
                    : node.status === 'In Progress'
                    ? isCritical ? '#14B8A6' : '#52524E'
                    : '#A1A19A'
                }
                strokeWidth={1}
                strokeDasharray={node.status === 'In Progress' ? '3 2' : undefined}
                opacity={0.85}
              />

              {/* Center icon / initials */}
              <text
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={9.5}
                fontWeight={600}
                fontFamily="IBM Plex Mono, monospace"
                fill={isCritical ? '#FFFFFF' : '#141413'}
              >
                {node.id.toUpperCase().slice(0, 3)}
              </text>

              {/* Node Label Box (Below node) */}
              <g transform="translate(0, 32)">
                <rect
                  x={-58}
                  y={0}
                  width={116}
                  height={22}
                  rx={4}
                  fill="#FFFFFF"
                  stroke={isSelected ? '#0D9488' : isCritical ? '#99F6E4' : '#E5E5E0'}
                  strokeWidth={1}
                />
                <text
                  x={0}
                  y={14}
                  textAnchor="middle"
                  fontSize={8.5}
                  fontWeight={500}
                  fill="#141413"
                  fontFamily="IBM Plex Sans, system-ui, sans-serif"
                >
                  {node.label.length > 17 ? `${node.label.slice(0, 15)}…` : node.label}
                </text>
              </g>

              {/* Duration / Critical Path Tag (Above node) */}
              <g transform="translate(0, -28)">
                <rect
                  x={-28}
                  y={-12}
                  width={56}
                  height={14}
                  rx={3}
                  fill={isCritical ? '#FEF2F2' : '#F7F7F5'}
                  stroke={isCritical ? '#FECACA' : '#E5E5E0'}
                  strokeWidth={0.8}
                />
                <text
                  x={0}
                  y={-2}
                  textAnchor="middle"
                  fontSize={7.5}
                  fontWeight={600}
                  fill={isCritical ? '#B91C1C' : '#52524E'}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {node.durationDays > 0 ? `${node.durationDays}d` : ''}{node.durationDays > 0 && isCritical ? ' · ' : ''}{isCritical ? 'CP' : ''}
                </text>
              </g>

              {/* Critical marker dot on critical nodes */}
              {isCritical && (
                <circle
                  cx={18}
                  cy={-18}
                  r={4}
                  fill="#B91C1C"
                  stroke="#FFFFFF"
                  strokeWidth={1.5}
                />
              )}
            </g>
          )
        })}
      </svg>

      {/* Legend & Summary Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 mt-2 border-t border-[#EFEFEA] text-xs text-[#52524E]">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-[#141413] border border-[#0D9488] inline-block" />
            <span className="font-medium text-[#141413]">Critical path task (0d slack)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-[2px] bg-white border border-[#D0D0C8] inline-block" />
            <span>Standard obligation</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-0.5 bg-[#0D9488] inline-block" />
            <span className="text-[#0F766E] font-medium">Critical path sequence</span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs tabular-nums">
          <span className="text-[#6B6B65]">Nodes</span>
          <span className="font-medium text-[#141413]">{visibleNodes.length}</span>
          <span className="text-[#D0D0C8]">·</span>
          <span className="text-[#6B6B65]">Dependencies</span>
          <span className="font-medium text-[#141413]">{visibleEdges.length}</span>
          <span className="text-[#D0D0C8]">·</span>
          <span className="text-[#6B6B65]">Critical duration</span>
          <span className="font-medium text-[#B91C1C]">
            {nodes.filter(n => criticalSet.has(n.id)).reduce((s, n) => s + n.durationDays, 0)}d
          </span>
        </div>
      </div>
    </div>
  )
}
