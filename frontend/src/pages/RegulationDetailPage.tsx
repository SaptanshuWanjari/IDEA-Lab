import { useMemo, useState } from "react"
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  GitFork,
  History,
  ListChecks,
  BookOpen,
  Play,
  ShieldCheck,
} from "lucide-react"
import { useApp } from "../App"
import { useApi } from "../hooks/useApi"
import { api, pilotApi } from "../lib/api"
import { getPoliciesForReg } from "../lib/bankDemoManifest"
import PolicyDrawer from "../components/PolicyDrawer"
import ObligationReview from "../components/ObligationReview"
import DependencyGraph from "../components/DependencyGraph"
import type {
  RegulationOut,
  MAPOut,
  GraphResponse,
  IngestResponse,
  ObligationOut,
} from "../lib/types"
import { canReviewRole } from "../lib/types"
import {
  Card,
  SectionHead,
  StatusChip,
  statusToneFor,
  EmptyState,
} from "../components/ui"

export default function RegulationDetailPage() {
  const { navigate, toast, selectedId, user } = useApp()
  const [activeTab, setActiveTab] = useState<"maps" | "graph" | "history">(
    "maps",
  )
  const [ingesting, setIngesting] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [policyOpen, setPolicyOpen] = useState(false)
  const [reviewBusy, setReviewBusy] = useState<string | null>(null)
  const canReview = canReviewRole(user?.role)

  const {
    data: regulation,
    loading: regLoading,
    error: regError,
    refetch: regRefetch,
  } = useApi<RegulationOut>(() => {
    if (!selectedId) return Promise.reject(new Error("No regulation selected"))
    return api.get<RegulationOut>(`/regulations/${selectedId}`)
  }, [selectedId])

  const {
    data: maps,
    loading: mapsLoading,
    refetch: mapsRefetch,
  } = useApi<MAPOut[]>(() => {
    if (!selectedId) return Promise.resolve([])
    return api.get<MAPOut[]>(`/maps/?regulation_id=${selectedId}`)
  }, [selectedId])

  const { data: graph, loading: graphLoading } = useApi<GraphResponse>(() => {
    if (!selectedId || activeTab !== "graph")
      return Promise.resolve({
        nodes: [],
        edges: [],
        critical_path: [],
        topological_order: [],
      })
    return api.get<GraphResponse>(`/regulations/${selectedId}/graph`)
  }, [selectedId, activeTab])

  const { data: obligations, refetch: obligationsRefetch } =
    useApi<ObligationOut[]>(() => {
      if (!selectedId) return Promise.resolve([])
      return pilotApi.listObligations(selectedId)
    }, [selectedId])

  const handleObligationDecision = async (
    ob: ObligationOut,
    decision: "approve" | "reject",
    rationale?: string,
  ) => {
    if (!selectedId || !user) return
    setReviewBusy(ob.id)
    try {
      await pilotApi.reviewObligation(selectedId, ob.id, {
        decision,
        reviewer_id: user.id,
        rationale,
      })
      toast(
        "success",
        decision === "approve" ? "Obligation approved" : "Obligation rejected",
      )
      obligationsRefetch()
    } catch (err: unknown) {
      toast(
        "error",
        "Obligation review failed",
        err instanceof Error ? err.message : "Unknown error",
      )
    } finally {
      setReviewBusy(null)
    }
  }

  const linkedPolicies = useMemo(
    () =>
      getPoliciesForReg(
        selectedId ?? "",
        regulation?.title,
        regulation?.summary,
        regulation?.source_pdf_url,
      ),
    [
      selectedId,
      regulation?.title,
      regulation?.summary,
      regulation?.source_pdf_url,
    ],
  )

  const handleIngest = async () => {
    if (!selectedId) return
    setIngesting(true)
    try {
      const res = await api.post<IngestResponse>(
        `/regulations/${selectedId}/ingest`,
      )
      toast(
        "success",
        `Ingested ${res.clause_count} clauses (${res.document_class})`,
      )
      regRefetch()
    } catch (err: unknown) {
      toast(
        "error",
        "Ingest failed",
        err instanceof Error ? err.message : "Unknown error",
      )
    } finally {
      setIngesting(false)
    }
  }

  const handleGenerate = async () => {
    if (!selectedId) return
    setGenerating(true)
    try {
      const newMaps = await api.post<MAPOut[]>(
        `/regulations/${selectedId}/generate?demo=true`,
      )
      toast("success", `Generated ${newMaps.length} MAPs`)
      mapsRefetch()
      regRefetch()
    } catch (err: unknown) {
      toast(
        "error",
        "Generate failed",
        err instanceof Error ? err.message : "Unknown error",
      )
    } finally {
      setGenerating(false)
    }
  }

  if (!selectedId) {
    return (
      <div className="w-full py-16 flex items-center justify-center">
        <Card className="max-w-md w-full">
          <EmptyState
            icon={<FileText className="w-5 h-5" />}
            title="No regulation selected"
            hint="Return to the circulars ledger to select and inspect an RBI compliance folio."
            action={
              <button
                onClick={() => navigate("regulations")}
                className="h-8.5 px-3.5 rounded-[6px] bg-[#0D9488] hover:bg-[#0F766E] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Return to Regulations</span>
              </button>
            }
          />
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[12.5px]">
        <button
          onClick={() => navigate("regulations")}
          className="inline-flex items-center gap-1.5 text-[#52524E] hover:text-[#141413] font-medium transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Regulations</span>
        </button>
        <span className="text-[#D0D0C8]">/</span>
        <span className="font-mono text-[12px] text-[#6B6B65]">
          {selectedId.slice(0, 8)}…
        </span>
      </nav>

      {/* Error Alert */}
      {regError && (
        <div
          role="alert"
          className="p-3 rounded-[6px] bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] flex items-center justify-between gap-3"
        >
          <p className="text-[12.5px] font-medium m-0">{regError}</p>
          <button
            onClick={regRefetch}
            className="px-2.5 py-1 rounded-[4px] border border-[#FECACA] bg-white text-[12px] font-medium text-[#B91C1C] cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Folio Header Card (Unified Stone Surface) */}
      <Card>
        {regLoading ? (
          <div className="h-28 bg-[#F2F2EE] rounded-[6px]" />
        ) : (
          regulation && (
            <div>
              <div className="flex items-center gap-2.5 mb-2.5 flex-wrap">
                <span className="font-mono text-[11.5px] font-medium bg-[#F2F2EE] text-[#141413] border border-[#E5E5E0] px-2 py-0.5 rounded-[4px]">
                  {regulation.id.slice(0, 8)}…
                </span>
                <StatusChip tone={statusToneFor(regulation.status)}>
                  {regulation.status}
                </StatusChip>
              </div>

              <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#141413] leading-snug m-0 max-w-4xl">
                {regulation.title ?? "(untitled)"}
              </h1>

              {regulation.summary && (
                <p className="text-[13px] text-[#52524E] mt-2 mb-0 leading-relaxed max-w-4xl">
                  {regulation.summary}
                </p>
              )}
            </div>
          )
        )}

        <div className="flex items-center gap-2 mt-4 pt-4 border-t border-[#EFEFEA] flex-wrap">
          <button
            onClick={handleIngest}
            disabled={ingesting}
            className="h-8.5 px-3.5 rounded-[6px] border border-[#D0D0C8] bg-white hover:bg-[#F7F7F5] text-[#141413] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            <FileText className="w-3.5 h-3.5 text-[#52524E]" />
            <span>{ingesting ? "Ingesting…" : "Ingest PDF"}</span>
          </button>
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="h-8.5 px-3.5 rounded-[6px] bg-[#0D9488] hover:bg-[#0F766E] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{generating ? "Generating…" : "Generate MAPs"}</span>
          </button>
          {linkedPolicies.length > 0 ? (
            <button
              onClick={() => setPolicyOpen(true)}
              className="h-8.5 px-3.5 rounded-[6px] border border-[#D0D0C8] bg-[#F7F7F5] hover:bg-[#EAEAE4] text-[#141413] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#52524E]" />
              <span>Internal policy ({linkedPolicies[0].version})</span>
            </button>
          ) : (
            <span className="text-[12px] text-[#6B6B65] ml-1">
              No linked policy
            </span>
          )}
        </div>
      </Card>

      {/* Internal Policy Drawer */}
      <PolicyDrawer
        open={policyOpen}
        policies={linkedPolicies}
        onClose={() => setPolicyOpen(false)}
      />

      {/* Obligations Review Section */}
      <Card>
        <div data-testid="obligation-section">
          <SectionHead
            icon={<ShieldCheck className="w-[18px] h-[18px]" />}
            title="Obligations"
            sub="Each obligation carries its source quote and page. Approval requires a valid citation and a reviewer different from the creator."
            right={
              <span className="text-[12px] text-[#6B6B65] tabular-nums">
                {(obligations ?? []).length} candidate(s)
              </span>
            }
          />
          {(obligations ?? []).length === 0 ? (
            <EmptyState
              title="No obligation candidates yet"
              hint="Ingest the circular to extract obligations."
            />
          ) : (
            <div className="flex flex-col gap-3">
              {(obligations ?? []).map((ob) => (
                <ObligationReview
                  key={ob.id}
                  obligation={ob}
                  canReview={canReview}
                  busy={reviewBusy === ob.id}
                  onApprove={(rationale) =>
                    void handleObligationDecision(ob, "approve", rationale)
                  }
                  onReject={(rationale) =>
                    void handleObligationDecision(ob, "reject", rationale)
                  }
                />
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Tabbed Detail Workspace */}
      <Card>
        <div
          role="tablist"
          aria-label="Folio sections"
          className="flex items-center gap-5 border-b border-[#EFEFEA] pb-3 mb-4"
        >
          <button
            role="tab"
            aria-selected={activeTab === "maps"}
            onClick={() => setActiveTab("maps")}
            className={`pb-1.5 -mb-[13px] border-b-2 text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === "maps"
                ? "border-[#0D9488] text-[#141413]"
                : "border-transparent text-[#6B6B65] hover:text-[#141413]"
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            <span>MAPs</span>
            {maps && (
              <span className="text-[11px] tabular-nums text-[#6B6B65]">
                {maps.length}
              </span>
            )}
          </button>

          <button
            role="tab"
            aria-selected={activeTab === "graph"}
            onClick={() => setActiveTab("graph")}
            className={`pb-1.5 -mb-[13px] border-b-2 text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === "graph"
                ? "border-[#0D9488] text-[#141413]"
                : "border-transparent text-[#6B6B65] hover:text-[#141413]"
            }`}
          >
            <GitFork className="w-3.5 h-3.5" />
            <span>Dependency graph</span>
          </button>

          <button
            role="tab"
            aria-selected={activeTab === "history"}
            onClick={() => setActiveTab("history")}
            className={`pb-1.5 -mb-[13px] border-b-2 text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === "history"
                ? "border-[#0D9488] text-[#141413]"
                : "border-transparent text-[#6B6B65] hover:text-[#141413]"
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>History</span>
          </button>
        </div>

        {/* Tab Panel: MAPs */}
        {activeTab === "maps" && (
          <div className="flex flex-col gap-2.5">
            {mapsLoading ? (
              <div className="h-36 bg-[#F2F2EE] rounded-[6px]" />
            ) : (maps ?? []).length === 0 ? (
              <EmptyState
                title="No MAPs yet"
                hint="Ingest the PDF, then generate MAPs to populate this folio."
              />
            ) : (
              (maps ?? []).map((map) => (
                <div
                  key={map.id}
                  onClick={() => navigate("map-review", map.id)}
                  className="p-3.5 rounded-[6px] border border-[#E5E5E0] bg-white hover:border-[#0D9488] hover:bg-[#F7F7F5] transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
                        <span className="font-mono text-[11.5px] text-[#52524E]">
                          {map.id.slice(0, 8)}…
                        </span>
                        <StatusChip tone={statusToneFor(map.status)}>
                          {map.status}
                        </StatusChip>
                        {map.approval_state && (
                          <span className="text-[11.5px] text-[#6B6B65] font-medium">
                            {map.approval_state}
                          </span>
                        )}
                      </div>
                      <p className="text-[13.5px] font-medium text-[#141413] m-0 leading-snug">
                        {map.description}
                      </p>
                      <div className="flex gap-4 mt-1.5 text-[12px] text-[#6B6B65] tabular-nums">
                        {map.deadline && <span>Due {map.deadline}</span>}
                        {map.estimated_days != null && (
                          <span>Est. {map.estimated_days}d</span>
                        )}
                      </div>
                    </div>
                    {map.confidence != null && (
                      <span className="text-[18px] font-semibold text-[#141413] tabular-nums shrink-0">
                        {Math.round(map.confidence * 100)}%
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}

            <button
              onClick={() => navigate("map-tasks")}
              className="mt-1 h-9 rounded-[6px] border border-dashed border-[#D0D0C8] bg-[#F7F7F5] hover:bg-[#EFEFEA] text-[#141413] text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>View all MAP tasks</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#52524E]" />
            </button>
          </div>
        )}

        {/* Tab Panel: Dependency Graph */}
        {activeTab === "graph" && (
          <div>
            {graphLoading ? (
              <div className="h-36 bg-[#F2F2EE] rounded-[6px]" />
            ) : !graph || graph.nodes.length === 0 ? (
              <EmptyState
                title="No dependency graph yet"
                hint="Generate MAPs first to build the dependency lattice."
              />
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[12px] text-[#52524E] m-0 tabular-nums">
                    {graph.nodes.length} nodes · {graph.edges.length} edges ·{" "}
                    {graph.critical_path.length} critical
                  </p>
                  <button
                    onClick={() => navigate("digital-twin")}
                    className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[#0F766E] hover:underline cursor-pointer"
                  >
                    <span>Open in Digital Twin</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="bg-[#F7F7F5] border border-[#E5E5E0] rounded-[6px] p-3">
                  <DependencyGraph
                    customNodes={graph.nodes}
                    customEdges={graph.edges}
                    customCriticalPath={graph.critical_path}
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  {graph.nodes.map((n) => (
                    <span
                      key={n.id}
                      className="bg-[#F7F7F5] border border-[#E5E5E0] text-[#141413] rounded-[4px] text-[12px] font-medium px-2.5 py-1"
                    >
                      {n.label || n.id.slice(0, 8)}
                      {n.department && (
                        <span className="font-normal text-[#6B6B65]">
                          {" "}
                          · {n.department}
                        </span>
                      )}
                    </span>
                  ))}
                </div>

                {graph.critical_path.length > 0 && (
                  <div className="pt-3 border-t border-[#EFEFEA]">
                    <p className="text-[12px] font-semibold text-[#B91C1C] mb-2">
                      Critical path
                    </p>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {graph.critical_path.map((id, i) => {
                        const n = graph.nodes.find((x) => x.id === id)
                        return (
                          <span key={id} className="flex items-center gap-1.5">
                            <StatusChip tone="bad">
                              {n?.label ?? id.slice(0, 8)}
                            </StatusChip>
                            {i < graph.critical_path.length - 1 && (
                              <ArrowRight className="w-3.5 h-3.5 text-[#B91C1C]" />
                            )}
                          </span>
                        )
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab Panel: History Audit Trail */}
        {activeTab === "history" && (
          <div>
            {regulation ? (
              <div className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-[#0D9488] shrink-0 mt-1" />
                  <span className="w-px flex-1 bg-[#E5E5E0] mt-1.5" />
                </div>
                <div>
                  <p className="text-[13px] text-[#141413] m-0">
                    <strong className="font-medium">System</strong> — regulation uploaded
                  </p>
                  <p className="text-[12px] text-[#6B6B65] mt-1 mb-0 tabular-nums">
                    {new Date(regulation.created_at).toLocaleString("en-IN")}
                  </p>
                </div>
              </div>
            ) : (
              <EmptyState title="No history available" />
            )}
          </div>
        )}
      </Card>
    </div>
  )
}
