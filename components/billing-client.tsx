"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, Check, Loader2 } from "lucide-react"
import Link from "next/link"
import { useLanguage } from "@/components/language-provider"
import { useTimeZone } from "@/components/time-zone-provider"
import { LanguageToggle } from "@/components/language-toggle"
import { primaryButtonClass } from "@/components/lytli-ui"
import { ProCheckout } from "@/components/pro-checkout"
import { cancelSubscriptionAtPeriodEnd } from "@/app/actions/account"
import { formatPrice, type BillingInterval, type PlanPrice } from "@/lib/pricing"
import { cn } from "@/lib/utils"

export function BillingClient({
  plans,
  subscribed,
  price,
  trialDaysLeft,
  status,
  cancelAtPeriodEnd,
  currentPeriodEnd,
}: {
  plans: PlanPrice[]
  subscribed: boolean
  price: PlanPrice | null
  trialDaysLeft: number | null
  status: string
  cancelAtPeriodEnd: boolean
  currentPeriodEnd: string | null
}) {
  const { t, lang } = useLanguage()
  const router = useRouter()
  const [interval, selectInterval] = useState<BillingInterval>(
    plans.some((plan) => plan.interval === "month") ? "month" : "year",
  )
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [cancelError, setCancelError] = useState(false)
  const timeZone = useTimeZone()

  const isTrialing = status === "trialing"
  const locked = !subscribed && trialDaysLeft === null
  const trialEnded = locked && isTrialing

  const perks = [t("perkReminders"), t("perkAi"), t("perkSeats")]
  const monthly = plans.find((plan) => plan.interval === "month")
  const yearly = plans.find((plan) => plan.interval === "year")
  const yearlySaving =
    monthly && yearly && monthly.currency === yearly.currency
      ? Math.round((1 - yearly.amount / (monthly.amount * 12)) * 100)
      : 0

  const periodEnd = currentPeriodEnd
    ? new Date(currentPeriodEnd).toLocaleDateString(
        lang === "pt" ? "pt-BR" : lang === "es" ? "es-ES" : "en-US",
        { day: "numeric", month: "short", year: "numeric", timeZone },
      )
    : null

  function handleCancel() {
    if (!confirm(t("cancelConfirm"))) return
    setCancelError(false)
    startTransition(async () => {
      const res = await cancelSubscriptionAtPeriodEnd()
      if (!res.ok) setCancelError(true)
      router.refresh()
    })
  }

  const statusLabel = cancelAtPeriodEnd
    ? t("willCancel")
    : isTrialing
      ? t("trialing")
      : status === "past_due"
        ? t("paymentPending")
        : t("subscriptionActive")

  const periodLabel = cancelAtPeriodEnd
    ? t("willCancel")
    : isTrialing
      ? t("trialEnds")
      : t("renews")

  return (
    <div>
      <header className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Link
            href={locked ? "/account" : "/home"}
            aria-label={locked ? t("openAccount") : t("back")}
            className="-ml-3 flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-foreground">{t("managePlan")}</h1>
        </div>
        <LanguageToggle variant="pills" />
      </header>

      {subscribed ? (
        <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[13px] font-medium uppercase tracking-wide text-muted-foreground">
                {t("yourSubscription")}
              </p>
              <p className="mt-1 text-lg font-semibold text-foreground">
                {price
                  ? `${formatPrice(price.amount, price.currency, lang)}${t(price.interval === "year" ? "perYear" : "perMonth")}`
                  : "Lytli"}
              </p>
            </div>
            <span className="rounded-full bg-primary px-3 py-1 text-[13px] font-medium text-primary-foreground">
              {statusLabel}
            </span>
          </div>
          {periodEnd && (
            <p className="mt-3 text-[13px] text-muted-foreground">
              {periodLabel} · {periodEnd}
            </p>
          )}
          <PerkList title={t("proIncludes")} perks={perks} />
        </section>
      ) : (
        <section aria-labelledby="pricing-title">
          <h2 id="pricing-title" className="text-lg font-semibold text-foreground text-balance">
            {trialEnded
              ? t("trialEndedTitle")
              : locked
                ? t("subscriptionEndedTitle")
                : trialDaysLeft === 1
                  ? t("trialOneDayLeft")
                  : t("trialDaysLeft").replace("{n}", String(trialDaysLeft))}
          </h2>
          <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground text-pretty">
            {locked ? t("subscribeToContinue") : t("subscribeEarlyNote")}
          </p>

          <div role="radiogroup" aria-labelledby="pricing-title" className="mt-4 flex flex-col gap-3">
            {plans.map(({ interval: option, amount, currency }) => {
              const selected = option === interval
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => selectInterval(option)}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border bg-card p-4 text-left shadow-sm",
                    selected ? "border-primary ring-2 ring-primary/20" : "border-border",
                  )}
                >
                  <span>
                    <span className="block text-[16px] font-semibold text-foreground">
                      {t(option === "year" ? "planYearly" : "planMonthly")}
                    </span>
                    <span className="mt-0.5 block text-[15px] font-medium text-foreground">
                      {formatPrice(amount, currency, lang)}
                      {t(option === "year" ? "perYear" : "perMonth")}
                    </span>
                  </span>
                  {option === "year" && yearlySaving > 0 && (
                    <span className="shrink-0 whitespace-nowrap rounded-full bg-mint px-2.5 py-1 text-[13px] font-medium text-green-darker">
                      {t("yearlySaving").replace("{n}", String(yearlySaving))}
                    </span>
                  )}
                </button>
              )
            })}
          </div>

          <div className="mt-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
            <PerkList title={t("proIncludes")} perks={perks} />
          </div>
        </section>
      )}

      <div className="mt-5">
        {!subscribed && plans.length === 0 && (
          <p role="alert" className="text-center text-[15px] text-destructive">
            {t("plansUnavailable")}
          </p>
        )}

        {!subscribed && plans.length > 0 && !checkoutOpen && (
          <button
            type="button"
            onClick={() => setCheckoutOpen(true)}
            className={primaryButtonClass}
          >
            {t("subscribeNow")}
          </button>
        )}

        {!subscribed && checkoutOpen && (
          <div className="rounded-2xl border border-border bg-card p-2 shadow-sm">
            <ProCheckout key={interval} interval={interval} />
          </div>
        )}

        {subscribed && !cancelAtPeriodEnd && (
          <button
            type="button"
            onClick={handleCancel}
            disabled={isPending}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-border py-3 text-[16px] font-medium text-destructive transition-colors hover:bg-destructive/5 disabled:opacity-60"
          >
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("cancelSubscription")}
          </button>
        )}
        {cancelError && (
          <p role="alert" className="mt-2 text-center text-[13px] text-destructive">
            {t("cancelFailed")}
          </p>
        )}
      </div>
    </div>
  )
}

function PerkList({ title, perks }: { title: string; perks: string[] }) {
  return (
    <>
      <p className="mt-4 text-[13px] font-medium uppercase tracking-wide text-muted-foreground first:mt-0">{title}</p>
      <ul className="mt-2 flex flex-col gap-2">
        {perks.map((perk) => (
          <li key={perk} className="flex items-start gap-2 text-[15px] text-foreground">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span className="leading-relaxed">{perk}</span>
          </li>
        ))}
      </ul>
    </>
  )
}
