import { useEffect, useState } from "react"
import { Check, AlertCircle, AlertTriangle, Info, X } from "lucide-react"

export type ToastType = "success" | "error" | "info" | "warning"

export interface ToastMessage {
  id: string
  type: ToastType
  title: string
  message?: string
}

const icons: Record<ToastType, React.ReactNode> = {
  success: <Check className="w-4 h-4 text-[#0D9488]" />,
  error: <AlertCircle className="w-4 h-4 text-[#B91C1C]" />,
  warning: <AlertTriangle className="w-4 h-4 text-[#B45309]" />,
  info: <Info className="w-4 h-4 text-[#52524E]" />,
}

const borderAccent: Record<ToastType, string> = {
  success: "border-l-[#0D9488]",
  error: "border-l-[#B91C1C]",
  warning: "border-l-[#B45309]",
  info: "border-l-[#141413]",
}

interface ToastItemProps {
  toast: ToastMessage
  onRemove: (id: string) => void
}

function ToastItem({ toast, onRemove }: ToastItemProps) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const raf = requestAnimationFrame(() => setVisible(true))
    const t = setTimeout(() => {
      setVisible(false)
      setTimeout(() => onRemove(toast.id), 250)
    }, 4500)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(t)
    }
  }, [toast.id, onRemove])

  const shortMessage = toast.message
    ? toast.message.replace(/\s+/g, " ").trim().slice(0, 220) +
      (toast.message.length > 220 ? "…" : "")
    : undefined

  return (
    <div
      role="status"
      onClick={() => onRemove(toast.id)}
      className={`flex items-start gap-2.5 bg-white border border-[#E5E5E0] border-l-[3px] ${borderAccent[toast.type]} rounded-lg px-3.5 py-3 shadow-[var(--shadow-pop)] w-[340px] max-w-[calc(100vw-2rem)] cursor-pointer transition-[opacity,transform] duration-200 ${
        visible ? "opacity-100 translate-x-0" : "opacity-0 translate-x-6"
      }`}
    >
      <div className="shrink-0 mt-0.5">{icons[toast.type]}</div>
      <div className="flex-1 min-w-0">
        <p className="text-[13px] font-semibold text-[#141413] m-0 leading-snug">
          {toast.title}
        </p>
        {shortMessage && (
          <p className="text-[12px] text-[#52524E] m-0 mt-0.5 leading-snug line-clamp-4 break-words">
            {shortMessage}
          </p>
        )}
      </div>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={(e) => {
          e.stopPropagation()
          onRemove(toast.id)
        }}
        className="shrink-0 text-[#6B6B65] hover:text-[#141413] p-0.5 rounded-[4px] cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}

interface ToastContainerProps {
  toasts: ToastMessage[]
  onRemove: (id: string) => void
}

export function ToastContainer({ toasts, onRemove }: ToastContainerProps) {
  return (
    <div className="fixed bottom-6 right-6 z-[300] flex flex-col gap-2.5">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onRemove={onRemove} />
      ))}
    </div>
  )
}
