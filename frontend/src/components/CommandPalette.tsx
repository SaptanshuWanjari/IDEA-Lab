import { useState, useEffect, useRef } from "react"
import {
  LayoutGrid,
  FileText,
  Network,
  CheckSquare,
  Paperclip,
  BarChart3,
  Users,
  Settings,
  Upload,
  Plus,
  ShieldCheck,
  Search,
} from "lucide-react"

interface CommandItem {
  id: string
  label: string
  subtitle?: string
  icon: React.ReactNode
  action: () => void
  category: string
}

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
  onNavigate: (page: string) => void
}

export default function CommandPalette({
  open,
  onClose,
  onNavigate,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const commands: CommandItem[] = [
    {
      id: "dash",
      label: "Go to Overview",
      subtitle: "Compliance posture & work queue",
      category: "Navigate",
      icon: <LayoutGrid className="w-4 h-4" strokeWidth={1.75} />,
      action: () => {
        onNavigate("dashboard")
        onClose()
      },
    },
    {
      id: "regs",
      label: "Go to Regulations",
      subtitle: "RBI circular management",
      category: "Navigate",
      icon: <FileText className="w-4 h-4" strokeWidth={1.75} />,
      action: () => {
        onNavigate("regulations")
        onClose()
      },
    },
    {
      id: "twin",
      label: "Digital Compliance Twin",
      subtitle: "Simulation & dependency model",
      category: "Navigate",
      icon: <Network className="w-4 h-4" strokeWidth={1.75} />,
      action: () => {
        onNavigate("digital-twin")
        onClose()
      },
    },
    {
      id: "maps",
      label: "MAP Tasks",
      subtitle: "Monitor action plans",
      category: "Navigate",
      icon: <CheckSquare className="w-4 h-4" strokeWidth={1.75} />,
      action: () => {
        onNavigate("map-tasks")
        onClose()
      },
    },
    {
      id: "evid",
      label: "Evidence",
      subtitle: "Upload & review files",
      category: "Navigate",
      icon: <Paperclip className="w-4 h-4" strokeWidth={1.75} />,
      action: () => {
        onNavigate("evidence")
        onClose()
      },
    },
    {
      id: "reps",
      label: "Reports",
      subtitle: "Generate audit packages",
      category: "Navigate",
      icon: <BarChart3 className="w-4 h-4" strokeWidth={1.75} />,
      action: () => {
        onNavigate("reports")
        onClose()
      },
    },
    {
      id: "users",
      label: "Users",
      subtitle: "Officers & permissions",
      category: "Navigate",
      icon: <Users className="w-4 h-4" strokeWidth={1.75} />,
      action: () => {
        onNavigate("users")
        onClose()
      },
    },
    {
      id: "settings",
      label: "Settings",
      subtitle: "Profile & preferences",
      category: "Navigate",
      icon: <Settings className="w-4 h-4" strokeWidth={1.75} />,
      action: () => {
        onNavigate("settings")
        onClose()
      },
    },
    {
      id: "upload",
      label: "Upload Evidence",
      subtitle: "Add new evidence file",
      category: "Actions",
      icon: <Upload className="w-4 h-4" strokeWidth={1.75} />,
      action: () => {
        onNavigate("evidence")
        onClose()
      },
    },
    {
      id: "newmap",
      label: "Create MAP Task",
      subtitle: "New monitor action plan",
      category: "Actions",
      icon: <Plus className="w-4 h-4" strokeWidth={1.75} />,
      action: () => {
        onNavigate("map-tasks")
        onClose()
      },
    },
    {
      id: "report",
      label: "Generate Audit Report",
      subtitle: "RBI-ready package",
      category: "Actions",
      icon: <ShieldCheck className="w-4 h-4" strokeWidth={1.75} />,
      action: () => {
        onNavigate("reports")
        onClose()
      },
    },
  ]

  const filtered = query.trim()
    ? commands.filter(
        (c) =>
          c.label.toLowerCase().includes(query.toLowerCase()) ||
          (c.subtitle || "").toLowerCase().includes(query.toLowerCase()),
      )
    : commands

  const grouped = filtered.reduce<Record<string, CommandItem[]>>((acc, c) => {
    acc[c.category] = [...(acc[c.category] || []), c]
    return acc
  }, {})

  useEffect(() => {
    if (open) {
      setQuery("")
      setSelected(0)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [open])

  useEffect(() => {
    setSelected(0)
  }, [query])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!open) return
      if (e.key === "Escape") onClose()
      if (e.key === "ArrowDown") {
        e.preventDefault()
        setSelected((s) => Math.min(s + 1, filtered.length - 1))
      }
      if (e.key === "ArrowUp") {
        e.preventDefault()
        setSelected((s) => Math.max(s - 1, 0))
      }
      if (e.key === "Enter" && filtered[selected]) {
        filtered[selected].action()
      }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [open, filtered, selected, onClose])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault()
        if (!open) onNavigate("__palette__")
      }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [open, onNavigate])

  if (!open) return null

  let flatIndex = 0

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      className="fixed inset-0 z-[500] bg-[#141413]/40 flex items-start justify-center pt-[14vh]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="w-[560px] max-w-[92vw] bg-white rounded-lg shadow-[var(--shadow-pop)] overflow-hidden border border-[#E5E5E0]">
        <div className="flex items-center gap-3 px-4 h-12 border-b border-[#E5E5E0]">
          <Search className="w-4 h-4 text-[#6B6B65] shrink-0" strokeWidth={1.75} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search circulars, pages, or actions..."
            aria-label="Search commands"
            className="flex-1 border-none outline-none text-[14px] text-[#141413] bg-transparent placeholder:text-[#6B6B65]"
          />
          <kbd className="text-[11px] text-[#6B6B65] bg-[#F7F7F5] border border-[#E5E5E0] rounded px-1.5 py-0.5 font-mono">
            ESC
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto py-2">
          {Object.entries(grouped).map(([category, items]) => (
            <div key={category}>
              <div className="px-4 pt-2 pb-1 text-[12px] font-medium text-[#6B6B65]">
                {category}
              </div>
              {items.map((item) => {
                const idx = flatIndex++
                const isSelected = idx === selected
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.action}
                    onMouseEnter={() => setSelected(idx)}
                    className={`w-full flex items-center gap-3 px-4 py-2 text-left cursor-pointer transition-colors ${
                      isSelected ? "bg-[#F2F2EE]" : "bg-transparent"
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded flex items-center justify-center shrink-0 ${
                        isSelected
                          ? "bg-[#0D9488] text-white"
                          : "bg-[#F7F7F5] text-[#52524E]"
                      }`}
                    >
                      {item.icon}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium text-[#141413] m-0">
                        {item.label}
                      </p>
                      {item.subtitle && (
                        <p className="text-[12px] text-[#6B6B65] m-0 truncate">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                    {isSelected && (
                      <kbd className="text-[11px] text-[#6B6B65] bg-white border border-[#E5E5E0] rounded px-1.5 py-0.5 font-mono">
                        ↵
                      </kbd>
                    )}
                  </button>
                )
              })}
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="py-8 px-4 text-center text-[13px] text-[#6B6B65]">
              No matching pages or actions for &ldquo;{query}&rdquo;.
            </div>
          )}
        </div>

        <div className="flex items-center gap-4 px-4 py-2 border-t border-[#EFEFEA] bg-[#F7F7F5]">
          {[
            ["↑↓", "navigate"],
            ["↵", "select"],
            ["esc", "close"],
          ].map(([key, label]) => (
            <div key={label} className="flex items-center gap-1.5">
              <kbd className="text-[11px] text-[#6B6B65] bg-white border border-[#E5E5E0] rounded px-1.5 py-0.5 font-mono">
                {key}
              </kbd>
              <span className="text-[12px] text-[#6B6B65]">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
