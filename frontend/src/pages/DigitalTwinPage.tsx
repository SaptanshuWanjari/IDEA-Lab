import { useState, useMemo } from 'react'
import { useApp } from '../App'
import { useApi } from '../hooks/useApi'
import { api } from '../lib/api'
import type {
  GraphResponse,
  MAPOut,
  RegulationOut,
  SimulationResponse,
} from '../lib/types'
import DependencyGraph, { type DependencyNode } from '../components/DependencyGraph'
import { Card, SectionHead, StatusChip, EmptyState } from '../components/ui'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../components/Select'
import {
  Network,
  GitFork,
  ArrowRight,
  ShieldAlert,
  Clock,
  Zap,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Filter,
  Layers,
  ChevronRight,
  Sliders,
  ExternalLink,
} from 'lucide-react'

export default function DigitalTwinPage() {
  const { selectedId, navigate } = useApp()
  const [activeTab, setActiveTab] = useState<'graph' | 'simulation'>('graph')
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [showCriticalOnly, setShowCriticalOnly] = useState(false)
  const [departmentFilter, setDepartmentFilter] = useState('all')
  const [simulatedDelayDays, setSimulatedDelayDays] = useState(0)

  const { data: regulations } = useApi<RegulationOut[]>(
    () => api.get<RegulationOut[]>('/regulations/'),
    [],
  )

  const effectiveRegId = selectedId || regulations?.[0]?.id || null

  const { data: graph } = useApi<GraphResponse | null>(() => {
    if (!effectiveRegId) return Promise.resolve(null)
    return api.get<GraphResponse>(`/regulations/${effectiveRegId}/graph`).catch(() => null)
  }, [effectiveRegId])

  const { data: sim } = useApi<SimulationResponse | null>(() => {
    if (!effectiveRegId) return Promise.resolve(null)
    return api.get<SimulationResponse>(`/regulations/${effectiveRegId}/simulate`).catch(() => null)
  }, [effectiveRegId])

  const { data: maps } = useApi<MAPOut[]>(() => {
    if (!effectiveRegId) return Promise.resolve([])
    return api.get<MAPOut[]>(`/maps/?regulation_id=${effectiveRegId}`).catch(() => [])
  }, [effectiveRegId])

  const mapsById = useMemo(() => {
    const m: Record<string, MAPOut> = {}
    for (const item of maps ?? []) m[item.id] = item
    return m
  }, [maps])

  const criticalPath = useMemo(() => graph?.critical_path ?? [], [graph])
  const criticalSet = useMemo(() => new Set(criticalPath), [criticalPath])

  const liveNodes: DependencyNode[] = useMemo(() => {
    const rawNodes = graph?.nodes ?? []
    return rawNodes.map((n, i) => {
      const m = mapsById[n.id]
      const isCrit = criticalSet.has(n.id)
      const dept = n.department || m?.owner_department_id || 'Unassigned'
      const rawStatus = (n.status || m?.status || 'In Progress') as DependencyNode['status']
      return {
        id: n.id,
        code: `MAP-${(i + 1).toString().padStart(3, '0')}`,
        label: n.label || m?.description || n.id.slice(0, 16),
        department: dept,
        phase: `Step ${i + 1}`,
        status: rawStatus,
        durationDays: m?.estimated_days ?? 0,
        slackDays: isCrit ? 0 : 0,
        critical: isCrit,
        risk: isCrit ? 'High' : 'Low',
        owner: dept,
        description: m?.description || n.label || '',
        x: 0,
        y: 0,
      }
    })
  }, [graph, mapsById, criticalSet])

  const liveEdges: [string, string][] = useMemo(
    () => (graph?.edges ?? []).map((e) => [e.source, e.target]),
    [graph],
  )

  const selectedNode: DependencyNode | undefined =
    liveNodes.find((n) => n.id === selectedNodeId) ?? liveNodes[0]

  const predecessors = useMemo(
    () =>
      selectedNode
        ? (liveEdges
            .filter(([, b]) => b === selectedNode.id)
            .map(([a]) => liveNodes.find((n) => n.id === a))
            .filter(Boolean) as DependencyNode[])
        : [],
    [liveEdges, liveNodes, selectedNode],
  )

  const successors = useMemo(
    () =>
      selectedNode
        ? (liveEdges
            .filter(([a]) => a === selectedNode.id)
            .map(([, b]) => liveNodes.find((n) => n.id === b))
            .filter(Boolean) as DependencyNode[])
        : [],
    [liveEdges, liveNodes, selectedNode],
  )

  const departments = useMemo(
    () => ['all', ...Array.from(new Set(liveNodes.map((n) => n.department)))],
    [liveNodes],
  )

  const criticalDuration = useMemo(() => {
    if (criticalPath.length > 0) {
      const sum = criticalPath.reduce((acc, id) => {
        const node = liveNodes.find((n) => n.id === id)
        return acc + (node?.durationDays ?? 0)
      }, 0)
      if (sum > 0) return sum
    }
    return sim ? Math.round(sim.median_completion_days) : 0
  }, [criticalPath, liveNodes, sim])

  const completedCount = useMemo(
    () =>
      liveNodes.filter((n) =>
        ['completed', 'approved'].includes((n.status || '').toLowerCase()),
      ).length,
    [liveNodes],
  )

  const assurancePct =
    liveNodes.length > 0
      ? Math.round((completedCount / liveNodes.length) * 100)
      : null

  const deptWorkloads = useMemo(() => {
    const iters = Math.max(sim?.iterations ?? 1, 1)
    return Object.entries(sim?.department_workloads ?? {}).map(
      ([dept, totalDays]) => [dept, totalDays / iters] as [string, number],
    )
  }, [sim])

  const customDurations = useMemo(() => {
    const d: Record<string, number> = {}
    for (const m of maps ?? []) {
      if (m.estimated_days != null) d[m.id] = m.estimated_days
    }
    return d
  }, [maps])

  const maxWorkload = useMemo(
    () => Math.max(1, ...deptWorkloads.map(([, d]) => d)),
    [deptWorkloads],
  )

  return (
    <div className="space-y-5">
      {/* Canvas Page Header & View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#141413] m-0 leading-tight">
            Digital compliance twin
          </h1>
          <p className="text-[13px] text-[#52524E] m-0 mt-1">
            Interactive MAP dependency lineage, critical path tracking, and Monte Carlo execution forecasting.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Digital twin views"
          className="inline-flex items-center bg-white border border-[#E5E5E0] rounded-[6px] p-0.5 self-start sm:self-auto"
        >
          <button
            role="tab"
            aria-selected={activeTab === 'graph'}
            onClick={() => setActiveTab('graph')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-[12.5px] font-medium transition-colors cursor-pointer ${
              activeTab === 'graph'
                ? 'bg-[#141413] text-white'
                : 'text-[#52524E] hover:text-[#141413]'
            }`}
          >
            <GitFork className={`w-3.5 h-3.5 ${activeTab === 'graph' ? 'text-[#14B8A6]' : 'text-[#6B6B65]'}`} />
            Dependency graph
          </button>
          <button
            role="tab"
            aria-selected={activeTab === 'simulation'}
            onClick={() => setActiveTab('simulation')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-[12.5px] font-medium transition-colors cursor-pointer ${
              activeTab === 'simulation'
                ? 'bg-[#141413] text-white'
                : 'text-[#52524E] hover:text-[#141413]'
            }`}
          >
            <TrendingUp className={`w-3.5 h-3.5 ${activeTab === 'simulation' ? 'text-[#14B8A6]' : 'text-[#6B6B65]'}`} />
            Monte Carlo twin
          </button>
        </div>
      </div>

      {activeTab === 'graph' ? (
        <>
          {/* 4-Cell Hairline KPI Ledger */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-[#E5E5E0] rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-[#E5E5E0]">
            <div className="p-4">
              <div className="flex items-center justify-between text-[12px] font-medium text-[#52524E]">
                <span>Critical path duration</span>
                <Clock className="w-4 h-4 text-[#B91C1C]" />
              </div>
              <div className="mt-1.5 text-[22px] font-semibold tracking-[-0.02em] text-[#141413] tabular-nums">
                {liveNodes.length > 0 || sim ? (
                  <>
                    {criticalDuration + simulatedDelayDays}
                    <span className="text-[12.5px] font-normal text-[#6B6B65] ml-1">days</span>
                  </>
                ) : (
                  '—'
                )}
              </div>
              <p className={`text-[12px] m-0 mt-1 ${simulatedDelayDays > 0 ? 'text-[#B91C1C] font-medium' : 'text-[#6B6B65]'}`}>
                {simulatedDelayDays > 0
                  ? `+${simulatedDelayDays}d simulated delay applied`
                  : criticalPath.length > 0
                    ? `${criticalPath.length} nodes on critical path`
                    : 'No critical path yet'}
              </p>
            </div>

            <div className="p-4">
              <div className="flex items-center justify-between text-[12px] font-medium text-[#52524E]">
                <span>Primary bottleneck</span>
                <ShieldAlert className="w-4 h-4 text-[#B45309]" />
              </div>
              <div className="mt-1.5 text-[18px] font-semibold tracking-[-0.015em] text-[#141413] truncate">
                {sim?.bottleneck_department ?? '—'}
              </div>
              <p className="text-[12px] text-[#6B6B65] m-0 mt-1.5 tabular-nums">
                {sim?.bottleneck_frequency_pct != null
                  ? `${Math.round(sim.bottleneck_frequency_pct)}% of simulation runs`
                  : 'No simulation data'}
              </p>
            </div>

            <div className="p-4">
              <div className="flex items-center justify-between text-[12px] font-medium text-[#52524E]">
                <span>Active dependencies</span>
                <Layers className="w-4 h-4 text-[#0D9488]" />
              </div>
              <div className="mt-1.5 text-[22px] font-semibold tracking-[-0.02em] text-[#141413] tabular-nums">
                {liveEdges.length}
              </div>
              <p className="text-[12px] text-[#0F766E] m-0 mt-1 tabular-nums">
                Across {liveNodes.length} MAP nodes
              </p>
            </div>

            <div className="p-4">
              <div className="flex items-center justify-between text-[12px] font-medium text-[#52524E]">
                <span>Completion progress</span>
                <CheckCircle2 className="w-4 h-4 text-[#0D9488]" />
              </div>
              <div className="mt-1.5 text-[22px] font-semibold tracking-[-0.02em] text-[#141413] tabular-nums">
                {assurancePct != null ? `${assurancePct}%` : '—'}
              </div>
              <p className="text-[12px] text-[#6B6B65] m-0 mt-1 tabular-nums">
                {liveNodes.length > 0
                  ? `${completedCount} of ${liveNodes.length} MAPs completed`
                  : 'No MAPs yet'}
              </p>
            </div>
          </div>

          {/* Main Workspace: Graph Canvas + Node Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left 8 Cols: Dependency Graph Canvas */}
            <Card className="lg:col-span-8 flex flex-col justify-between">
              <div>
                {/* Graph Controls Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-[#EFEFEA]">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      onClick={() => setShowCriticalOnly(false)}
                      className={`h-8 px-3 rounded-[6px] text-[12.5px] font-medium transition-colors cursor-pointer border ${
                        !showCriticalOnly
                          ? 'bg-[#141413] text-white border-[#141413]'
                          : 'bg-white text-[#52524E] border-[#D0D0C8] hover:text-[#141413]'
                      }`}
                    >
                      All dependencies ({liveEdges.length})
                    </button>
                    <button
                      onClick={() => setShowCriticalOnly(true)}
                      className={`h-8 px-3 rounded-[6px] text-[12.5px] font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 border ${
                        showCriticalOnly
                          ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                          : 'bg-white text-[#B91C1C] border-[#FECACA] hover:bg-[#FEF2F2]'
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5" />
                      Critical path only ({criticalPath.length})
                    </button>
                  </div>

                  {/* Department Filter */}
                  <div className="flex items-center gap-2 text-[12.5px] text-[#52524E]">
                    <Filter className="w-3.5 h-3.5 text-[#6B6B65]" />
                    <span>Department:</span>
                    <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
                      <SelectTrigger aria-label="Filter graph by department" className="min-w-[152px]">
                        <SelectValue placeholder="All departments" />
                      </SelectTrigger>
                      <SelectContent>
                        {departments.map((d) => (
                          <SelectItem key={d} value={d}>
                            {d === 'all' ? 'All departments' : d}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Graph Description Strip */}
                <div className="bg-[#F7F7F5] border border-[#E5E5E0] rounded-[6px] px-3 py-2 text-[12px] text-[#52524E] flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-[1px] bg-[#0D9488] shrink-0" />
                    <span>
                      Interactive DAG: click any node to inspect upstream blockers and downstream dependencies.
                    </span>
                  </div>
                  {selectedNodeId && (
                    <button
                      onClick={() => setSelectedNodeId(null)}
                      className="text-[12px] text-[#0F766E] hover:underline font-medium cursor-pointer"
                    >
                      Reset selection
                    </button>
                  )}
                </div>

                {/* SVG Graph Component */}
                <DependencyGraph
                  selectedNodeId={selectedNode?.id ?? null}
                  onSelectNode={(id) => setSelectedNodeId(id)}
                  showCriticalOnly={showCriticalOnly}
                  departmentFilter={departmentFilter}
                  customNodes={graph?.nodes ?? []}
                  customEdges={graph?.edges ?? []}
                  customCriticalPath={criticalPath}
                  customDurations={customDurations}
                />
              </div>

              {/* Bottom Path Stepper Strip */}
              <div className="mt-4 pt-3.5 border-t border-[#EFEFEA]">
                <div className="text-[12.5px] font-semibold text-[#141413] mb-2 flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-[#B91C1C]" />
                  Sequential critical path flow
                </div>
                {criticalPath.length === 0 ? (
                  <p className="text-[12px] text-[#6B6B65] m-0">
                    No critical path computed yet.
                  </p>
                ) : (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {criticalPath.map((id, index) => {
                      const node = liveNodes.find((n) => n.id === id)
                      const isNodeSelected = selectedNode?.id === id
                      return (
                        <div key={id} className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => setSelectedNodeId(id)}
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] border text-[12px] transition-colors cursor-pointer ${
                              isNodeSelected
                                ? 'bg-[#141413] text-white border-[#141413]'
                                : 'bg-white hover:bg-[#F7F7F5] border-[#E5E5E0] text-[#141413]'
                            }`}
                          >
                            <span
                              className={`w-4.5 h-4.5 rounded-[3px] flex items-center justify-center text-[10px] tabular-nums font-semibold ${
                                isNodeSelected
                                  ? 'bg-[#0D9488] text-white'
                                  : 'bg-[#FEF2F2] text-[#B91C1C]'
                              }`}
                            >
                              {index + 1}
                            </span>
                            <span className="font-medium">{node?.label ?? id}</span>
                            {node?.durationDays ? (
                              <span
                                className={`text-[11px] tabular-nums ${
                                  isNodeSelected ? 'text-[#D0D0C8]' : 'text-[#6B6B65]'
                                }`}
                              >
                                {node.durationDays}d
                              </span>
                            ) : null}
                          </button>
                          {index < criticalPath.length - 1 && (
                            <ArrowRight className="w-3.5 h-3.5 text-[#A1A19A] shrink-0" />
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </Card>

            {/* Right 4 Cols: Node Inspector */}
            <div className="lg:col-span-4 space-y-4">
              {selectedNode ? (
                <Card className="space-y-4">
                  {/* Header */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="font-mono text-[11px] font-medium text-[#141413] bg-[#F2F2EE] border border-[#E5E5E0] px-2 py-0.5 rounded-[4px]">
                        {selectedNode.code}
                      </span>
                      <StatusChip tone={selectedNode.critical ? 'bad' : 'neutral'}>
                        {selectedNode.critical ? 'Critical path' : 'Float path'}
                      </StatusChip>
                    </div>
                    <h3 className="text-[15px] font-semibold text-[#141413] m-0 leading-snug">
                      {selectedNode.label}
                    </h3>
                    <p className="text-[12px] text-[#52524E] m-0 mt-0.5">
                      {selectedNode.department} · {selectedNode.phase}
                    </p>
                  </div>

                  {/* Critical Status Alert */}
                  <div
                    className={`p-3 rounded-[6px] border text-[12px] leading-relaxed ${
                      selectedNode.critical
                        ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                        : 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E]'
                    }`}
                  >
                    {selectedNode.critical ? (
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
                        <div>
                          <strong className="block font-semibold">Critical path node</strong>
                          Delays on this task directly extend the final regulatory completion date.
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5" />
                        <div>
                          <strong className="block font-semibold">Non-critical node</strong>
                          Task has slack and is not on the zero-float critical path.
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Attributes Strip */}
                  <div className="grid grid-cols-2 border border-[#E5E5E0] rounded-[6px] divide-x divide-[#E5E5E0] bg-[#F7F7F5]">
                    <div className="p-2.5">
                      <span className="text-[#6B6B65] block text-[11px]">Duration SLA</span>
                      <span className="font-semibold text-[#141413] text-[14px] tabular-nums">
                        {selectedNode.durationDays + (selectedNode.critical ? simulatedDelayDays : 0)} days
                      </span>
                    </div>
                    <div className="p-2.5">
                      <span className="text-[#6B6B65] block text-[11px]">Task status</span>
                      <span className="font-semibold text-[#141413] text-[14px]">
                        {selectedNode.status}
                      </span>
                    </div>
                  </div>

                  {/* Description */}
                  <div className="text-[12px] text-[#52524E] bg-[#F7F7F5] p-3 rounded-[6px] border border-[#E5E5E0] leading-relaxed">
                    <span className="font-medium text-[#141413] block mb-0.5">Description</span>
                    {selectedNode.description}
                  </div>

                  {/* Predecessors (Blocked by) */}
                  <div>
                    <div className="text-[12px] font-semibold text-[#141413] mb-1.5 flex items-center justify-between">
                      <span>Blocked by (predecessors)</span>
                      <span className="text-[11px] font-normal text-[#6B6B65] tabular-nums">
                        {predecessors.length}
                      </span>
                    </div>
                    {predecessors.length === 0 ? (
                      <div className="text-[12px] text-[#6B6B65] bg-[#F7F7F5] border border-[#E5E5E0] px-2.5 py-2 rounded-[6px]">
                        No predecessors
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {predecessors.map((p) => (
                          <button
                            key={p.id}
                            onClick={() => setSelectedNodeId(p.id)}
                            className="w-full text-left p-2.5 rounded-[6px] border border-[#E5E5E0] hover:border-[#0D9488] bg-white hover:bg-[#F7F7F5] text-[12px] flex items-center justify-between transition-colors cursor-pointer"
                          >
                            <div>
                              <div className="font-medium text-[#141413]">{p.label}</div>
                              <div className="text-[11px] text-[#6B6B65] tabular-nums">
                                {p.department} · {p.durationDays}d
                              </div>
                            </div>
                            <ChevronRight className="w-3.5 h-3.5 text-[#6B6B65]" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Successors (Blocking downstream) */}
                  <div>
                    <div className="text-[12px] font-semibold text-[#141413] mb-1.5 flex items-center justify-between">
                      <span>Blocking downstream (successors)</span>
                      <span className="text-[11px] font-normal text-[#6B6B65] tabular-nums">
                        {successors.length}
                      </span>
                    </div>
                    {successors.length === 0 ? (
                      <div className="text-[12px] text-[#6B6B65] bg-[#F7F7F5] border border-[#E5E5E0] px-2.5 py-2 rounded-[6px]">
                        Terminal task
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {successors.map((s) => (
                          <button
                            key={s.id}
                            onClick={() => setSelectedNodeId(s.id)}
                            className="w-full text-left p-2.5 rounded-[6px] border border-[#E5E5E0] hover:border-[#0D9488] bg-white hover:bg-[#F7F7F5] text-[12px] flex items-center justify-between transition-colors cursor-pointer"
                          >
                            <div>
                              <div className="font-medium text-[#141413]">{s.label}</div>
                              <div className="text-[11px] text-[#6B6B65] tabular-nums">
                                {s.department} · {s.durationDays}d
                              </div>
                            </div>
                            <ChevronRight className="w-3.5 h-3.5 text-[#6B6B65]" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* What-If Simulation Trigger */}
                  <div className="pt-3 border-t border-[#EFEFEA] space-y-2">
                    <div className="text-[12px] font-semibold text-[#141413]">
                      What-if stress testing
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setSimulatedDelayDays((prev) => (prev === 0 ? 5 : 0))}
                        className={`flex-1 text-[12px] h-8.5 px-3 rounded-[6px] font-medium transition-colors border cursor-pointer ${
                          simulatedDelayDays > 0
                            ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                            : 'bg-white hover:bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                        }`}
                      >
                        {simulatedDelayDays > 0 ? 'Clear +5d delay' : 'Simulate +5d delay'}
                      </button>
                      <button
                        onClick={() => navigate('map-tasks')}
                        className="text-[12px] h-8.5 px-3 rounded-[6px] font-medium bg-[#F7F7F5] hover:bg-[#EAEAE4] text-[#141413] border border-[#E5E5E0] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>View MAPs</span>
                        <ExternalLink className="w-3.5 h-3.5 text-[#6B6B65]" />
                      </button>
                    </div>
                  </div>
                </Card>
              ) : (
                <Card>
                  <EmptyState
                    icon={<Network className="w-5 h-5" />}
                    title="No node selected"
                    hint="Upload a circular and generate MAPs to inspect dependency nodes."
                  />
                </Card>
              )}
            </div>
          </div>

          {/* Bottom Table: Dependency Linkage Matrix */}
          <Card>
            <SectionHead
              icon={<GitFork className="w-[18px] h-[18px]" />}
              title="Dependency linkage matrix"
              sub="Precedence relationships between obligations, departments, and critical milestones."
              right={
                <span className="text-[12px] font-medium text-[#52524E] tabular-nums">
                  {liveEdges.length} active linkages
                </span>
              }
            />

            {liveEdges.length === 0 ? (
              <p className="text-[12.5px] text-[#6B6B65] py-6 text-center m-0">
                No dependency linkages found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="pv-table">
                  <thead>
                    <tr>
                      <th>Predecessor (source)</th>
                      <th>Dependency type</th>
                      <th>Successor (target)</th>
                      <th>Target department</th>
                      <th>Path type</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {liveEdges.map(([a, b]) => {
                      const na = liveNodes.find((n) => n.id === a)
                      const nb = liveNodes.find((n) => n.id === b)
                      const isCritical = criticalSet.has(a) && criticalSet.has(b)
                      return (
                        <tr key={`${a}-${b}`}>
                          <td className="font-medium text-[#141413]">
                            <span className="font-mono text-[11.5px] text-[#52524E] mr-1.5">
                              {na?.code ?? a}
                            </span>
                            {na?.label ?? a}
                          </td>
                          <td className="text-[#52524E] text-[12px]">
                            Finish-to-start
                          </td>
                          <td className="font-medium text-[#141413]">
                            <span className="font-mono text-[11.5px] text-[#52524E] mr-1.5">
                              {nb?.code ?? b}
                            </span>
                            {nb?.label ?? b}
                          </td>
                          <td className="text-[#52524E]">
                            {nb?.department ?? 'Unassigned'}
                          </td>
                          <td>
                            <StatusChip tone={isCritical ? 'bad' : 'neutral'}>
                              {isCritical ? 'Critical path' : 'Float path'}
                            </StatusChip>
                          </td>
                          <td className="text-right">
                            <button
                              onClick={() => {
                                setSelectedNodeId(nb?.id || null)
                                window.scrollTo({ top: 120, behavior: 'smooth' })
                              }}
                              className="inline-flex items-center gap-1 text-[12.5px] text-[#0F766E] hover:text-[#115E59] font-medium hover:underline cursor-pointer"
                            >
                              <span>Inspect node</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      ) : (
        /* Monte Carlo Simulator View */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {!sim ? (
            <Card className="lg:col-span-12">
              <EmptyState
                icon={<Sliders className="w-5 h-5" />}
                title="No Monte Carlo simulation data"
                hint="Upload a circular and generate MAPs to run schedule simulations."
              />
            </Card>
          ) : (
            <>
              {/* Department Workloads (6 col) */}
              <Card className="lg:col-span-6">
                <SectionHead
                  icon={<Layers className="w-[18px] h-[18px]" />}
                  title="Department workload distribution"
                  sub={`${sim.label ?? 'Scenario estimate'} · ${sim.calibrated ? 'Calibrated' : 'Uncalibrated'}`}
                  right={
                    sim.data_completeness != null ? (
                      <StatusChip tone="ok">
                        {Math.round(sim.data_completeness * 100)}% data quality
                      </StatusChip>
                    ) : undefined
                  }
                />

                {deptWorkloads.length === 0 ? (
                  <p className="text-[12.5px] text-[#6B6B65] py-6 text-center m-0">
                    No department workloads recorded.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {deptWorkloads.map(([dept, days]) => {
                      const isBottleneck = dept === sim.bottleneck_department
                      return (
                        <div
                          key={dept}
                          className="p-3 bg-[#F7F7F5] border border-[#E5E5E0] rounded-[6px] text-[12.5px]"
                        >
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[#141413] font-medium">{dept}</span>
                            <span className="font-semibold text-[#141413] tabular-nums">
                              {Math.round(days)}d
                            </span>
                          </div>
                          <div className="w-full bg-[#E5E5E0] h-1.5 rounded-[2px] overflow-hidden">
                            <div
                              className={`h-full rounded-[2px] transition-[width] duration-300 ${
                                isBottleneck ? 'bg-[#B91C1C]' : 'bg-[#0D9488]'
                              }`}
                              style={{ width: `${Math.round((days / maxWorkload) * 100)}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </Card>

              {/* Right 6 Cols: Simulation Results */}
              <Card className="lg:col-span-6">
                <SectionHead
                  icon={<TrendingUp className="w-[18px] h-[18px]" />}
                  title="Simulation result"
                  sub={`Monte Carlo · ${sim.iterations.toLocaleString()} iterations`}
                  right={
                    <div className="flex items-center gap-3">
                      <StatusChip tone={sim.calibrated ? 'ok' : 'warn'}>
                        {sim.calibrated ? 'Calibrated' : 'Uncalibrated'}
                      </StatusChip>
                      {sim.bottleneck_department && (
                        <StatusChip tone="bad">
                          Bottleneck: {sim.bottleneck_department}
                        </StatusChip>
                      )}
                    </div>
                  }
                />

                <div className="grid grid-cols-2 border border-[#E5E5E0] rounded-[6px] divide-x divide-y divide-[#E5E5E0] bg-[#F7F7F5]">
                  <div className="p-4">
                    <span className="text-[22px] font-semibold tracking-[-0.02em] text-[#141413] block tabular-nums">
                      {sim.median_completion_days}d
                    </span>
                    <span className="text-[12px] text-[#52524E]">Median completion</span>
                  </div>
                  <div className="p-4">
                    <span className="text-[22px] font-semibold tracking-[-0.02em] text-[#141413] block tabular-nums">
                      {sim.p90_completion_days}d
                    </span>
                    <span className="text-[12px] text-[#52524E]">P90 risk scenario</span>
                  </div>
                  <div className="p-4">
                    <span className="text-[22px] font-semibold tracking-[-0.02em] text-[#141413] block tabular-nums">
                      {sim.optimistic_completion_days}d
                    </span>
                    <span className="text-[12px] text-[#52524E]">Optimistic estimate</span>
                  </div>
                  <div className="p-4">
                    <span className="text-[22px] font-semibold tracking-[-0.02em] text-[#141413] block tabular-nums">
                      {sim.pessimistic_completion_days}d
                    </span>
                    <span className="text-[12px] text-[#52524E]">Pessimistic scenario</span>
                  </div>
                </div>
              </Card>
            </>
          )}
        </div>
      )}
    </div>
  )
}
