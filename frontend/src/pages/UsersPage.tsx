import { useState } from "react"
import {
  Users,
  UserCheck,
  Search,
  UserPlus,
  X,
  Send,
} from "lucide-react"
import { useApp } from "../App"
import {
  Card,
  SectionHead,
  StatusChip,
  EmptyState,
} from "../components/ui"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/Select"

interface UserRecord {
  id: string
  name: string
  email: string
  role: string
  dept: string
  status: string
  lastActive: string
  mapsOwned: number
  avatar: string
}

const users: UserRecord[] = []

const roles = [
  "Compliance Officer",
  "IT Risk Manager",
  "Operations Lead",
  "Risk Analyst",
  "Legal Counsel",
  "Compliance Analyst",
  "Auditor",
  "Viewer",
]

const statusTone = (s: string): "ok" | "neutral" | "warn" | "bad" =>
  s === "Active"
    ? "ok"
    : s === "Pending"
      ? "warn"
      : s === "Suspended"
        ? "bad"
        : "neutral"

function InviteModal({
  onClose,
  onSent,
}: {
  onClose: () => void
  onSent: (email: string) => void
}) {
  const [sent, setSent] = useState(false)
  const [email, setEmail] = useState("")
  const [role, setRole] = useState(roles[0])
  const [dept, setDept] = useState("Compliance")

  return (
    <div
      className="fixed inset-0 bg-[#141413]/45 z-50 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="bg-white rounded-lg border border-[#E5E5E0] p-6 w-full max-w-md shadow-[var(--shadow-pop)]">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-[18px] font-semibold text-[#141413] m-0">
              Invite officer
            </h2>
            <p className="text-[12.5px] text-[#52524E] m-0 mt-1">
              Provision workspace access and assign departmental role.
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-[6px] border border-[#E5E5E0] bg-[#F7F7F5] hover:bg-[#EAEAE4] text-[#52524E] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {sent ? (
          <div className="text-center py-6">
            <div className="w-11 h-11 rounded-lg bg-[#F0FDFA] border border-[#99F6E4] text-[#0D9488] flex items-center justify-center mx-auto mb-3">
              <UserCheck className="w-5 h-5" />
            </div>
            <p className="text-[14.5px] font-semibold text-[#141413] m-0">
              Invitation sent
            </p>
            <p className="text-[12.5px] text-[#52524E] mt-1 mb-0">
              Workspace link dispatched to{" "}
              <strong className="text-[#141413] font-medium">
                {email || "officer"}
              </strong>
              .
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            <div>
              <label className="text-[12px] font-medium text-[#141413] block mb-1.5">
                Work email
              </label>
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="colleague@pvtbank.com"
                className="w-full h-9 px-3 text-[13px] bg-[#F7F7F5] border border-[#D0D0C8] rounded-[6px] text-[#141413] placeholder-[#6B6B65] focus:outline-none focus:bg-white focus:border-[#0D9488] transition-colors"
              />
            </div>
            <div>
              <label className="text-[12px] font-medium text-[#141413] block mb-1.5">
                Role
              </label>
              <Select value={role} onValueChange={setRole}>
                <SelectTrigger aria-label="Role" className="w-full h-9 text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {roles.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-[12px] font-medium text-[#141413] block mb-1.5">
                Department
              </label>
              <Select value={dept} onValueChange={setDept}>
                <SelectTrigger aria-label="Department" className="w-full h-9 text-[13px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["Compliance", "IT", "Risk", "Operations", "Legal", "HR"].map(
                    (d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => {
                  setSent(true)
                  onSent(email)
                  setTimeout(onClose, 2400)
                }}
                className="flex-1 h-9 rounded-[6px] bg-[#0D9488] hover:bg-[#0F766E] text-white text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send invitation</span>
              </button>
              <button
                onClick={onClose}
                className="px-4 h-9 rounded-[6px] border border-[#D0D0C8] bg-white hover:bg-[#F7F7F5] text-[#141413] text-[12.5px] font-medium transition-colors cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default function UsersPage() {
  const { toast } = useApp()
  const [showInvite, setShowInvite] = useState(false)
  const [search, setSearch] = useState("")
  const [userStatuses, setUserStatuses] = useState<Record<string, string>>({})

  const filtered = users.filter(
    (u) =>
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.dept.toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <>
      {showInvite && (
        <InviteModal
          onClose={() => setShowInvite(false)}
          onSent={(email) =>
            toast("success", "Invitation sent", `Invite sent to ${email}`)
          }
        />
      )}

      <div className="space-y-5">
        {/* Canvas Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#141413] m-0 leading-tight">
              Officers & access
            </h1>
            <p className="text-[13px] text-[#52524E] m-0 mt-1">
              Manage compliance officer accounts, departmental roles, and workspace permissions.
            </p>
          </div>

          <button
            onClick={() => setShowInvite(true)}
            className="h-9 px-3.5 rounded-[6px] bg-[#0D9488] hover:bg-[#0F766E] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto"
          >
            <UserPlus className="w-4 h-4" />
            <span>Invite officer</span>
          </button>
        </div>

        {/* 4-Cell Hairline Summary Ledger */}
        <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E5E5E0] rounded-lg divide-y lg:divide-y-0 divide-x divide-[#E5E5E0]">
          <div className="p-4">
            <span className="text-[12px] font-medium text-[#52524E]">Officers</span>
            <div className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#141413] tabular-nums">
              {users.length}
            </div>
            <span className="text-[11.5px] text-[#6B6B65]">Registered members</span>
          </div>
          <div className="p-4">
            <span className="text-[12px] font-medium text-[#52524E]">Active</span>
            <div className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#141413] tabular-nums">
              {users.filter((u) => u.status === "Active").length}
            </div>
            <span className="text-[11.5px] text-[#0F766E]">Currently enabled</span>
          </div>
          <div className="p-4">
            <span className="text-[12px] font-medium text-[#52524E]">Pending invites</span>
            <div className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#141413] tabular-nums">
              {users.filter((u) => u.status === "Pending").length}
            </div>
            <span className="text-[11.5px] text-[#B45309]">Awaiting acceptance</span>
          </div>
          <div className="p-4">
            <span className="text-[12px] font-medium text-[#52524E]">Departments</span>
            <div className="mt-1 text-[22px] font-semibold tracking-[-0.02em] text-[#141413] tabular-nums">
              {new Set(users.map((u) => u.dept)).size}
            </div>
            <span className="text-[11.5px] text-[#6B6B65]">Covered functions</span>
          </div>
        </div>

        {/* Main Directory Card */}
        <Card>
          <SectionHead
            icon={<Users className="w-[18px] h-[18px]" />}
            title="Officer directory"
            sub="Role assignments, departmental scope, and MAP ownership."
            right={
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#6B6B65] pointer-events-none" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search officers…"
                  className="w-full h-8.5 pl-8.5 pr-3 text-[12.5px] bg-[#F7F7F5] border border-[#D0D0C8] rounded-[6px] text-[#141413] placeholder-[#6B6B65] focus:outline-none focus:bg-white focus:border-[#0D9488] transition-colors"
                  aria-label="Search officers"
                />
              </div>
            }
          />

          <div className="overflow-x-auto">
            <table className="pv-table">
              <thead>
                <tr>
                  <th>Officer</th>
                  <th>Role</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Last active</th>
                  <th>MAPs</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((user) => {
                  const currentStatus = userStatuses[user.id] || user.status
                  return (
                    <tr key={user.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-[6px] bg-[#F2F2EE] border border-[#E5E5E0] text-[#141413] font-medium text-[11.5px] flex items-center justify-center shrink-0">
                            {user.avatar}
                          </div>
                          <div>
                            <p className="text-[13px] font-medium text-[#141413] m-0 leading-snug">
                              {user.name}
                            </p>
                            <p className="text-[12px] text-[#6B6B65] m-0 leading-snug">
                              {user.email}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="text-[12.5px] text-[#52524E]">
                        {user.role}
                      </td>
                      <td>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-[4px] text-[11.5px] font-medium bg-[#F7F7F5] text-[#52524E] border border-[#E5E5E0]">
                          {user.dept}
                        </span>
                      </td>
                      <td>
                        <StatusChip tone={statusTone(currentStatus)}>
                          {currentStatus}
                        </StatusChip>
                      </td>
                      <td className="text-[12px] text-[#6B6B65] tabular-nums">
                        {user.lastActive}
                      </td>
                      <td className="text-[13px] font-semibold text-[#141413] tabular-nums">
                        {user.mapsOwned}
                      </td>
                      <td className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2 justify-end">
                          <button
                            onClick={() =>
                              toast(
                                "info",
                                "Edit officer",
                                `Opening editor for ${user.name}`,
                              )
                            }
                            className="text-[12px] font-medium text-[#0F766E] hover:bg-[#F0FDFA] px-2 py-1 rounded-[4px] transition-colors cursor-pointer"
                          >
                            Edit
                          </button>
                          {currentStatus === "Active" && (
                            <button
                              onClick={() => {
                                setUserStatuses((p) => ({
                                  ...p,
                                  [user.id]: "Suspended",
                                }))
                                toast(
                                  "warning",
                                  "Officer suspended",
                                  `${user.name} has been suspended.`,
                                )
                              }}
                              className="text-[12px] font-medium text-[#52524E] hover:text-[#B91C1C] hover:bg-[#FEF2F2] px-2 py-1 rounded-[4px] transition-colors cursor-pointer"
                            >
                              Suspend
                            </button>
                          )}
                          {currentStatus === "Suspended" && (
                            <button
                              onClick={() => {
                                setUserStatuses((p) => ({
                                  ...p,
                                  [user.id]: "Active",
                                }))
                                toast(
                                  "success",
                                  "Officer reinstated",
                                  `${user.name} has been reactivated.`,
                                )
                              }}
                              className="text-[12px] font-medium text-[#0F766E] hover:bg-[#F0FDFA] px-2 py-1 rounded-[4px] transition-colors cursor-pointer"
                            >
                              Reinstate
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {filtered.length === 0 && (
            <EmptyState
              icon={<Search className="w-5 h-5" />}
              title={users.length === 0 ? "No officers registered" : "No officers match"}
              hint={
                users.length === 0
                  ? "Invite an officer to grant workspace access."
                  : "Clear the search input or adjust keywords to list all members."
              }
              action={
                users.length === 0 ? (
                  <button
                    onClick={() => setShowInvite(true)}
                    className="h-8.5 px-3.5 rounded-[6px] bg-[#0D9488] hover:bg-[#0F766E] text-white text-[12.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Invite officer</span>
                  </button>
                ) : undefined
              }
            />
          )}
        </Card>
      </div>
    </>
  )
}
