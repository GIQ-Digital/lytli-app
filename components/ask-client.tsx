"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { ArrowUp } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import { LytliLogo } from "@/components/lytli-logo"
import { ScreenHeader } from "@/components/screen-header"
import { askLytli } from "@/app/actions/ask"
import type { TKey } from "@/lib/i18n"

const chips: TKey[] = ["chipExhausted", "chipGuilt", "chipBreak"]

type QA = { q: string; a: string }

export function AskClient({ initialHistory }: { initialHistory: QA[] }) {
  const { t, lang } = useLanguage()
  const [input, setInput] = useState("")
  const [pending, startTransition] = useTransition()
  const [answers, setAnswers] = useState<QA[]>(() => [...initialHistory].reverse())
  const [asking, setAsking] = useState<string | null>(null)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (answers.length > 0 || asking) endRef.current?.scrollIntoView({ block: "end" })
  }, [answers.length, asking])

  function submit(question: string) {
    const q = question.trim()
    if (!q || pending) return
    setInput("")
    setAsking(q)
    startTransition(async () => {
      const res = await askLytli({ question: q, language: lang })
      setAsking(null)
      setAnswers((prev) => [...prev, { q: res.question, a: res.answer }])
    })
  }

  return (
    <div className="flex flex-1 flex-col">
      <ScreenHeader title={t("askLytli")} sub={t("askSubNew")} />

      <div className="flex flex-1 flex-col gap-3.5">
        <Reply>{t("askIntro")}</Reply>
        {answers.map((qa, i) => (
          <div key={i} className="flex flex-col gap-3.5">
            <Question>{qa.q}</Question>
            <Reply>{qa.a}</Reply>
          </div>
        ))}
        {asking && (
          <>
            <Question>{asking}</Question>
            <Reply>
              <span className="flex h-6 items-center gap-1.5" role="status" aria-label={t("lytliThinking")}>
                <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-primary" />
              </span>
            </Reply>
          </>
        )}
      </div>

      <div className="sticky bottom-0 -mx-5 -mb-5 mt-4 bg-background pb-3 pt-2.5">
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-5 pb-3">
          {chips.map((c) => (
            <button
              key={c}
              type="button"
              disabled={pending}
              onClick={() => submit(t(c))}
              className="h-11 shrink-0 rounded-full border-[1.5px] border-border bg-card px-4 text-[15px] font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-50 cursor-pointer"
            >
              {t(c)}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            submit(input)
          }}
          className="mx-5 flex items-center gap-2 rounded-full border-[1.5px] border-input bg-card py-[5px] pl-[18px] pr-[5px] focus-within:border-primary"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            aria-label={t("yourMessage")}
            placeholder={t("askPlaceholder")}
            className="h-11 min-w-0 flex-1 bg-transparent text-[16px] text-foreground outline-none placeholder:text-muted-foreground"
          />
          <button
            type="submit"
            aria-label={t("send")}
            disabled={pending || !input.trim()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-coral text-coral-foreground transition-opacity disabled:opacity-50 cursor-pointer"
          >
            <ArrowUp className="h-[22px] w-[22px]" strokeWidth={2.4} aria-hidden="true" />
          </button>
        </form>
        <p className="mx-5 mt-2 text-center text-[13px] text-muted-foreground">
          {t("askNote")}
        </p>
      </div>
      <div ref={endRef} />
    </div>
  )
}

function Question({ children }: { children: React.ReactNode }) {
  return (
    <p className="max-w-[80%] self-end break-words rounded-[20px] rounded-br-md bg-primary px-4 py-3 text-[16px] leading-normal text-primary-foreground">
      {children}
    </p>
  )
}

function Reply({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <LytliLogo size={34} className="shrink-0" />
      <div className="min-w-0 flex-1 whitespace-pre-line break-words rounded-[20px] rounded-tl-md bg-muted px-4 py-3.5 text-[16px] leading-normal text-foreground">
        {children}
      </div>
    </div>
  )
}
