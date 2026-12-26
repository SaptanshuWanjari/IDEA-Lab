import {
  useState,
  useCallback,
  useEffect,
  createContext,
  useContext,
} from "react"
import Sidebar from "./components/Sidebar"
import Header from "./components/Header"
import CommandPalette from "./components/CommandPalette"
import DemoModal from "./components/DemoModal"
import {
  ToastContainer,
  type ToastMessage,
  type ToastType,
} from "./components/Toast"
import DashboardPage from "./pages/DashboardPage"
import RegulationsPage from "./pages/RegulationsPage"
import RegulationDetailPage from "./pages/RegulationDetailPage"
import MapTasksPage from "./pages/MapTasksPage"
import MapReviewPage from "./pages/MapReviewPage"
import ReportsPage from "./pages/ReportsPage"
import SettingsPage from "./pages/SettingsPage"
import LoginPage from "./pages/LoginPage"
import DigitalTwinPage from "./pages/DigitalTwinPage"
import EvidencePage from "./pages/EvidencePage"
import UsersPage from "./pages/UsersPage"
import { api } from "./lib/api"
import type { UserOut } from "./lib/types"

export type Page =
  | "dashboard"
  | "regulations"
  | "regulation-detail"
  | "digital-twin"
  | "map-tasks"
  | "map-review"
  | "evidence"
  | "reports"
  | "users"
  | "settings"
  | "login"

export interface NavCtx {
  navigate: (page: Page, id?: string) => void
  toast: (type: ToastType, title: string, message?: string) => void
  selectedId: string | null
  user: UserOut | null
  logout: () => Promise<void> | void
  refresh: () => void
}

export const AppCtx = createContext<NavCtx>({
  navigate: () => {},
  toast: () => {},
  selectedId: null,
  user: null,
  logout: () => {},
  refresh: () => {},
})

export const useApp = () => useContext(AppCtx)

const pageTitles: Record<Page, string> = {
  dashboard: "Overview",
  regulations: "Regulations",
  "regulation-detail": "Regulation Detail",
  "digital-twin": "Digital Twin",
  "map-tasks": "MAP Tasks",
  "map-review": "MAP Review",
  evidence: "Evidence",
  reports: "Reports",
  users: "Users",
  settings: "Settings",
  login: "Login",
}

const pageDescriptions: Partial<Record<Page, string>> = {
  regulations: "RBI circulars ledger, obligation extraction, and MAP generation.",
  "map-tasks": "Measurable Action Points assigned across bank departments.",
  evidence: "Submitted evidence files and maker-checker review status.",
  reports: "Snapshot audit packages ready for regulatory inspection.",
  users: "Compliance officers, reviewers, and role access.",
}

const pagesWithOwnH1 = new Set<Page>([
  "dashboard",
  "regulations",
  "map-tasks",
  "regulation-detail",
  "digital-twin",
  "evidence",
  "reports",
  "map-review",
  "users",
  "settings",
])

const sidebarPage: Record<Page, Page> = {
  dashboard: "dashboard",
  regulations: "regulations",
  "regulation-detail": "regulations",
  "digital-twin": "digital-twin",
  "map-tasks": "map-tasks",
  "map-review": "map-tasks",
  evidence: "evidence",
  reports: "reports",
  users: "users",
  settings: "settings",
  login: "login",
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<Page>("dashboard")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [user, setUser] = useState<UserOut | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [demoOpen, setDemoOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem("pravah_sidebar_collapsed") === "true"
    } catch {
      return false
    }
  })

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev
      try {
        localStorage.setItem("pravah_sidebar_collapsed", String(next))
      } catch {
        /* ignore */
      }
      return next
    })
  }, [])

  const toast = useCallback(
    (type: ToastType, title: string, message?: string) => {
      const id = Math.random().toString(36).slice(2)
      setToasts((prev) => [...prev, { id, type, title, message }])
    },
    [],
  )

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const navigate = useCallback((page: Page | string, id?: string) => {
    if (page === "__palette__") {
      setPaletteOpen(true)
      return
    }
    setCurrentPage(page as Page)
    setSelectedId(id ?? null)
  }, [])

  const handleRefresh = useCallback(() => {
    setRefreshKey((k) => k + 1)
    toast("info", "Data refreshed", "Reloaded latest changes from server.")
  }, [toast])

  useEffect(() => {
    let cancelled = false
    const checkSession = async () => {
      if (import.meta.env.DEV && !sessionStorage.getItem("dev-started")) {
        sessionStorage.setItem("dev-started", "true")
        try {
          await api.post("/auth/logout")
        } catch {
          /* ignore */
        }
      }
      try {
        const u = await api.get<UserOut>("/auth/me")
        if (!cancelled) setUser(u)
      } catch (err) {
        console.debug("[Auth] Session check failed:", err)
        if (!cancelled) setUser(null)
      } finally {
        if (!cancelled) setAuthLoading(false)
      }
    }
    checkSession()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const handler = () => {
      console.debug("[Auth] navigate-to-login event received")
      setUser(null)
      setCurrentPage("login")
    }
    window.addEventListener("navigate-to-login", handler)
    return () => window.removeEventListener("navigate-to-login", handler)
  }, [])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault()
        setPaletteOpen((p) => !p)
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault()
        toggleSidebar()
      }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [toggleSidebar])

  if (authLoading) {
    return (
      <div className="pv-app min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="text-[20px] font-semibold text-[#141413] tracking-tight">
            PravahOS
          </div>
          <div className="text-[13px] text-[#6B6B65] mt-1">
            Verifying session...
          </div>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <LoginPage
        onLogin={(u) => {
          setUser(u)
          setCurrentPage("dashboard")
          toast("success", "Signed in", `Signed in as ${u.email}`)
        }}
      />
    )
  }

  const handleLogout = async () => {
    try {
      await api.post("/auth/logout")
    } catch {
      /* ignore */
    }
    setUser(null)
    setCurrentPage("login")
  }

  const ctx: NavCtx = {
    navigate: navigate as NavCtx["navigate"],
    toast,
    selectedId,
    user,
    logout: handleLogout,
    refresh: handleRefresh,
  }

  const renderPage = () => {
    switch (currentPage) {
      case "regulations":
        return <RegulationsPage />
      case "regulation-detail":
        return <RegulationDetailPage />
      case "digital-twin":
        return <DigitalTwinPage />
      case "map-tasks":
        return <MapTasksPage />
      case "map-review":
        return <MapReviewPage />
      case "evidence":
        return <EvidencePage />
      case "reports":
        return <ReportsPage />
      case "users":
        return <UsersPage />
      case "settings":
        return <SettingsPage />
      default:
        return <DashboardPage />
    }
  }

  const needsShellH1 = !pagesWithOwnH1.has(currentPage)

  return (
    <AppCtx.Provider value={ctx}>
      <div className="pv-app flex min-h-screen w-full">
        <Sidebar
          currentPage={sidebarPage[currentPage]}
          onNavigate={(p) => navigate(p)}
          onLogout={handleLogout}
          onPalette={() => setPaletteOpen(true)}
          collapsed={sidebarCollapsed}
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
        />

        <div
          className={`pv-main flex-1 flex flex-col min-h-screen min-w-0 ${
            sidebarCollapsed ? "sidebar-collapsed" : ""
          }`}
        >
          <Header
            title={pageTitles[currentPage]}
            onPaletteOpen={() => setPaletteOpen(true)}
            sidebarCollapsed={sidebarCollapsed}
            onToggleSidebar={toggleSidebar}
            onOpenMobileNav={() => setMobileNavOpen(true)}
            onLogout={handleLogout}
            onRefresh={handleRefresh}
            demoOpen={demoOpen}
            onDemoOpen={() => setDemoOpen(true)}
            onDemoClose={() => setDemoOpen(false)}
          />

          <div className="pv-sheet flex-1 flex flex-col min-w-0">
            <main className="flex-1 flex flex-col px-5 py-6 md:px-6 min-w-0">
              {needsShellH1 && (
                <div className="mb-5">
                  <h1 className="pv-h1">{pageTitles[currentPage]}</h1>
                  {pageDescriptions[currentPage] && (
                    <p className="pv-sub">{pageDescriptions[currentPage]}</p>
                  )}
                </div>
              )}
              <div
                key={`${currentPage}-${refreshKey}`}
                className="flex-1 flex flex-col min-w-0"
              >
                {renderPage()}
              </div>
              <footer className="mt-8 pt-4 border-t border-[#E5E5E0] flex items-center justify-between text-[12px] text-[#6B6B65]">
                <span>PravahOS audit trail enabled. All officer actions are logged.</span>
              </footer>
            </main>
          </div>
        </div>

        <CommandPalette
          open={paletteOpen}
          onClose={() => setPaletteOpen(false)}
          onNavigate={navigate}
        />

        <DemoModal
          open={demoOpen}
          onClose={() => setDemoOpen(false)}
          onComplete={() => {
            setDemoOpen(false)
            handleRefresh()
            navigate("map-tasks")
          }}
        />

        <ToastContainer toasts={toasts} onRemove={removeToast} />
      </div>
    </AppCtx.Provider>
  )
}
