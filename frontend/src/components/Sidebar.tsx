import type { Page } from '../App'
import logo from '../logo.svg'
import {
  LayoutGrid,
  FileText,
  CheckSquare,
  Paperclip,
  BarChart3,
  Users,
  Settings,
  Network,
  LogOut,
  X,
} from 'lucide-react'

interface NavItem {
  id: Page
  label: string
  title?: string
  group: 'main' | 'admin'
  icon: React.ReactNode
}

const ICON = {
  dashboard: <LayoutGrid className="w-4 h-4" strokeWidth={1.75} />,
  regulations: <FileText className="w-4 h-4" strokeWidth={1.75} />,
  maps: <CheckSquare className="w-4 h-4" strokeWidth={1.75} />,
  twin: <Network className="w-4 h-4" strokeWidth={1.75} />,
  evidence: <Paperclip className="w-4 h-4" strokeWidth={1.75} />,
  reports: <BarChart3 className="w-4 h-4" strokeWidth={1.75} />,
  users: <Users className="w-4 h-4" strokeWidth={1.75} />,
  settings: <Settings className="w-4 h-4" strokeWidth={1.75} />,
}

const nav: NavItem[] = [
  { id: 'dashboard', label: 'Overview', title: 'Dashboard', group: 'main', icon: ICON.dashboard },
  { id: 'regulations', label: 'Regulations', title: 'Regulations', group: 'main', icon: ICON.regulations },
  { id: 'map-tasks', label: 'MAP Tasks', title: 'MAP Tasks', group: 'main', icon: ICON.maps },
  { id: 'digital-twin', label: 'Digital Twin', title: 'Digital Twin & Dependencies', group: 'main', icon: ICON.twin },
  { id: 'evidence', label: 'Evidence', title: 'Evidence', group: 'main', icon: ICON.evidence },
  { id: 'reports', label: 'Reports', title: 'Reports', group: 'main', icon: ICON.reports },
  { id: 'users', label: 'Users', title: 'Users', group: 'admin', icon: ICON.users },
  { id: 'settings', label: 'Settings', title: 'Settings', group: 'admin', icon: ICON.settings },
]

function NavList({
  items,
  currentPage,
  collapsed,
  onSelect,
}: {
  items: NavItem[]
  currentPage: Page
  collapsed: boolean
  onSelect: (p: Page) => void
}) {
  return (
    <div className="space-y-0.5">
      {items.map((item) => {
        const active = currentPage === item.id
        return (
          <button
            key={item.id}
            type="button"
            className={`pv-nav-item ${collapsed ? 'is-collapsed' : ''}`}
            onClick={() => onSelect(item.id)}
            aria-current={active ? 'page' : undefined}
            title={item.title || item.label}
          >
            <span className="pv-nav-icon" aria-hidden="true">
              {item.icon}
            </span>
            <span className="pv-sidebar-label">{item.label}</span>
          </button>
        )
      })}
    </div>
  )
}

export default function Sidebar({
  currentPage,
  onNavigate,
  onLogout,
  collapsed = false,
  mobileOpen = false,
  onCloseMobile,
}: {
  currentPage: Page
  onNavigate: (p: Page) => void
  onLogout: () => void
  onPalette?: () => void
  collapsed?: boolean
  mobileOpen?: boolean
  onCloseMobile?: () => void
}) {
  const mainItems = nav.filter((n) => n.group === 'main')
  const adminItems = nav.filter((n) => n.group === 'admin')

  const handleNav = (p: Page) => {
    onNavigate(p)
    onCloseMobile?.()
  }

  return (
    <>
      <aside
        className={`pv-rail ${collapsed ? 'is-collapsed' : ''}`}
        aria-label="Primary navigation"
      >
        <div
          className={`flex items-center gap-2.5 h-[52px] shrink-0 overflow-hidden ${
            collapsed ? 'justify-center px-2' : 'px-4'
          }`}
        >
          <img
            src={logo}
            alt="PravahOS"
            width={26}
            height={26}
            className="w-[26px] h-[26px] rounded object-contain shrink-0"
          />
          <div className="pv-sidebar-label min-w-0">
            <span className="block text-[15px] font-semibold text-[#141413] tracking-tight leading-tight">
              PravahOS
            </span>
            <span className="block text-[11px] text-[#6B6B65] leading-tight">
              RBI Compliance
            </span>
          </div>
        </div>

        <nav
          className={`flex-1 overflow-y-auto overflow-x-hidden py-3 ${
            collapsed ? 'px-2' : 'px-3'
          }`}
        >
          {!collapsed && (
            <div className="px-2.5 mb-1.5 text-[12px] font-medium text-[#6B6B65]">
              Workspace
            </div>
          )}
          <NavList
            items={mainItems}
            currentPage={currentPage}
            collapsed={collapsed}
            onSelect={handleNav}
          />

          <div
            className={
              collapsed
                ? 'my-3 border-t border-[#E5E5E0]'
                : 'mt-5 mb-1.5 px-2.5 text-[12px] font-medium text-[#6B6B65]'
            }
          >
            {!collapsed && 'Administration'}
          </div>
          <NavList
            items={adminItems}
            currentPage={currentPage}
            collapsed={collapsed}
            onSelect={handleNav}
          />
        </nav>

        <div className={`border-t border-[#E5E5E0] ${collapsed ? 'p-2' : 'p-3'}`}>
          <button
            type="button"
            onClick={onLogout}
            className={`pv-nav-item text-[#52524E] hover:text-[#B91C1C] hover:bg-[#FEF2F2] ${
              collapsed ? 'is-collapsed' : ''
            }`}
            title="Sign out (terminate session)"
          >
            <span className="pv-nav-icon" aria-hidden="true">
              <LogOut className="w-4 h-4" strokeWidth={1.75} />
            </span>
            <span className="pv-sidebar-label">Sign out</span>
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-[#141413]/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[260px] max-w-[82vw] h-full bg-[#F7F7F5] border-r border-[#E5E5E0] flex flex-col">
            <div className="flex items-center justify-between h-[52px] px-4 border-b border-[#E5E5E0]">
              <div className="flex items-center gap-2.5">
                <img
                  src={logo}
                  alt="PravahOS"
                  width={26}
                  height={26}
                  className="w-[26px] h-[26px] rounded object-contain"
                />
                <span className="text-[15px] font-semibold text-[#141413]">
                  PravahOS
                </span>
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="w-8 h-8 rounded flex items-center justify-center text-[#52524E] hover:bg-[#EAEAE4] hover:text-[#141413]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-3">
              <div className="px-2.5 mb-1.5 text-[12px] font-medium text-[#6B6B65]">
                Workspace
              </div>
              <NavList
                items={mainItems}
                currentPage={currentPage}
                collapsed={false}
                onSelect={handleNav}
              />
              <div className="mt-5 mb-1.5 px-2.5 text-[12px] font-medium text-[#6B6B65]">
                Administration
              </div>
              <NavList
                items={adminItems}
                currentPage={currentPage}
                collapsed={false}
                onSelect={handleNav}
              />
            </nav>
            <div className="p-3 border-t border-[#E5E5E0]">
              <button
                type="button"
                onClick={() => {
                  onCloseMobile?.()
                  onLogout()
                }}
                className="pv-nav-item text-[#52524E] hover:text-[#B91C1C] hover:bg-[#FEF2F2]"
              >
                <span className="pv-nav-icon" aria-hidden="true">
                  <LogOut className="w-4 h-4" strokeWidth={1.75} />
                </span>
                <span>Sign out</span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  )
}
