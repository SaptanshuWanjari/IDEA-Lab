import { useState, useRef, useEffect } from "react"
import {
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  HelpCircle,
  X,
  Mail,
  Lock,
  Loader2,
  ShieldCheck,
} from "lucide-react"
import logo from "../logo.svg"
import { api } from "../lib/api"
import type { UserOut } from "../lib/types"

const EXECUTION_SAMPLE = [
  {
    task: "Update fraud monitoring policy",
    clause: "Clause 4.2",
    dept: "Compliance",
    status: "Approved",
    dotClass: "bg-[#2DD4BF]",
    textClass: "text-[#99F6E4]",
  },
  {
    task: "Deploy real-time alert threshold rule",
    clause: "Due in 4d",
    dept: "IT Systems",
    status: "In review",
    dotClass: "bg-[#FBBF24]",
    textClass: "text-[#FDE68A]",
  },
  {
    task: "Compile branch sign-off package",
    clause: "Depends on IT",
    dept: "Operations",
    status: "Scheduled",
    dotClass: "bg-[#A1A1AA]",
    textClass: "text-[#D4D4D8]",
  },
] as const

export default function LoginPage({
  onLogin,
}: {
  onLogin: (u: UserOut) => void
}) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [showHelpModal, setShowHelpModal] = useState(false)

  const emailRef = useRef<HTMLInputElement>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!showHelpModal) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowHelpModal(false)
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [showHelpModal])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) {
      setError("Enter your work email address.")
      emailRef.current?.focus()
      return
    }
    if (!password) {
      setError("Enter your password.")
      passwordRef.current?.focus()
      return
    }
    setError("")
    setLoading(true)
    try {
      const user = await api.post<UserOut>("/auth/login", {
        email: email.trim(),
        password,
      })
      onLogin(user)
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Sign in failed. Check your credentials and try again.",
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="min-h-screen w-full bg-white text-[#141413] grid grid-cols-1 lg:grid-cols-12"
      aria-label="PravahOS Login"
    >
      {/* LEFT: Committed warm charcoal institutional panel with logo teal accents */}
      <section
        aria-label="PravahOS Overview"
        className="lg:col-span-6 xl:col-span-7 bg-[#161615] text-white px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-12 flex flex-col justify-between gap-10"
      >
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-white p-0.5 flex items-center justify-center shrink-0">
              <img
                src={logo}
                alt="PravahOS"
                width={32}
                height={32}
                className="w-full h-full object-contain rounded-[2px]"
              />
            </div>
            <div>
              <div className="text-[16px] font-semibold text-white leading-tight tracking-tight">
                PravahOS
              </div>
              <div className="text-[12px] text-[#A1A1AA] leading-tight">
                RBI Compliance Desk
              </div>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-[12px] text-[#99F6E4]">
            <span className="w-1.5 h-1.5 rounded-[1px] bg-[#14B8A6]" aria-hidden="true" />
            <span>Audit logging active</span>
          </div>
        </header>

        <div className="my-auto max-w-[560px]">
          <h1 className="text-[32px] sm:text-[38px] xl:text-[42px] font-semibold text-white tracking-[-0.025em] leading-[1.12] m-0">
            Track every circular from issuance to audit proof.
          </h1>
          <p className="mt-4 text-[15px] sm:text-[16px] text-[#D4D4D8] leading-[1.6] m-0 max-w-[490px]">
            Turn RBI regulatory circulars into department action plans,
            maker-checker evidence reviews, and inspection-ready packages.
          </p>

          {/* Swiss tabular workflow ledger (no pill badges, no gradients) */}
          <div
            data-ui
            className="mt-8 bg-[#1E1E1C] border border-[#2E2E2B] rounded-md overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-[#2E2E2B] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-white truncate">
                  Sample workflow: Fraud Risk Master Direction
                </div>
                <div className="text-[12px] text-[#A1A1AA] mt-0.5 tabular-nums">
                  3 departments · 14 of 16 MAPs verified
                </div>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#99F6E4]">
                <span className="w-1.5 h-1.5 rounded-[1px] bg-[#14B8A6]" aria-hidden="true" />
                On schedule
              </span>
            </div>

            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-[#2E2E2B] text-left text-[12px] font-medium text-[#A1A1AA]">
                  <th className="py-2.5 pl-4 pr-3 font-medium">Action item</th>
                  <th className="py-2.5 px-3 font-medium">Department</th>
                  <th className="py-2.5 pl-3 pr-4 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#292926]">
                {EXECUTION_SAMPLE.map((item) => (
                  <tr key={item.task}>
                    <td className="py-3 pl-4 pr-3">
                      <div className="font-medium text-white leading-snug">
                        {item.task}
                      </div>
                      <div className="text-[12px] text-[#A1A1AA]">
                        {item.clause}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-[#D4D4D8] whitespace-nowrap">
                      {item.dept}
                    </td>
                    <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${item.textClass}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-[1px] shrink-0 ${item.dotClass}`}
                          aria-hidden="true"
                        />
                        {item.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="hidden lg:flex items-center justify-between text-[12px] text-[#A1A1AA] pt-4 border-t border-[#292926]">
          <span>Single-bank governance workspace</span>
          <span>Maker-checker enforced</span>
        </div>
      </section>

      {/* RIGHT: Crisp white sign-in workspace */}
      <main
        role="main"
        aria-label="Officer Sign In"
        className="lg:col-span-6 xl:col-span-5 bg-white px-6 py-8 sm:px-10 sm:py-10 lg:px-12 lg:py-12 flex flex-col justify-between"
      >
        <div className="flex items-center justify-between lg:justify-end gap-3 text-[13px]">
          <span className="text-[#6B6B65]">Officer access</span>
          <span className="h-3.5 w-px bg-[#E5E5E0]" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setShowHelpModal(true)}
            className="text-[#0D9488] hover:text-[#0F766E] font-medium bg-transparent border-0 p-0 cursor-pointer transition-colors"
          >
            Credential help
          </button>
        </div>

        <div className="my-auto py-10 w-full max-w-[380px] mx-auto">
          <div className="mb-7">
            <h2 className="text-[24px] font-semibold text-[#141413] tracking-[-0.02em] leading-tight m-0">
              Sign in
            </h2>
            <p className="text-[14px] text-[#52524E] mt-1.5 m-0">
              Use your bank-issued email and password to continue.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            aria-label="Sign in form"
            className="space-y-5"
          >
            <div>
              <label
                htmlFor="login-email"
                className="block text-[13px] font-medium text-[#141413] mb-1.5"
              >
                Work email
              </label>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-[#6B6B65] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <input
                  ref={emailRef}
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  spellCheck={false}
                  required
                  placeholder="name@bank.in"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (error) setError("")
                  }}
                  disabled={loading}
                  aria-describedby={error ? "login-error" : undefined}
                  className="w-full h-11 pl-10 pr-3.5 bg-[#F7F7F5] border border-[#D0D0C8] rounded text-[14px] text-[#141413] placeholder:text-[#6B6B65] hover:border-[#9F9F96] focus:bg-white focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/15 disabled:opacity-60 transition-colors"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="login-password"
                  className="block text-[13px] font-medium text-[#141413]"
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowHelpModal(true)}
                  className="text-[12.5px] font-medium text-[#0D9488] hover:text-[#0F766E] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock
                  className="w-4 h-4 text-[#6B6B65] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <input
                  ref={passwordRef}
                  id="login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (error) setError("")
                  }}
                  disabled={loading}
                  aria-describedby={error ? "login-error" : undefined}
                  className="w-full h-11 pl-10 pr-11 bg-[#F7F7F5] border border-[#D0D0C8] rounded text-[14px] text-[#141413] placeholder:text-[#6B6B65] hover:border-[#9F9F96] focus:bg-white focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/15 disabled:opacity-60 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="w-8 h-8 flex items-center justify-center rounded text-[#6B6B65] hover:text-[#141413] hover:bg-[#EAEAE4] absolute right-1.5 top-1/2 -translate-y-1/2 bg-transparent border-0 cursor-pointer transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                id="login-error"
                role="alert"
                aria-live="assertive"
                className="flex items-start gap-2 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[13px] leading-snug px-3.5 py-2.5 rounded"
              >
                <AlertCircle
                  className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              aria-busy={loading}
              className="w-full h-11 inline-flex items-center justify-center gap-2 bg-[#0D9488] hover:bg-[#0F766E] text-white border border-[#0D9488] rounded text-[14px] font-semibold cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? (
                <>
                  <Loader2
                    className="w-4 h-4 animate-spin"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign in to PravahOS</span>
                  <ArrowRight
                    className="w-4 h-4"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                </>
              )}
            </button>

            <div className="pt-2 flex items-center gap-2 text-[12.5px] text-[#52524E]">
              <ShieldCheck
                className="w-4 h-4 text-[#0D9488] shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>Role-based session with full audit logging enabled.</span>
            </div>
          </form>
        </div>

        <footer
          aria-label="Security notice"
          className="text-[12px] text-[#6B6B65] pt-4 border-t border-[#EFEFEA]"
        >
          Authorized banking compliance officers only. All sign-in attempts are
          recorded.
        </footer>
      </main>

      {/* Credential Assistance Dialog */}
      {showHelpModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="help-modal-title"
          onClick={() => setShowHelpModal(false)}
          className="fixed inset-0 z-[200] bg-[#141413]/45 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[420px] bg-white rounded-md border border-[#E5E5E0] shadow-[var(--shadow-pop)] overflow-hidden"
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[#E5E5E0]">
              <div className="flex items-start gap-2.5">
                <HelpCircle
                  className="w-4 h-4 text-[#0D9488] shrink-0 mt-0.5"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div>
                  <h3
                    id="help-modal-title"
                    className="text-[15px] font-semibold text-[#141413] m-0"
                  >
                    Credential assistance
                  </h3>
                  <p className="text-[12.5px] text-[#6B6B65] mt-0.5 m-0">
                    Bank security policy and account recovery
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                aria-label="Close dialog"
                className="w-7 h-7 rounded flex items-center justify-center text-[#6B6B65] hover:text-[#141413] hover:bg-[#F2F2EE] bg-transparent border-0 cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="p-5 space-y-3 text-[13px] text-[#52524E] leading-relaxed">
              <p className="m-0">
                Password resets and officer provisions are managed by your
                bank&apos;s internal IT administration.
              </p>
              <div className="bg-[#F7F7F5] border border-[#E5E5E0] rounded p-3.5">
                <div className="font-medium text-[#141413] mb-2">
                  Support procedure
                </div>
                <ul className="m-0 pl-4 space-y-1.5 text-[#52524E]">
                  <li>Raise a service ticket via your bank IT Service Desk.</li>
                  <li>
                    Reference application:{" "}
                    <span className="font-medium text-[#141413]">
                      PravahOS Compliance Portal
                    </span>
                    .
                  </li>
                  <li>Include your authorized corporate email address.</li>
                </ul>
              </div>
            </div>

            <div className="px-5 py-3 bg-[#F7F7F5] border-t border-[#E5E5E0] flex justify-end">
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                className="px-4 h-9 rounded bg-[#0D9488] hover:bg-[#0F766E] text-white text-[13px] font-medium border-0 cursor-pointer transition-colors"
              >
                Understood
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
