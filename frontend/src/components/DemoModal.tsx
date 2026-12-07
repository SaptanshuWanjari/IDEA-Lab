import { useEffect, useRef, useState } from "react"
import { AlertCircle, CheckCircle, Loader2, X } from "lucide-react"
import { api } from "../lib/api"
import type { FastDemoSeedResult } from "../lib/types"

type State = "idle" | "loading" | "ready" | "error"

export default function DemoModal({ open, onClose, onComplete }: {
  open: boolean
  onClose: () => void
  onComplete: (regulationId: string) => void
}) {
  const [state, setState] = useState<State>("idle")
  const [result, setResult] = useState<FastDemoSeedResult | null>(null)
  const [error, setError] = useState("")

  const resetDemo = () => {
    setState("idle")
    setResult(null)
    setError("")
  }

  const prepare = async () => {
    setState("loading")
    setError("")

    try {
      const res = await api.post<FastDemoSeedResult>("/admin/demo/seed-fast")
      setResult(res)
      setState("ready")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error")
      setState("error")
    }
  }

  useEffect(() => {
    if (open && state === "idle") void prepare()
    if (!open) resetDemo()
  }, [open])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="w-full max-w-lg overflow-hidden rounded-xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b p-4">
          <h2 className="text-lg font-semibold">Preparing demo workspace</h2>
          <button
            onClick={onClose}
            disabled={state === "loading"}
            aria-label="Close demo"
            className="rounded p-1 hover:bg-slate-100 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <div className="space-y-3">
            {state === "loading" && (
              <div className="flex items-center gap-3">
                <Loader2 className="w-8 h-8 animate-spin" />
                <span className="text-slate-700">Seeding demo workspace...</span>
              </div>
            )}
          </div>

          {state === "ready" && result && (
            <div className="space-y-4 pt-2 border-t">
              <div className="flex gap-3">
                <CheckCircle className="h-6 w-6 shrink-0 text-emerald-500" />
                <div>
                  <p className="font-medium">Demo workspace is ready</p>
                  <p className="text-sm text-slate-500">
                    {result.already_seeded ? "Reused the existing" : "Seeded the"} prebuilt bank demo data.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-sm">
                <div className="rounded bg-slate-50 p-3">
                  <strong>{result.regulation_count}</strong><br />regulations
                </div>
                <div className="rounded bg-slate-50 p-3">
                  <strong>{result.map_count}</strong><br />MAPs
                </div>
                <div className="rounded bg-slate-50 p-3">
                  <strong>{result.evidence_count}</strong><br />evidence files
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={onClose} className="pv-btn-ghost">Close</button>
                <button
                  onClick={() => onComplete(result.first_regulation_id)}
                  className="pv-btn-primary"
                >
                  Open MAP Tasks
                </button>
              </div>
            </div>
          )}

          {state === "error" && (
            <div className="space-y-4 pt-2 border-t">
              <div className="flex gap-3">
                <AlertCircle className="h-6 w-6 shrink-0 text-red-500" />
                <div>
                  <p className="font-medium">Unable to prepare the demo workspace</p>
                  <p className="text-sm text-red-600">{error}</p>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={onClose} className="pv-btn-ghost">Close</button>
                <button onClick={() => void prepare()} className="pv-btn-primary">Try again</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}