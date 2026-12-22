"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ArrowLeft, MailCheck } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { LanguageToggle } from "@/components/language-toggle"
import { outlineButtonClass, primaryButtonClass } from "@/components/lytli-ui"
import { Field, inputClass } from "@/components/sheet-modal"
import { authClient } from "@/lib/auth-client"
import type { TKey } from "@/lib/i18n"
import { INVITE_COOKIE, inviteAcceptPath } from "@/lib/invite"

const DEFAULT_CALLBACK_URL = "/home"

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  )
}

function rememberInvite(code: string | null) {
  if (!code) return
  document.cookie = `${INVITE_COOKIE}=${encodeURIComponent(code)}; path=/; max-age=${60 * 60 * 24 * 7}; samesite=lax${location.protocol === "https:" ? "; secure" : ""}`
}

type View = "welcome" | "sign-up" | "sign-in" | "magic"

export function LoginForm({ invite = null, authError = null }: { invite?: string | null; authError?: string | null }) {
  const { t } = useLanguage()
  const CALLBACK_URL = invite ? inviteAcceptPath(invite) : DEFAULT_CALLBACK_URL
  const [view, setView] = useState<View>("welcome")
  const isSignUp = view === "sign-up"
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [error, setError] = useState<TKey | null>(
    authError ? (authError === "access_denied" ? "googleCancelled" : "googleReturnError") : null,
  )

  // Coming back from Google with the browser's Back button restores the page as it was
  // left, with the Google button still disabled.
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => {
      if (e.persisted) setGoogleLoading(false)
    }
    window.addEventListener("pageshow", reset)
    return () => window.removeEventListener("pageshow", reset)
  }, [])

  const legal = t("loginLegal")
  const [beforeTerms, rest] = legal.split("{terms}")
  const [betweenLinks, afterPrivacy] = rest.split("{privacy}")

  async function handleGoogle() {
    setError(null)
    setGoogleLoading(true)
    rememberInvite(invite)
    const { error } = await authClient.signIn.social({
      provider: "google",
      callbackURL: CALLBACK_URL,
      errorCallbackURL: invite ? `/login?invite=${encodeURIComponent(invite)}` : "/login",
    })
    if (error) {
      console.log("[v0] Google sign-in failed:", error.message)
      setGoogleLoading(false)
      setError("googleAuthError")
    }
  }

  async function handlePassword(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    rememberInvite(invite)
    const trimmedEmail = email.trim()
    const { error } = isSignUp
      ? await authClient.signUp.email({
          email: trimmedEmail,
          password,
          name: trimmedEmail.split("@")[0],
          callbackURL: CALLBACK_URL,
        })
      : await authClient.signIn.email({
          email: trimmedEmail,
          password,
          callbackURL: CALLBACK_URL,
        })
    if (error) {
      setLoading(false)
      setError("passwordAuthError")
      return
    }
    window.location.href = CALLBACK_URL
  }

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    rememberInvite(invite)
    const { error } = await authClient.signIn.magicLink({
      email: email.trim(),
      callbackURL: CALLBACK_URL,
    })
    setLoading(false)
    if (error) {
      setError("magicError")
      return
    }
    setSent(true)
  }

  function show(next: View) {
    setError(null)
    setSent(false)
    setView(next)
  }

  const errorMessage = error && (
    <p role="alert" className="mb-3 text-[14px] leading-snug text-destructive">
      {t(error)}
    </p>
  )

  const legalNote = (
    <p className="mt-4 text-center text-[13px] leading-snug text-muted-foreground">
      {beforeTerms}
      <Link href="/terms" className="text-primary underline">
        {t("termsOfService")}
      </Link>
      {betweenLinks}
      <Link href="/privacy" className="text-primary underline">
        {t("privacyPolicy")}
      </Link>
      {afterPrivacy}
    </p>
  )

  if (view === "welcome") {
    return (
      <div className="flex min-h-dvh flex-col bg-background">
        <div className="relative min-h-[220px] flex-1 overflow-hidden bg-primary">
          <WelcomeArt />
          <div className="relative flex items-center justify-between px-6 pt-[max(1.25rem,env(safe-area-inset-top))]">
            <span className="text-2xl font-extrabold tracking-tight text-primary-foreground">lytli</span>
            <LanguageToggle variant="dropdown" />
          </div>
        </div>

        <div className="shrink-0 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-7">
          <h1 className="text-[38px] font-extrabold leading-[1.05] tracking-tight text-foreground text-balance">
            {t("tagline")}
          </h1>
          <p className="mb-5 mt-2.5 text-[17px] leading-normal text-muted-foreground">{t("welcomePitch")}</p>
          {errorMessage}
          <div className="flex flex-col gap-2.5">
            <button type="button" onClick={() => show("sign-up")} className={primaryButtonClass}>
              {t("createMyAccount")}
            </button>
            <button type="button" onClick={handleGoogle} disabled={googleLoading} className={outlineButtonClass}>
              <GoogleIcon />
              {googleLoading ? t("signingIn") : t("continueGoogle")}
            </button>
            <button type="button" onClick={() => show("sign-in")} className={textButtonClass}>
              {t("alreadyHaveAccount")}
            </button>
          </div>
          {legalNote}
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background px-6 pb-8 pt-[max(1rem,env(safe-area-inset-top))]">
      <button
        type="button"
        aria-label={t("back")}
        onClick={() => show(view === "magic" ? "sign-in" : "welcome")}
        className="-ml-3 flex h-12 w-12 items-center justify-center rounded-full text-foreground hover:bg-muted cursor-pointer"
      >
        <ArrowLeft className="h-6 w-6" aria-hidden="true" />
      </button>

      {sent ? (
        <div className="mt-6">
          <MailCheck className="h-10 w-10 text-primary" aria-hidden="true" />
          <h1 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight text-foreground">{t("magicSent")}</h1>
          <p className="mt-2 break-words text-[16px] text-muted-foreground">{email}</p>
          <button type="button" onClick={() => setSent(false)} className={`mt-6 ${outlineButtonClass}`}>
            {t("useAnotherEmail")}
          </button>
        </div>
      ) : (
        <>
          <h1 className="mb-6 mt-4 text-[30px] font-extrabold leading-[1.1] tracking-tight text-foreground text-balance">
            {view === "magic" ? t("signInByLink") : isSignUp ? t("createMyAccount") : t("signInButton")}
          </h1>

          <form onSubmit={view === "magic" ? handleMagicLink : handlePassword}>
            <Field label={t("emailLabel")}>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("emailPlaceholder")}
                className={inputClass}
              />
            </Field>
            {view !== "magic" && (
              <Field label={t("passwordLabel")}>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t("passwordPlaceholder")}
                  className={inputClass}
                />
              </Field>
            )}
            {errorMessage}
            <button
              type="submit"
              disabled={loading || !email || (view !== "magic" && password.length < 8)}
              className={`mt-2 ${primaryButtonClass}`}
            >
              {view === "magic"
                ? loading
                  ? t("sending")
                  : t("sendMagicLink")
                : loading
                  ? t("signingIn")
                  : isSignUp
                    ? t("createAccountButton")
                    : t("signInButton")}
            </button>
          </form>

          <div className="mt-3 flex flex-col">
            {view === "sign-in" && (
              <button type="button" onClick={() => show("magic")} className={textButtonClass}>
                {t("signInByLink")}
              </button>
            )}
            <button
              type="button"
              onClick={() => show(view === "sign-in" ? "sign-up" : "sign-in")}
              className={textButtonClass}
            >
              {view === "magic" ? t("backToPassword") : isSignUp ? t("haveAccountAlready") : t("noAccountYet")}
            </button>
          </div>
          {legalNote}
        </>
      )}

      <p className="mt-auto pt-8 text-center text-[13px] text-muted-foreground">{t("giqProduct")}</p>
    </div>
  )
}

const textButtonClass =
  "flex min-h-11 w-full items-center justify-center text-center text-[16px] font-bold text-primary cursor-pointer"

/** The drop of the Lytli logo, nested. */
function WelcomeArt() {
  const drop =
    "M100 46 C75 46 54 67 54 91 C54 114 70 130 100 158 C130 130 146 114 146 91 C146 67 125 46 100 46 Z"
  return (
    <svg
      aria-hidden="true"
      viewBox="46 40 100 122"
      preserveAspectRatio="xMidYMax meet"
      className="absolute inset-x-0 bottom-0 left-[12%] h-[92%] w-full"
    >
      <path d={drop} fill="#f08060" />
      <path d={drop} fill="#f9b49f" transform="translate(35.3 55.8) scale(0.647)" />
      <path d={drop} fill="#ffffff" transform="translate(67.6 106.8) scale(0.324)" />
    </svg>
  )
}
