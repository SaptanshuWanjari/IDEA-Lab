import { useState, useMemo } from "react"
import { ArrowRight, Calendar, FileText, Network, BarChart3 } from "lucide-react"
import { useApp } from "../App"
import {
  Card,
  SectionHead,
  StatusChip,
  statusToneFor,
  EmptyState,
} from "../components/ui"
import { useApi } from "../hooks/useApi"
import { api } from "../lib/api"
import type {
  GraphResponse,
  MAPOut,
  RegulationOut,
  SimulationResponse,
} from "../lib/types"

interface DeadlineTask {
  id: string
  task: string
  circular: string
  department: string
  dueDate: string
  status: "overdue" | "due-today" | "due-this-week" | "due-next-week"
  statusLabel: string
  overdueDays?: number
}

interface DeptProgress {
  department: string
  openMaps: number
  predicted: number
  risk: "High" | "Medium" | "Low"
}

interface CircularRecord {
  id: string
  title: string
  type: string
  maps: number
  status: string
  uploaded: string
}

type DeadlineFilter =
  | "all"
  | "overdue"
  | "due-today"
  | "due-this-week"
  | "due-next-week"
type DeptRiskFilter = "all" | "high" | "medium" | "low"

function handleRowKeyDown(
  e: React.KeyboardEvent<HTMLTableRowElement>,
  action: () => void,
) {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault()
    action()
  }
}

export default function DashboardPage() {
  const { navigate } = useApp()
  const [activeFilter, setActiveFilter] = useState<DeadlineFilter>("all")
  const [activeDeptFilter, setActiveDeptFilter] =
    useState<DeptRiskFilter>("all")

  const { data: regulations, loading } = useApi<RegulationOut[]>(
    () => api.get<RegulationOut[]>("/regulations/"),
    [],
  )
  const circulars = (regulations ?? []).slice(0, 5)
  const regIdsKey = circulars.map((r) => r.id).join(",")

  const { data: extras, loading: extrasLoading } = useApi<{
    mapsByReg: Record<string, MAPOut[]>
    simByReg: Record<string, SimulationResponse>
    deptByMapId: Record<string, string>
  }>(async () => {
    const mapsByReg: Record<string, MAPOut[]> = {}
    const simByReg: Record<string, SimulationResponse> = {}
    const deptByMapId: Record<string, string> = {}
    await Promise.all(
      circulars.map(async (reg) => {
        try {
          mapsByReg[reg.id] = await api.get<MAPOut[]>(
            `/maps/?regulation_id=${reg.id}`,
          )
        } catch {
          mapsByReg[reg.id] = []
        }
        try {
          simByReg[reg.id] = await api.get<SimulationResponse>(
            `/regulations/${reg.id}/simulate`,
          )
        } catch {
          /* no simulation yet */
        }
        try {
          const g = await api.get<GraphResponse>(
            `/regulations/${reg.id}/graph`,
          )
          for (const n of g.nodes ?? []) {
            if (n.department) deptByMapId[n.id] = n.department
          }
        } catch {
          /* no graph yet */
        }
      }),
    )
    return { mapsByReg, simByReg, deptByMapId }
  }, [regIdsKey])

  const mapsByReg = extras?.mapsByReg ?? {}
  const simByReg = extras?.simByReg ?? {}
  const deptByMapId = extras?.deptByMapId ?? {}
  const allMaps = useMemo(
    () => Object.values(mapsByReg).flat(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [extras],
  )
  const totalMaps = allMaps.length

  const regTitleById = useMemo(() => {
    const map: Record<string, string> = {}
    for (const r of regulations ?? []) {
      map[r.id] = r.title ?? "(untitled)"
    }
    return map
  }, [regulations])

  const {
    openMaps,
    completedMaps,
    overdueMaps,
    liveDeadlines,
    liveDeptProgress,
  } = useMemo(() => {
    const now = new Date()
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    ).getTime()

    const open: MAPOut[] = []
    const completed: MAPOut[] = []
    const overdue: MAPOut[] = []
    const deadlines: DeadlineTask[] = []
    const deptMap: Record<
      string,
      { open: number; completed: number; total: number; overdue: number }
    > = {}

    for (const m of allMaps) {
      const st = (m.status || "").toLowerCase()
      const isDone =
        st === "completed" ||
        st === "approved" ||
        m.approval_state === "approved"
      const isRejected = st === "rejected"
      const deptName =
        deptByMapId[m.id] || m.owner_department_id || "Unassigned"

      if (!deptMap[deptName]) {
        deptMap[deptName] = { open: 0, completed: 0, total: 0, overdue: 0 }
      }
      deptMap[deptName].total += 1

      if (isDone) {
        completed.push(m)
        deptMap[deptName].completed += 1
      } else if (!isRejected) {
        open.push(m)
        deptMap[deptName].open += 1

        if (m.deadline) {
          const d = new Date(m.deadline)
          const diffDays = Math.round(
            (new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() -
              startOfToday) /
              86400000,
          )
          let status: DeadlineTask["status"] = "due-next-week"
          let statusLabel = `In ${diffDays} days`
          let overdueDays: number | undefined

          if (diffDays < 0) {
            overdue.push(m)
            deptMap[deptName].overdue += 1
            status = "overdue"
            statusLabel = "Overdue"
            overdueDays = Math.abs(diffDays)
          } else if (diffDays === 0) {
            status = "due-today"
            statusLabel = "Due today"
          } else if (diffDays <= 7) {
            status = "due-this-week"
            statusLabel =
              diffDays === 1 ? "Tomorrow" : `In ${diffDays} days`
          }

          deadlines.push({
            id: m.id,
            task: m.description,
            circular: regTitleById[m.regulation_id] ?? "Regulation",
            department: deptName,
            dueDate: d.toLocaleDateString("en-IN", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            }),
            status,
            statusLabel,
            overdueDays,
          })
        }
      }
    }

    const deptProgress: DeptProgress[] = Object.entries(deptMap)
      .map(([department, stats]) => {
        const predicted =
          stats.total > 0
            ? Math.round((stats.completed / stats.total) * 100)
            : 0
        const risk: DeptProgress["risk"] =
          stats.overdue > 0 ? "High" : stats.open > 5 ? "Medium" : "Low"
        return {
          department,
          openMaps: stats.open,
          predicted,
          risk,
        }
      })
      .sort((a, b) => b.openMaps - a.openMaps)

    return {
      openMaps: open,
      completedMaps: completed,
      overdueMaps: overdue,
      liveDeadlines: deadlines,
      liveDeptProgress: deptProgress,
    }
  }, [allMaps, regTitleById, deptByMapId])

  const healthPct =
    totalMaps > 0 ? Math.round((completedMaps.length / totalMaps) * 100) : 0

  const filterCounts = useMemo(
    () => ({
      all: liveDeadlines.length,
      overdue: liveDeadlines.filter((d) => d.status === "overdue").length,
      "due-today": liveDeadlines.filter((d) => d.status === "due-today").length,
      "due-this-week": liveDeadlines.filter(
        (d) => d.status === "due-this-week",
      ).length,
      "due-next-week": liveDeadlines.filter(
        (d) => d.status === "due-next-week",
      ).length,
    }),
    [liveDeadlines],
  )

  const filteredDeadlines = useMemo(() => {
    if (activeFilter === "all") return liveDeadlines.slice(0, 5)
    return liveDeadlines.filter((d) => d.status === activeFilter).slice(0, 5)
  }, [activeFilter, liveDeadlines])

  const deptFilterCounts = useMemo(
    () => ({
      all: liveDeptProgress.length,
      high: liveDeptProgress.filter((d) => d.risk === "High").length,
      medium: liveDeptProgress.filter((d) => d.risk === "Medium").length,
      low: liveDeptProgress.filter((d) => d.risk === "Low").length,
    }),
    [liveDeptProgress],
  )

  const filteredDepts = useMemo(() => {
    if (activeDeptFilter === "all") return liveDeptProgress
    return liveDeptProgress.filter(
      (d) => d.risk.toLowerCase() === activeDeptFilter,
    )
  }, [activeDeptFilter, liveDeptProgress])

  const deptFilters: { key: DeptRiskFilter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "high", label: "High risk" },
    { key: "medium", label: "Medium" },
    { key: "low", label: "Low" },
  ]

  const circularTableData: CircularRecord[] = circulars.map((r) => ({
    id: r.id,
    title: r.title ?? "(untitled)",
    type: "RBI Circular",
    maps: (mapsByReg[r.id] ?? []).length,
    status: r.status,
    uploaded: new Date(r.created_at).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
  }))

  const activeSimulation = Object.values(simByReg)[0] ?? null
  const deptWorkloads = activeSimulation
    ? Object.entries(activeSimulation.department_workloads ?? {})
        .map(
          ([dept, totalDays]) =>
            [
              dept,
              totalDays / Math.max(activeSimulation.iterations || 1, 1),
            ] as [string, number],
        )
        .sort((a, b) => b[1] - a[1])
    : []

  const maxWorkloadDays =
    deptWorkloads.length > 0
      ? Math.max(...deptWorkloads.map(([, d]) => d), 1)
      : 1

  const simOptimistic = activeSimulation
    ? Math.round(activeSimulation.optimistic_completion_days)
    : null
  const simMedian = activeSimulation
    ? Math.round(activeSimulation.median_completion_days)
    : null
  const simP90 = activeSimulation
    ? Math.round(activeSimulation.p90_completion_days)
    : null
  const simPessimistic = activeSimulation
    ? Math.max(
        Math.round(activeSimulation.pessimistic_completion_days),
        simP90 ?? 1,
        1,
      )
    : 1

  const filters: { key: DeadlineFilter; label: string }[] = [
    { key: "all", label: "All" },
    { key: "overdue", label: "Overdue" },
    { key: "due-today", label: "Due today" },
    { key: "due-this-week", label: "This week" },
    { key: "due-next-week", label: "Next week" },
  ]

  const postureSummary = useMemo(() => {
    if (loading || extrasLoading) return "Loading current compliance posture..."
    if (totalMaps === 0) {
      return "No Measurable Action Points generated yet. Upload an RBI circular to begin."
    }
    if (overdueMaps.length > 0) {
      return `${overdueMaps.length} overdue and ${openMaps.length} open MAPs across ${circulars.length} active circulars.`
    }
    return `${openMaps.length} open MAPs across ${circulars.length} active circulars. No overdue items.`
  }, [
    loading,
    extrasLoading,
    totalMaps,
    overdueMaps.length,
    openMaps.length,
    circulars.length,
  ])

  const isLoadingInitial = loading && !regulations

  return (
    <div className="space-y-6">
      {/* ===== PAGE TITLE & POSTURE SUMMARY ===== */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="pv-h1">Compliance overview</h1>
          <p className="pv-sub">{postureSummary}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            className="pv-btn-outline"
            onClick={() => navigate("regulations")}
          >
            View circulars
          </button>
          <button
            type="button"
            className="pv-btn-primary"
            onClick={() =>
              navigate(totalMaps === 0 ? "regulations" : "map-tasks")
            }
          >
            {overdueMaps.length > 0
              ? `Review ${overdueMaps.length} overdue`
              : totalMaps === 0
                ? "Upload circular"
                : "Open MAP Tasks"}
          </button>
        </div>
      </div>

      {/* ===== UNIFIED KPI LEDGER STRIP ===== */}
      {isLoadingInitial ? (
        <div className="bg-white border border-[#E5E5E0] rounded-md grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E5E0]">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="p-4 sm:p-5 space-y-2.5">
              <div className="h-3.5 w-24 rounded bg-[#F2F2EE]" />
              <div className="h-7 w-16 rounded bg-[#E5E5E0]" />
              <div className="h-3 w-28 rounded bg-[#F2F2EE]" />
            </div>
          ))}
        </div>
      ) : (
        <section
          aria-label="Key compliance metrics"
          className="bg-white border border-[#E5E5E0] rounded-md grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E5E0]"
        >
          <div className="p-4 sm:p-5">
            <div className="text-[13px] font-medium text-[#52524E]">
              Completion rate
            </div>
            <div
              className={`mt-1.5 text-[26px] font-semibold leading-tight tabular-nums ${
                totalMaps > 0 ? "text-[#141413]" : "text-[#6B6B65]"
              }`}
            >
              {totalMaps > 0 ? `${healthPct}%` : "—"}
            </div>
            <div className="mt-1.5 text-[12px] text-[#6B6B65] tabular-nums">
              {totalMaps > 0
                ? `${completedMaps.length} of ${totalMaps} MAPs completed`
                : "No MAPs tracked"}
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate("map-tasks")}
            className="p-4 sm:p-5 text-left hover:bg-[#F7F7F5] transition-colors cursor-pointer"
          >
            <div className="text-[13px] font-medium text-[#52524E]">
              Open MAPs
            </div>
            <div className="mt-1.5 text-[26px] font-semibold leading-tight tabular-nums text-[#141413]">
              {openMaps.length}
            </div>
            <div className="mt-1.5 text-[12px] text-[#6B6B65] tabular-nums">
              Across {circulars.length}{" "}
              {circulars.length === 1 ? "circular" : "circulars"}
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate("map-tasks")}
            className="p-4 sm:p-5 text-left hover:bg-[#F7F7F5] transition-colors cursor-pointer"
          >
            <div className="text-[13px] font-medium text-[#52524E]">
              Overdue MAPs
            </div>
            <div
              className={`mt-1.5 text-[26px] font-semibold leading-tight tabular-nums ${
                overdueMaps.length > 0 ? "text-[#B91C1C]" : "text-[#141413]"
              }`}
            >
              {overdueMaps.length}
            </div>
            <div
              className={`mt-1.5 text-[12px] ${
                overdueMaps.length > 0
                  ? "text-[#B91C1C] font-medium"
                  : "text-[#6B6B65]"
              }`}
            >
              {overdueMaps.length > 0
                ? "Past confirmed due date"
                : "No overdue items"}
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate("digital-twin")}
            className="p-4 sm:p-5 text-left hover:bg-[#F7F7F5] transition-colors cursor-pointer"
          >
            <div className="text-[13px] font-medium text-[#52524E]">
              Median twin ETA
            </div>
            <div
              className={`mt-1.5 text-[26px] font-semibold leading-tight tabular-nums ${
                simMedian != null ? "text-[#141413]" : "text-[#6B6B65]"
              }`}
            >
              {simMedian != null ? (
                <>
                  {simMedian}{" "}
                  <span className="text-[14px] font-normal text-[#6B6B65]">
                    days
                  </span>
                </>
              ) : (
                "—"
              )}
            </div>
            <div className="mt-1.5 text-[12px] text-[#6B6B65] tabular-nums">
              {simP90 != null
                ? `P90 horizon ${simP90} days`
                : "Awaiting simulation"}
            </div>
          </button>
        </section>
      )}

      {/* ===== ROW 1: UPCOMING DEADLINES (7 col) + DIGITAL COMPLIANCE TWIN (5 col) ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <Card className="lg:col-span-7 flex flex-col">
          <SectionHead
            icon={<Calendar className="w-[18px] h-[18px]" strokeWidth={1.75} />}
            title="Upcoming deadlines"
            sub="Confirmed due dates across departments."
            right={
              <button
                type="button"
                className="pv-btn-ghost"
                onClick={() => navigate("map-tasks")}
              >
                View all
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            }
          />

          <div
            role="tablist"
            aria-label="Filter deadlines by window"
            className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-[#E5E5E0] mb-3"
          >
            {filters.map((f) => (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={activeFilter === f.key}
                className="pv-filter"
                data-active={activeFilter === f.key ? "true" : undefined}
                onClick={() => setActiveFilter(f.key)}
              >
                <span>{f.label}</span>
                <span className="pv-filter-count">{filterCounts[f.key]}</span>
              </button>
            ))}
          </div>

          {filteredDeadlines.length > 0 ? (
            <div className="pv-table-wrap flex-1">
              <table className="pv-table">
                <thead>
                  <tr>
                    <th className="w-[46%]">Action item</th>
                    <th>Department</th>
                    <th className="text-right">Due date</th>
                    <th className="text-right">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDeadlines.map((row) => (
                    <tr
                      key={row.id}
                      tabIndex={0}
                      role="button"
                      aria-label={`Open MAP task: ${row.task}`}
                      className="cursor-pointer"
                      onClick={() => navigate("map-tasks")}
                      onKeyDown={(e) =>
                        handleRowKeyDown(e, () => navigate("map-tasks"))
                      }
                    >
                      <td>
                        <div className="font-medium text-[#141413] leading-snug line-clamp-1">
                          {row.task}
                        </div>
                        <div className="text-[12px] text-[#6B6B65] truncate max-w-[320px] mt-0.5">
                          {row.circular}
                        </div>
                      </td>
                      <td className="text-[#52524E] whitespace-nowrap">
                        {row.department}
                      </td>
                      <td className="text-right whitespace-nowrap tabular-nums">
                        <div className="text-[#141413]">{row.dueDate}</div>
                        {row.overdueDays ? (
                          <div className="text-[12px] text-[#B91C1C] font-medium">
                            +{row.overdueDays}d late
                          </div>
                        ) : null}
                      </td>
                      <td className="text-right">
                        <StatusChip
                          tone={
                            row.status === "overdue"
                              ? "bad"
                              : row.status === "due-today"
                                ? "warn"
                                : "neutral"
                          }
                        >
                          {row.statusLabel}
                        </StatusChip>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No deadlines in this window"
              hint="Select another filter or open MAP Tasks to inspect all items."
              className="flex-1"
            />
          )}
        </Card>

        {/* Digital Compliance Twin — warm stone analytical panel */}
        <section
          aria-label="Digital Compliance Twin"
          className="lg:col-span-5 bg-[#F7F7F5] border border-[#E5E5E0] rounded-md p-5 flex flex-col justify-between min-w-0"
        >
          <div>
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Network
                    className="w-[18px] h-[18px] text-[#0D9488] shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <h2 className="text-[16px] font-semibold text-[#141413] tracking-tight leading-snug m-0">
                    Digital Compliance Twin
                  </h2>
                </div>
                <p className="text-[13px] text-[#52524E] mt-1 leading-snug m-0">
                  Monte Carlo completion forecast across active dependencies.
                </p>
              </div>
              <StatusChip tone={activeSimulation ? "teal" : "neutral"}>
                {activeSimulation ? "Calibrated" : "Standby"}
              </StatusChip>
            </div>

            {activeSimulation ? (
              <div className="space-y-4">
                <div className="bg-white border border-[#E5E5E0] rounded p-3.5">
                  <div className="flex items-baseline justify-between gap-2 mb-3">
                    <div>
                      <div className="text-[12px] font-medium text-[#6B6B65]">
                        Data completeness
                      </div>
                      <div className="text-[24px] font-semibold text-[#141413] tabular-nums leading-tight mt-0.5">
                        {activeSimulation.data_completeness != null
                          ? `${Math.round(activeSimulation.data_completeness * 100)}%`
                          : "—"}
                      </div>
                    </div>
                    <div className="text-right text-[12px] text-[#6B6B65] tabular-nums">
                      {activeSimulation.iterations} runs
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="relative h-2 bg-[#EFEFEA] rounded-sm overflow-hidden">
                      <div
                        className="absolute top-0 bottom-0 bg-[#99F6E4]"
                        style={{
                          left: `${Math.min(100, ((simOptimistic ?? 0) / simPessimistic) * 100)}%`,
                          width: `${Math.max(
                            6,
                            (((simP90 ?? 0) - (simOptimistic ?? 0)) /
                              simPessimistic) *
                              100,
                          )}%`,
                        }}
                      />
                      {simMedian != null && (
                        <div
                          className="absolute top-0 bottom-0 w-1 bg-[#0D9488]"
                          style={{
                            left: `${Math.min(98, (simMedian / simPessimistic) * 100)}%`,
                          }}
                        />
                      )}
                    </div>
                    <div className="flex items-center justify-between text-[12px] tabular-nums text-[#6B6B65]">
                      <span>Opt {simOptimistic ?? "—"}d</span>
                      <span className="font-medium text-[#141413]">
                        Median {simMedian ?? "—"}d
                      </span>
                      <span>P90 {simP90 ?? "—"}d</span>
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-[#E5E5E0] rounded p-3.5">
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="text-[12px] font-medium text-[#52524E]">
                      Department workload
                    </span>
                    <span className="text-[12px] text-[#6B6B65]">
                      {activeSimulation.bottleneck_department ? (
                        <>
                          Bottleneck:{" "}
                          <span className="font-medium text-[#B91C1C]">
                            {activeSimulation.bottleneck_department}
                          </span>
                        </>
                      ) : (
                        "No bottleneck"
                      )}
                    </span>
                  </div>

                  {deptWorkloads.length > 0 ? (
                    <div className="space-y-2.5">
                      {deptWorkloads.slice(0, 5).map(([dept, days]) => {
                        const isBottleneck =
                          dept === activeSimulation.bottleneck_department
                        const pct = Math.max(
                          4,
                          Math.round((days / maxWorkloadDays) * 100),
                        )
                        return (
                          <div key={dept} className="space-y-1">
                            <div className="flex items-center justify-between text-[12.5px]">
                              <span
                                className={
                                  isBottleneck
                                    ? "font-medium text-[#141413]"
                                    : "text-[#52524E]"
                                }
                              >
                                {dept}
                              </span>
                              <span className="tabular-nums font-medium text-[#141413]">
                                {Math.round(days)} d
                              </span>
                            </div>
                            <div className="h-1.5 bg-[#EFEFEA] rounded-sm overflow-hidden">
                              <div
                                className={`h-full ${
                                  isBottleneck
                                    ? "bg-[#B91C1C]"
                                    : "bg-[#0D9488]"
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <div className="text-[12.5px] text-[#6B6B65]">
                      No department workload breakdown available yet.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <EmptyState
                title="Awaiting simulation data"
                hint="Upload a circular and generate MAPs to compute timeline estimates."
                className="bg-white"
              />
            )}
          </div>

          <div className="mt-4 pt-3 border-t border-[#E5E5E0] flex justify-end">
            <button
              type="button"
              className="pv-btn-outline w-full sm:w-auto"
              onClick={() => navigate("digital-twin")}
            >
              Open Dependency Graph &amp; Twin
              <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
            </button>
          </div>
        </section>
      </div>

      {/* ===== ROW 2: DEPARTMENT PROGRESS & RISK (5 col) + RECENT CIRCULARS (7 col) ===== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <Card className="lg:col-span-5 flex flex-col">
          <SectionHead
            icon={<BarChart3 className="w-[18px] h-[18px]" strokeWidth={1.75} />}
            title="Department progress & risk"
            sub="Open MAPs and completion rate per team."
            right={
              <button
                type="button"
                className="pv-btn-ghost"
                onClick={() => navigate("map-tasks")}
              >
                View MAPs
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            }
          />

          <div
            role="tablist"
            aria-label="Filter departments by risk"
            className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-[#E5E5E0] mb-3"
          >
            {deptFilters.map((f) => (
              <button
                key={f.key}
                type="button"
                role="tab"
                aria-selected={activeDeptFilter === f.key}
                className="pv-filter"
                data-active={activeDeptFilter === f.key ? "true" : undefined}
                onClick={() => setActiveDeptFilter(f.key)}
              >
                <span>{f.label}</span>
                <span className="pv-filter-count">
                  {deptFilterCounts[f.key]}
                </span>
              </button>
            ))}
          </div>

          {filteredDepts.length > 0 ? (
            <div className="pv-table-wrap flex-1">
              <table className="pv-table">
                <thead>
                  <tr>
                    <th>Department</th>
                    <th className="text-right">Open</th>
                    <th className="text-right">Completion</th>
                    <th className="text-right">Risk</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDepts.map((dept) => (
                    <tr
                      key={dept.department}
                      tabIndex={0}
                      role="button"
                      aria-label={`View MAP tasks for ${dept.department}`}
                      className="cursor-pointer"
                      onClick={() => navigate("map-tasks")}
                      onKeyDown={(e) =>
                        handleRowKeyDown(e, () => navigate("map-tasks"))
                      }
                    >
                      <td className="font-medium text-[#141413]">
                        {dept.department}
                      </td>
                      <td className="text-right tabular-nums text-[#52524E]">
                        {dept.openMaps}
                      </td>
                      <td className="text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <div className="w-14 h-1.5 bg-[#EFEFEA] rounded-sm overflow-hidden">
                            <div
                              className={`h-full ${
                                dept.risk === "High"
                                  ? "bg-[#B91C1C]"
                                  : dept.risk === "Medium"
                                    ? "bg-[#D97706]"
                                    : "bg-[#0D9488]"
                              }`}
                              style={{ width: `${dept.predicted}%` }}
                            />
                          </div>
                          <span className="tabular-nums font-medium text-[#141413] w-9 text-right">
                            {dept.predicted}%
                          </span>
                        </div>
                      </td>
                      <td className="text-right">
                        <StatusChip
                          tone={
                            dept.risk === "High"
                              ? "bad"
                              : dept.risk === "Medium"
                                ? "warn"
                                : "ok"
                          }
                        >
                          {dept.risk}
                        </StatusChip>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No departments in this risk tier"
              hint="Select another risk filter."
              className="flex-1"
            />
          )}
        </Card>

        <Card className="lg:col-span-7 flex flex-col">
          <SectionHead
            icon={<FileText className="w-[18px] h-[18px]" strokeWidth={1.75} />}
            title="Recent circulars"
            sub="Latest uploaded RBI regulations and MAP counts."
            right={
              <button
                type="button"
                className="pv-btn-ghost"
                onClick={() => navigate("regulations")}
              >
                View all
                <ArrowRight className="w-4 h-4" strokeWidth={1.75} />
              </button>
            }
          />

          {circularTableData.length > 0 ? (
            <div className="pv-table-wrap flex-1">
              <table className="pv-table">
                <thead>
                  <tr>
                    <th className="w-[52%]">Circular</th>
                    <th className="text-right">MAPs</th>
                    <th className="text-right">Status</th>
                    <th className="text-right">Uploaded</th>
                  </tr>
                </thead>
                <tbody>
                  {circularTableData.map((row) => (
                    <tr
                      key={row.id}
                      tabIndex={0}
                      role="button"
                      aria-label={`Open circular ${row.title}`}
                      className="cursor-pointer"
                      onClick={() => navigate("regulation-detail", row.id)}
                      onKeyDown={(e) =>
                        handleRowKeyDown(e, () =>
                          navigate("regulation-detail", row.id),
                        )
                      }
                    >
                      <td>
                        <div className="font-medium text-[#141413] truncate max-w-[340px]">
                          {row.title}
                        </div>
                        <div className="text-[12px] text-[#6B6B65] mt-0.5">
                          {row.type}
                        </div>
                      </td>
                      <td className="text-right tabular-nums font-medium text-[#141413]">
                        {row.maps}
                      </td>
                      <td className="text-right">
                        <StatusChip tone={statusToneFor(row.status)}>
                          {row.status}
                        </StatusChip>
                      </td>
                      <td className="text-right tabular-nums text-[#52524E] whitespace-nowrap">
                        {row.uploaded}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              title="No circulars uploaded"
              hint="Upload an RBI circular to start generating MAPs."
              className="flex-1"
            />
          )}
        </Card>
      </div>
    </div>
  )
}
