import { useState, useRef, useEffect } from 'react'
import {
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Bell,
  ChevronDown,
  User,
  Shield,
  Settings,
  LogOut,
  ChevronRight,
  Trash2,
  Database,
  RotateCw,
  Menu,
} from 'lucide-react'
import { useApp } from '../App'
import CleanDbModal from './CleanDbModal'

export default function Header({
  title,
  onPaletteOpen,
  sidebarCollapsed,
  onToggleSidebar,
  onOpenMobileNav,
  onLogout,
  onRefresh,
  onDemoOpen,
}: {
  title: string
  onPaletteOpen?: () => void
  sidebarCollapsed?: boolean
  onToggleSidebar?: () => void
  onOpenMobileNav?: () => void
  onLogout?: () => void
  onRefresh?: () => void
  demoOpen?: boolean
  onDemoOpen?: () => void
  onDemoClose?: () => void
}) {
  const { user, navigate, logout: ctxLogout, refresh: ctxRefresh } = useApp()
  const handleLogout = onLogout ?? ctxLogout
  const triggerRefresh = onRefresh ?? ctxRefresh
  const [refreshing, setRefreshing] = useState(false)

  const handleRefreshClick = () => {
    setRefreshing(true)
    triggerRefresh?.()
    setTimeout(() => setRefreshing(false), 600)
  }

  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [showCleanDbModal, setShowCleanDbModal] = useState(false)
  const notifRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false)
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setNotifOpen(false)
        setProfileOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const userEmail = user?.email || 'admin@pravah.in'
  const userRole = user?.role
    ? user.role.charAt(0).toUpperCase() + user.role.slice(1).replace(/_/g, ' ')
    : 'Administrator'

  const displayName = (() => {
    if (!user?.email) return 'PravahOS Admin'
    const prefix = user.email.split('@')[0]
    if (prefix.toLowerCase() === 'admin') return 'PravahOS Admin'
    return prefix.charAt(0).toUpperCase() + prefix.slice(1)
  })()

  const userInitials = (() => {
    if (!user?.email) return 'PA'
    const prefix = user.email.split('@')[0]
    if (prefix.toLowerCase() === 'admin') return 'PA'
    return prefix.slice(0, 2).toUpperCase()
  })()

  return (
    <header className="h-[52px] flex items-center justify-between gap-3 px-4 md:px-5 bg-[#F7F7F5] shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        {onOpenMobileNav && (
          <button
            type="button"
            onClick={onOpenMobileNav}
            aria-label="Open navigation menu"
            className="md:hidden w-8 h-8 rounded flex items-center justify-center bg-white border border-[#E5E5E0] text-[#52524E] hover:text-[#141413] cursor-pointer"
          >
            <Menu className="w-4 h-4" strokeWidth={1.75} />
          </button>
        )}

        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar (⌘B)' : 'Collapse sidebar (⌘B)'}
            className="hidden md:inline-flex w-8 h-8 rounded items-center justify-center bg-transparent border border-transparent hover:border-[#E5E5E0] hover:bg-white text-[#52524E] hover:text-[#141413] transition-colors shrink-0 cursor-pointer"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" strokeWidth={1.75} />
            ) : (
              <PanelLeftClose className="w-4 h-4" strokeWidth={1.75} />
            )}
          </button>
        )}

        <div className="hidden sm:flex items-center gap-1.5 text-[13px] min-w-0">
          <span className="text-[#6B6B65]">Compliance desk</span>
          <span className="text-[#D0D0C8]" aria-hidden="true">/</span>
          <span className="font-medium text-[#141413] truncate">{title}</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onPaletteOpen}
          className="hidden sm:flex items-center gap-2 w-60 lg:w-72 h-8 px-2.5 bg-white border border-[#E5E5E0] hover:border-[#D0D0C8] rounded text-[#6B6B65] text-left transition-colors cursor-pointer"
        >
          <Search className="w-3.5 h-3.5 text-[#6B6B65] shrink-0" strokeWidth={1.75} />
          <span className="text-[12.5px] flex-1 truncate">Search circulars, MAPs</span>
          <kbd className="text-[11px] bg-[#F7F7F5] border border-[#E5E5E0] rounded px-1.5 py-0.5 text-[#6B6B65] font-mono leading-none">
            ⌘K
          </kbd>
        </button>

        <button
          type="button"
          onClick={handleRefreshClick}
          disabled={refreshing}
          className="h-8 px-2.5 rounded border border-[#E5E5E0] bg-white hover:bg-[#F2F2EE] text-[#52524E] hover:text-[#141413] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-60"
          title="Reload latest data changes from server"
          aria-label="Reload latest data"
        >
          <RotateCw
            className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#0D9488]' : 'text-[#6B6B65]'}`}
            strokeWidth={1.75}
          />
          <span className="hidden lg:inline">Refresh</span>
        </button>

        <button
          type="button"
          onClick={() => onDemoOpen?.()}
          className="h-8 px-2.5 rounded border border-[#E5E5E0] bg-white hover:bg-[#F2F2EE] text-[#52524E] hover:text-[#141413] text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          title="Prepare the prebuilt demo workspace"
        >
          <Database className="w-3.5 h-3.5 text-[#6B6B65]" strokeWidth={1.75} />
          <span className="hidden sm:inline">Demo data</span>
        </button>

        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v)
              setProfileOpen(false)
            }}
            aria-label="Notifications"
            aria-expanded={notifOpen}
            className={`w-8 h-8 rounded border flex items-center justify-center transition-colors cursor-pointer ${
              notifOpen
                ? 'bg-white border-[#D0D0C8] text-[#141413]'
                : 'bg-transparent border-transparent hover:bg-white hover:border-[#E5E5E0] text-[#52524E] hover:text-[#141413]'
            }`}
          >
            <Bell className="w-4 h-4" strokeWidth={1.75} />
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-72 bg-white rounded-md border border-[#E5E5E0] p-3.5 shadow-[var(--shadow-pop)] z-50">
              <div className="flex items-center justify-between pb-2 border-b border-[#EFEFEA]">
                <span className="text-[13px] font-semibold text-[#141413]">
                  Notifications
                </span>
                <span className="text-[12px] text-[#6B6B65] tabular-nums">
                  0 unread
                </span>
              </div>
              <div className="py-5 text-center text-[12.5px] text-[#6B6B65]">
                No new compliance alerts.
              </div>
            </div>
          )}
        </div>

        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v)
              setNotifOpen(false)
            }}
            aria-label="Officer Profile & Settings"
            aria-expanded={profileOpen}
            aria-haspopup="menu"
            className={`h-8 flex items-center gap-2 pl-1.5 pr-2 rounded border transition-colors cursor-pointer text-left select-none ${
              profileOpen
                ? 'bg-white border-[#D0D0C8]'
                : 'bg-transparent border-transparent hover:bg-white hover:border-[#E5E5E0]'
            }`}
          >
            <div className="w-6 h-6 rounded bg-[#0D9488] text-white font-medium text-[11px] flex items-center justify-center shrink-0">
              {userInitials}
            </div>
            <span className="hidden md:block text-[12.5px] font-medium text-[#141413] leading-none">
              {displayName}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-150 ${
                profileOpen ? 'rotate-180 text-[#141413]' : 'text-[#6B6B65]'
              }`}
            />
          </button>

          {profileOpen && (
            <div
              role="menu"
              className="absolute right-0 top-full mt-1.5 w-72 bg-white rounded-md border border-[#E5E5E0] shadow-[var(--shadow-pop)] p-1.5 z-50 text-left"
            >
              <div className="p-2.5 bg-[#F7F7F5] rounded border border-[#E5E5E0] mb-1">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded bg-[#0D9488] text-white font-semibold text-[12px] flex items-center justify-center shrink-0">
                    {userInitials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-semibold text-[#141413] truncate">
                      {displayName}
                    </div>
                    <div className="text-[12px] text-[#6B6B65] truncate">
                      {userEmail}
                    </div>
                  </div>
                </div>
                <div className="mt-2 pt-2 border-t border-[#E5E5E0] flex items-center justify-between text-[12px]">
                  <span className="text-[#52524E] font-medium">{userRole}</span>
                  <span className="text-[#166534] font-medium">Active session</span>
                </div>
              </div>

              <div className="space-y-0.5">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileOpen(false)
                    navigate('settings', 'Profile')
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-left hover:bg-[#F7F7F5] transition-colors cursor-pointer"
                >
                  <User className="w-4 h-4 text-[#6B6B65] shrink-0" strokeWidth={1.75} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium text-[#141413] leading-tight">
                      Account profile
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-[#9F9F96]" />
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileOpen(false)
                    navigate('settings', 'Security')
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-left hover:bg-[#F7F7F5] transition-colors cursor-pointer"
                >
                  <Shield className="w-4 h-4 text-[#6B6B65] shrink-0" strokeWidth={1.75} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium text-[#141413] leading-tight">
                      Security & MFA
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-[#9F9F96]" />
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileOpen(false)
                    navigate('settings', 'Notifications')
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-left hover:bg-[#F7F7F5] transition-colors cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-[#6B6B65] shrink-0" strokeWidth={1.75} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium text-[#141413] leading-tight">
                      System preferences
                    </div>
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-[#9F9F96]" />
                </button>

                {onPaletteOpen && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false)
                      onPaletteOpen()
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-left hover:bg-[#F7F7F5] transition-colors cursor-pointer"
                  >
                    <Search className="w-4 h-4 text-[#6B6B65] shrink-0" strokeWidth={1.75} />
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] font-medium text-[#141413] leading-tight">
                        Command search
                      </div>
                    </div>
                    <kbd className="text-[11px] bg-[#F7F7F5] border border-[#E5E5E0] rounded px-1.5 py-0.5 text-[#6B6B65] font-mono">
                      ⌘K
                    </kbd>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setProfileOpen(false)
                    setShowCleanDbModal(true)
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-left text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-medium leading-tight">
                      Reset generated data
                    </div>
                  </div>
                </button>
              </div>

              <div className="my-1 border-t border-[#E5E5E0]" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileOpen(false)
                  handleLogout?.()
                }}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded text-left text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <div className="text-[13px] font-medium leading-tight">
                  Sign out
                </div>
              </button>
            </div>
          )}
        </div>
      </div>

      <CleanDbModal
        open={showCleanDbModal}
        onClose={() => setShowCleanDbModal(false)}
      />
    </header>
  )
}
