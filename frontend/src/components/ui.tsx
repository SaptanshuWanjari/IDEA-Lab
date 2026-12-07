import type { CSSProperties, ReactNode } from "react"
import { Inbox } from "lucide-react"

export function Card({
  children,
  style,
  pad = true,
  className = "",
}: {
  children: ReactNode
  style?: CSSProperties
  pad?: boolean
  className?: string
}) {
  return (
    <section
      className={`pv-card bg-white rounded-md border border-[#E5E5E0] min-w-0 ${
        pad ? "p-5 pv-card-pad" : ""
      } ${className}`}
      style={style}
    >
      {children}
    </section>
  )
}

export function SectionHead({
  eyebrow,
  icon,
  title,
  sub,
  badge,
  right,
  className = "",
}: {
  eyebrow?: ReactNode
  icon?: ReactNode
  title: ReactNode
  sub?: ReactNode
  badge?: ReactNode
  right?: ReactNode
  className?: string
}) {
  const cleanEyebrow =
    typeof eyebrow === "string" ? eyebrow.replace(/^§\s*/, "").trim() : eyebrow

  return (
    <div
      className={`pv-section-head flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4 ${className}`}
    >
      <div className="min-w-0">
        {cleanEyebrow && (
          <div className="pv-eyebrow text-[12px] font-medium text-[#6B6B65] mb-0.5">
            {cleanEyebrow}
          </div>
        )}
        <div className="flex items-center gap-2 flex-wrap">
          {icon && (
            <span
              className="text-[#52524E] inline-flex items-center justify-center shrink-0 [&>svg]:w-[18px] [&>svg]:h-[18px]"
              aria-hidden="true"
            >
              {icon}
            </span>
          )}
          <h2 className="pv-h2 text-[16px] font-semibold text-[#141413] tracking-tight leading-snug m-0">
            {title}
          </h2>
          {badge && (
            <span className="text-[12px] font-medium text-[#6B6B65] tabular-nums">
              {badge}
            </span>
          )}
        </div>
        {sub && (
          <div className="pv-sub text-[13px] text-[#52524E] mt-1 leading-snug">
            {sub}
          </div>
        )}
      </div>

      {right && (
        <div className="shrink-0 flex items-center gap-2 flex-wrap self-start sm:self-center">
          {right}
        </div>
      )}
    </div>
  )
}

export function Eyebrow({
  children,
  style,
}: {
  children: ReactNode
  style?: CSSProperties
}) {
  return (
    <div
      className="pv-eyebrow text-[12px] font-medium text-[#6B6B65]"
      style={style}
    >
      {children}
    </div>
  )
}

export type ChipTone =
  | "ok"
  | "bad"
  | "warn"
  | "navy"
  | "brass"
  | "neutral"
  | "info"
  | "teal"

interface ToneStyle {
  text: string
  dot: string
}

export function StatusChip({
  tone = "neutral",
  children,
  className = "",
}: {
  tone?: ChipTone
  children: ReactNode
  className?: string
}) {
  const toneClasses: Record<ChipTone, ToneStyle> = {
    ok: { text: "text-[#166534]", dot: "bg-[#166534]" },
    bad: { text: "text-[#B91C1C]", dot: "bg-[#B91C1C]" },
    warn: { text: "text-[#92400E]", dot: "bg-[#D97706]" },
    info: { text: "text-[#52524E]", dot: "bg-[#6B6B65]" },
    teal: { text: "text-[#0F766E]", dot: "bg-[#0D9488]" },
    brass: { text: "text-[#0F766E]", dot: "bg-[#0D9488]" },
    navy: { text: "text-[#141413]", dot: "bg-[#141413]" },
    neutral: { text: "text-[#52524E]", dot: "bg-[#8A8A82]" },
  }

  const { text, dot } = toneClasses[tone] ?? toneClasses.neutral

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[12.5px] font-medium whitespace-nowrap ${text} ${className}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-[1px] shrink-0 ${dot}`}
        aria-hidden="true"
      />
      <span>{children}</span>
    </span>
  )
}

export function statusToneFor(status: string): ChipTone {
  const s = (status || "").toLowerCase()
  if (
    s.includes("complet") ||
    s.includes("approv") ||
    s === "active" ||
    s.includes("reviewed")
  )
    return "ok"
  if (
    s.includes("overdue") ||
    s.includes("reject") ||
    s.includes("breach") ||
    s.includes("suspend")
  )
    return "bad"
  if (
    s.includes("review") ||
    s.includes("progress") ||
    s.includes("due") ||
    s === "pending"
  )
    return "warn"
  if (s.includes("draft") || s === "inactive") return "neutral"
  return "info"
}

export function KPICard({
  label,
  value,
  trend,
  target,
  onClick,
}: {
  icon?: ReactNode
  label: string
  value: string
  trend?: {
    text: string
    positive: boolean
  }
  progressPct?: number
  progressVariant?: "teal" | "critical"
  target?: string
  onClick?: () => void
}) {
  const content = (
    <>
      <div className="text-[13px] font-medium text-[#52524E]">{label}</div>
      <div className="text-[26px] font-semibold text-[#141413] mt-1.5 leading-tight tabular-nums tracking-tight">
        {value}
      </div>
      {(trend || target) && (
        <div className="mt-2 flex items-center justify-between gap-2 text-[12px]">
          {trend ? (
            <span
              className={
                trend.positive ? "text-[#166534] font-medium" : "text-[#6B6B65]"
              }
            >
              {trend.text}
            </span>
          ) : (
            <span />
          )}
          {target && <span className="text-[#6B6B65] tabular-nums">{target}</span>}
        </div>
      )}
    </>
  )

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="pv-card pv-kpi-card w-full text-left bg-white rounded-md border border-[#E5E5E0] p-4 hover:border-[#D0D0C8] transition-colors cursor-pointer"
      >
        {content}
      </button>
    )
  }

  return (
    <section className="pv-card pv-kpi-card bg-white rounded-md border border-[#E5E5E0] p-4">
      {content}
    </section>
  )
}

export function StatCard({
  eyebrow,
  value,
  caption,
  delta,
  onClick,
}: {
  eyebrow: string
  value: string
  caption: string
  delta?: {
    text: string
    good: boolean
  }
  icon?: ReactNode
  onClick?: () => void
}) {
  return (
    <KPICard
      label={eyebrow}
      value={value}
      trend={delta ? { text: delta.text, positive: delta.good } : undefined}
      target={caption}
      onClick={onClick}
    />
  )
}

export function EmptyState({
  title,
  hint,
  icon,
  action,
  className = "",
}: {
  title: string
  hint?: string
  icon?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div
      className={`py-8 px-4 text-center flex flex-col items-center justify-center rounded border border-dashed border-[#E5E5E0] bg-[#F7F7F5] ${className}`}
    >
      <div className="text-[#6B6B65] mb-2" aria-hidden="true">
        {icon || <Inbox className="w-5 h-5" strokeWidth={1.75} />}
      </div>
      <h3 className="text-[14px] font-semibold text-[#141413] m-0 mb-1">
        {title}
      </h3>
      {hint && (
        <p className="text-[13px] text-[#52524E] max-w-sm m-0 leading-normal">
          {hint}
        </p>
      )}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}
