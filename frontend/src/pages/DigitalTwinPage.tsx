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
import {
  Network,
  GitFork,
  ArrowRight,
  ShieldAlert,
  Clock,
  Sparkles,
  Zap,
  TrendingUp,
  RotateCcw,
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
      {/* Page Header & Tab Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E2EAF2] pb-4">
        <div>
          <span className="text-[11px] font-semibold tracking-wider text-teal-700 uppercase">
            DIGITAL COMPLIANCE TWIN
          </span>
          <h1 className="text-xl font-bold text-[#102A43] m-0 mt-0.5">
            Dependency Graph & Predictive Simulation
          </h1>
          <p className="text-xs text-slate-500 m-0 mt-1">
            Interactive MAP dependency lineage, critical path tracking, and Monte Carlo execution forecasting.
          </p>
        </div>

        <div className="inline-flex bg-[#F2F7FB] border border-[#E2EAF2] rounded-lg p-1 self-start sm:self-auto">
          <button
            onClick={() => setActiveTab('graph')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
              activeTab === 'graph'
                ? 'bg-white text-[#102A43] shadow-xs border border-[#E2EAF2]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <GitFork className="w-3.5 h-3.5 text-teal-600" />
            Dependency Graph
          </button>
          <button
            onClick={() => setActiveTab('simulation')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
              activeTab === 'simulation'
                ? 'bg-white text-[#102A43] shadow-xs border border-[#E2EAF2]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5 text-teal-600" />
            Monte Carlo Twin
          </button>
        </div>
      </div>

      {activeTab === 'graph' ? (
        <>
          {/* Top KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-white border border-[#E2EAF2] rounded-xl p-3.5 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                <span>Critical Path Duration</span>
                <Clock className="w-3.5 h-3.5 text-rose-500" />
              </div>
              <div className="text-2xl font-bold text-[#102A43]">
                {liveNodes.length > 0 || sim ? (
                  <>
                    {criticalDuration + simulatedDelayDays}{' '}
                    <span className="text-xs font-normal text-slate-500">Days</span>
                  </>
                ) : (
                  '—'
                )}
              </div>
              <p className="text-[11px] text-rose-600 font-medium m-0 mt-0.5">
                {simulatedDelayDays > 0
                  ? `+${simulatedDelayDays}d simulated delay`
                  : criticalPath.length > 0
                    ? `${criticalPath.length} nodes on critical path`
                    : 'No critical path yet'}
              </p>
            </div>

            <div className="bg-white border border-[#E2EAF2] rounded-xl p-3.5 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                <span>Primary Bottleneck</span>
                <ShieldAlert className="w-3.5 h-3.5 text-amber-500" />
              </div>
              <div className="text-lg font-bold text-[#102A43] truncate">
                {sim?.bottleneck_department ?? '—'}
              </div>
              <p className="text-[11px] text-amber-700 font-medium m-0 mt-0.5">
                {sim?.bottleneck_frequency_pct != null
                  ? `${Math.round(sim.bottleneck_frequency_pct)}% of simulations`
                  : 'No simulation data'}
              </p>
            </div>

            <div className="bg-white border border-[#E2EAF2] rounded-xl p-3.5 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                <span>Active Dependencies</span>
                <Layers className="w-3.5 h-3.5 text-teal-600" />
              </div>
              <div className="text-2xl font-bold text-[#102A43]">
                {liveEdges.length}
              </div>
              <p className="text-[11px] text-teal-700 font-medium m-0 mt-0.5">
                Across {liveNodes.length} MAP nodes
              </p>
            </div>

            <div className="bg-white border border-[#E2EAF2] rounded-xl p-3.5 shadow-xs">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                <span>Completion Progress</span>
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold text-[#102A43]">
                {assurancePct != null ? `${assurancePct}%` : '—'}
              </div>
              <p className="text-[11px] text-emerald-700 font-medium m-0 mt-0.5">
                {liveNodes.length > 0
                  ? `${completedCount} of ${liveNodes.length} MAPs completed`
                  : 'No MAPs yet'}
              </p>
            </div>
          </div>

          {/* Main Workspace: Graph Canvas + Inspector Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left 8 Cols: Dependency Graph Canvas */}
            <div className="lg:col-span-8 bg-white border border-[#E2EAF2] rounded-xl p-4 shadow-xs flex flex-col justify-between">
              <div>
                {/* Graph Controls Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-2 border-b border-[#E2EAF2]">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowCriticalOnly(false)}
                      className={`px-2.5 py-1 rounded text-xs font-semibold transition-all ${
                        !showCriticalOnly
                          ? 'bg-[#102A43] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      All Dependencies ({liveEdges.length})
                    </button>
                    <button
                      onClick={() => setShowCriticalOnly(true)}
                      className={`px-2.5 py-1 rounded text-xs font-semibold transition-all flex items-center gap-1.5 ${
                        showCriticalOnly
                          ? 'bg-rose-600 text-white'
                          : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                      }`}
                    >
                      <Zap className="w-3 h-3" />
                      Critical Path Only ({criticalPath.length})
                    </button>
                  </div>

                  {/* Department Filter */}
                  <div className="flex items-center gap-1.5 text-xs text-slate-500">
                    <Filter className="w-3.5 h-3.5" />
                    <span>Dept:</span>
                    <select
                      value={departmentFilter}
                      onChange={(e) => setDepartmentFilter(e.target.value)}
                      className="text-xs bg-[#F2F7FB] border border-[#E2EAF2] rounded px-2 py-1 text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-teal-500"
                    >
                      {departments.map((d) => (
                        <option key={d} value={d}>
                          {d === 'all' ? 'All Departments' : d}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Graph Description Banner */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-xs text-slate-600 flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
                    <span>
                      Interactive DAG: Click any node to inspect upstream blockers and downstream dependencies.
                    </span>
                  </div>
                  {selectedNodeId && (
                    <button
                      onClick={() => setSelectedNodeId(null)}
                      className="text-[11px] text-teal-700 hover:underline font-semibold"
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
              <div className="mt-4 pt-3 border-t border-[#E2EAF2]">
                <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Zap className="w-3 h-3 text-rose-500" />
                  Sequential Critical Path Flow
                </div>
                {criticalPath.length === 0 ? (
                  <p className="text-xs text-slate-400 m-0">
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
                            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs transition-all ${
                              isNodeSelected
                                ? 'bg-[#102A43] text-white border-[#102A43] shadow-xs'
                                : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-800'
                            }`}
                          >
                            <span
                              className={`w-4.5 h-4.5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                                isNodeSelected
                                  ? 'bg-teal-500 text-white'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {index + 1}
                            </span>
                            <span className="font-medium">{node?.label ?? id}</span>
                            {node?.durationDays ? (
                              <span className="text-[10px] text-slate-400 font-mono">
                                {node.durationDays}d
                              </span>
                            ) : null}
                          </button>
                          {index < criticalPath.length - 1 && (
                            <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Right 4 Cols: Dedicated Node Inspector & Details */}
            <div className="lg:col-span-4 space-y-4">
              {selectedNode ? (
                <div className="bg-white border border-[#E2EAF2] rounded-xl p-4 shadow-xs space-y-4">
                  {/* Header */}
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="font-mono text-xs font-bold text-teal-700 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded">
                        {selectedNode.code}
                      </span>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-semibold border ${
                          selectedNode.critical
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {selectedNode.critical ? 'Critical Path' : 'Float Path'}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#102A43] m-0 leading-snug">
                      {selectedNode.label}
                    </h3>
                    <p className="text-xs text-slate-500 m-0 mt-0.5">
                      {selectedNode.department} • {selectedNode.phase}
                    </p>
                  </div>

                  {/* Critical Status Alert */}
                  <div
                    className={`p-3 rounded-lg border text-xs leading-relaxed ${
                      selectedNode.critical
                        ? 'bg-rose-50 border-rose-200 text-rose-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    {selectedNode.critical ? (
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        <div>
                          <strong className="block font-semibold">Critical Path Node</strong>
                          Delays on this task affect the final regulatory completion deadline.
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <strong className="block font-semibold">Non-Critical Node</strong>
                          Not on the zero-slack critical path.
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Attributes Grid */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-[#F2F7FB] p-2.5 rounded-lg border border-[#E2EAF2]">
                      <span className="text-slate-500 block text-[11px]">Duration SLA</span>
                      <span className="font-bold text-slate-900 text-sm">
                        {selectedNode.durationDays + (selectedNode.critical ? simulatedDelayDays : 0)} Days
                      </span>
                    </div>
                    <div className="bg-[#F2F7FB] p-2.5 rounded-lg border border-[#E2EAF2]">
                      <span className="text-slate-500 block text-[11px]">Task Status</span>
                      <span className="font-bold text-slate-900 text-sm">
                        {selectedNode.status}
                      </span>
                    </div>
                  </div>

                  {/* Description */}
                  <div className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                    <span className="font-semibold text-slate-700 block mb-0.5">Description:</span>
                    {selectedNode.description}
                  </div>

                  {/* Predecessors (Blocked by) */}
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                      <span>Blocked By (Predecessors)</span>
                      <span className="font-mono text-slate-400">{predecessors.length}</span>
                    </div>
                    {predecessors.length === 0 ? (
                      <div className="text-xs text-slate-400 italic bg-slate-50 p-2 rounded">
                        No predecessors
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {predecessors.map((p) => (
                          <button
                            key={p.id}
                            onClick={() => setSelectedNodeId(p.id)}
                            className="w-full text-left p-2 rounded-lg border border-slate-200 hover:border-teal-400 bg-white hover:bg-teal-50/40 text-xs flex items-center justify-between transition-colors"
                          >
                            <div>
                              <div className="font-semibold text-[#102A43]">{p.label}</div>
                              <div className="text-[11px] text-slate-500">
                                {p.department} • {p.durationDays}d
                              </div>
                            </div>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Successors (Blocks downstream) */}
                  <div>
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                      <span>Blocking Downstream (Successors)</span>
                      <span className="font-mono text-slate-400">{successors.length}</span>
                    </div>
                    {successors.length === 0 ? (
                      <div className="text-xs text-slate-400 italic bg-slate-50 p-2 rounded">
                        Terminal task
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {successors.map((s) => (
                          <button
                            key={s.id}
                            onClick={() => setSelectedNodeId(s.id)}
                            className="w-full text-left p-2 rounded-lg border border-slate-200 hover:border-teal-400 bg-white hover:bg-teal-50/40 text-xs flex items-center justify-between transition-colors"
                          >
                            <div>
                              <div className="font-semibold text-[#102A43]">{s.label}</div>
                              <div className="text-[11px] text-slate-500">
                                {s.department} • {s.durationDays}d
                              </div>
                            </div>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* What-If Simulation Trigger */}
                  <div className="pt-2 border-t border-[#E2EAF2] space-y-2">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      What-If Scenario Stress Testing
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setSimulatedDelayDays((prev) => (prev === 0 ? 5 : 0))}
                        className={`flex-1 text-xs py-1.5 px-3 rounded-lg font-semibold transition-all border ${
                          simulatedDelayDays > 0
                            ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                            : 'bg-white hover:bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {simulatedDelayDays > 0 ? 'Clear +5d Delay' : 'Simulate +5d Delay'}
                      </button>
                      <button
                        onClick={() => navigate('map-tasks')}
                        className="text-xs py-1.5 px-3 rounded-lg font-semibold bg-[#F2F7FB] hover:bg-slate-200 text-[#102A43] border border-[#E2EAF2] flex items-center gap-1"
                      >
                        View MAPs
                        <ExternalLink className="w-3 h-3 text-slate-500" />
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-[#E2EAF2] rounded-xl p-6 text-center text-slate-500">
                  <Network className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-700">No node selected</p>
                  <p className="text-xs text-slate-400">
                    Upload a circular and generate MAPs to inspect nodes.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Table: Dependency Matrix & Blocking Ledger */}
          <div className="bg-white border border-[#E2EAF2] rounded-xl p-4 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-sm font-bold text-[#102A43] m-0">
                  Dependency Linkage Matrix & Blocking Ledger
                </h3>
                <p className="text-xs text-slate-500 m-0 mt-0.5">
                  Precedence relationships between obligations, departments, and critical milestones.
                </p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 rounded text-slate-700">
                {liveEdges.length} Active Linkages
              </span>
            </div>

            {liveEdges.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center m-0">
                No dependency linkages found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#E2EAF2] text-slate-500 uppercase tracking-wider text-[10px]">
                      <th className="py-2.5 px-3">Predecessor (Source)</th>
                      <th className="py-2.5 px-3">Dep Type</th>
                      <th className="py-2.5 px-3">Successor (Target)</th>
                      <th className="py-2.5 px-3">Target Dept</th>
                      <th className="py-2.5 px-3">Path Type</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {liveEdges.map(([a, b]) => {
                      const na = liveNodes.find((n) => n.id === a)
                      const nb = liveNodes.find((n) => n.id === b)
                      const isCritical = criticalSet.has(a) && criticalSet.has(b)
                      return (
                        <tr key={`${a}-${b}`} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-2.5 px-3 font-semibold text-[#102A43]">
                            {na?.code ?? a} • {na?.label ?? a}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500 font-mono">
                            Finish-to-Start
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-[#102A43]">
                            {nb?.code ?? b} • {nb?.label ?? b}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {nb?.department ?? 'Unassigned'}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                isCritical
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {isCritical ? 'Critical Path' : 'Float Path'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              onClick={() => {
                                setSelectedNodeId(nb?.id || null)
                                window.scrollTo({ top: 120, behavior: 'smooth' })
                              }}
                              className="text-teal-700 hover:text-teal-900 font-semibold hover:underline"
                            >
                              Inspect Node →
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
        </>
      ) : (
        /* Monte Carlo Simulator View */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {!sim ? (
            <div className="lg:col-span-12 bg-white border border-[#E2EAF2] rounded-xl p-10 text-center text-slate-500">
              <Sliders className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700 m-0">
                No Monte Carlo simulation data
              </p>
              <p className="text-xs text-slate-400 m-0 mt-1">
                Upload a circular and generate MAPs to run simulations.
              </p>
            </div>
          ) : (
            <>
              {/* Department Workloads (6 col) */}
              <div className="lg:col-span-6 bg-white border border-[#E2EAF2] rounded-xl p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">
                      {sim.label ?? 'Scenario Estimate'} • {sim.calibrated ? 'Calibrated' : 'Uncalibrated'}
                    </span>
                    <h3 className="text-base font-bold text-[#102A43] m-0">
                      Department Workload Distribution
                    </h3>
                  </div>
                  {sim.data_completeness != null && (
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {Math.round(sim.data_completeness * 100)}% Data Quality
                    </span>
                  )}
                </div>

                {deptWorkloads.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center m-0">
                    No department workloads recorded.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {deptWorkloads.map(([dept, days]) => (
                      <div
                        key={dept}
                        className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-slate-700 font-medium">{dept}</span>
                          <span className="font-bold text-slate-800 font-mono">
                            {Math.round(days)}d
                          </span>
                        </div>
                        <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              dept === sim.bottleneck_department ? 'bg-rose-600' : 'bg-teal-600'
                            }`}
                            style={{ width: `${Math.round((days / maxWorkload) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Right 6 Cols: Simulation Results */}
              <div className="lg:col-span-6 space-y-4">
                <div className="bg-white border border-[#E2EAF2] rounded-xl p-5 shadow-xs">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider block">
                        Monte Carlo • {sim.iterations.toLocaleString()} Iterations
                      </span>
                      <h3 className="text-base font-bold text-[#102A43] m-0">
                        Simulation Result
                      </h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {sim.calibrated ? 'Calibrated' : 'Uncalibrated'}
                      </span>
                      {sim.bottleneck_department && (
                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                          Bottleneck: {sim.bottleneck_department}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="bg-[#F2F7FB] p-3 rounded-lg border border-[#E2EAF2]">
                      <span className="text-2xl font-bold text-[#102A43] block">
                        {sim.median_completion_days}d
                      </span>
                      <span className="text-slate-500">Median Completion</span>
                    </div>
                    <div className="bg-[#F2F7FB] p-3 rounded-lg border border-[#E2EAF2]">
                      <span className="text-2xl font-bold text-[#102A43] block">
                        {sim.p90_completion_days}d
                      </span>
                      <span className="text-slate-500">P90 Risk Scenario</span>
                    </div>
                    <div className="bg-[#F2F7FB] p-3 rounded-lg border border-[#E2EAF2]">
                      <span className="text-2xl font-bold text-[#102A43] block">
                        {sim.optimistic_completion_days}d
                      </span>
                      <span className="text-slate-500">Optimistic Estimate</span>
                    </div>
                    <div className="bg-[#F2F7FB] p-3 rounded-lg border border-[#E2EAF2]">
                      <span className="text-2xl font-bold text-[#102A43] block">
                        {sim.pessimistic_completion_days}d
                      </span>
                      <span className="text-slate-500">Pessimistic Scenario</span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
