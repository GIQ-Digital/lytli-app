import { betterAuth } from "better-auth"
import { magicLink } from "better-auth/plugins"
import { createAuthMiddleware } from "better-auth/api"
import { pool } from "@/lib/db"
import type { Lang } from "@/lib/i18n"
import { resolveRequestLang } from "@/lib/request-lang"
import { sendWelcomeEmail } from "@/lib/welcome-email"

// Production must use the exact host registered in Google Cloud Console, otherwise
// the OAuth state cookie and the callback land on different domains and the
// login silently stalls after the user picks their Google account.
const PRODUCTION_APP_URL = "https://app.lytli.com"
const isProductionDeploy = process.env.VERCEL_ENV === "production"

const baseURL =
  process.env.BETTER_AUTH_URL ??
  (isProductionDeploy
    ? PRODUCTION_APP_URL
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : process.env.V0_RUNTIME_URL)

const MAGIC_LINK_COPY = {
  pt: {
    subject: "Seu link de acesso ao Lytli",
    body: "Toque no botão abaixo para entrar. O link expira em 5 minutos.",
    cta: "Entrar no Lytli",
    ignore: "Se você não solicitou este acesso, ignore este e-mail.",
  },
  en: {
    subject: "Your Lytli sign-in link",
    body: "Tap the button below to sign in. The link expires in 5 minutes.",
    cta: "Sign in to Lytli",
    ignore: "If you didn't request this, you can ignore this email.",
  },
  es: {
    subject: "Tu enlace de acceso a Lytli",
    body: "Toca el botón para entrar. El enlace caduca en 5 minutos.",
    cta: "Entrar en Lytli",
    ignore: "Si no solicitaste este acceso, ignora este correo.",
  },
}

/** Throws when the email can't be sent, so the login screen shows an error instead of "check your email". */
async function deliverMagicLink({ email, url, lang }: { email: string; url: string; lang: Lang }) {
  const apiKey = process.env.RESEND_API_KEY
  const from = process.env.MAGIC_LINK_FROM ?? "Lytli <noreply@lytli.com>"

  if (!apiKey) {
    // The link signs its holder in, so it must never reach production logs.
    if (isProductionDeploy) throw new Error("RESEND_API_KEY is not set; magic link was not sent")
    console.log(`[auth] Magic link for ${email}: ${url}`)
    return
  }

  const c = MAGIC_LINK_COPY[lang]
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: email,
      subject: c.subject,
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
          <h2 style="color:#e07a5f;">Lytli</h2>
          <p>${c.body}</p>
          <p style="margin: 24px 0;">
            <a href="${url}" style="background:#e07a5f;color:#fff;padding:12px 20px;border-radius:9999px;text-decoration:none;">${c.cta}</a>
          </p>
          <p style="color:#666;font-size:13px;">${c.ignore}</p>
        </div>
      `,
    }),
  })
  if (!res.ok) {
    console.error(`[auth] Resend rejected the magic link email (${res.status}):`, await res.text())
    throw new Error("Magic link email was not sent")
  }
}

export const auth = betterAuth({
  database: pool,
  baseURL,
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    minPasswordLength: 8,
  },
  // Google is only registered when its credentials exist, so a missing key
  // never breaks the other sign-in methods.
  ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? {
        socialProviders: {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            ...(isProductionDeploy
              ? { redirectURI: `${PRODUCTION_APP_URL}/api/auth/callback/google` }
              : {}),
          },
        },
      }
    : {}),
  account: {
    accountLinking: {
      // Email + password sign-ups are never verified, so by default Better Auth refuses
      // Google for anyone who already has a password account. Google proves who owns the
      // email, so linking is allowed; the hook below keeps it safe.
      requireLocalEmailVerified: false,
    },
  },
  databaseHooks: {
    account: {
      create: {
        // Before Google is linked to an account whose email was never verified, drop its
        // password and open sessions. Otherwise someone who registered another person's
        // email first would keep access to it. The magic link flow does the same.
        before: async (account, ctx) => {
          if (account.providerId !== "google" || !ctx) return
          const { internalAdapter } = ctx.context
          const user = await internalAdapter.findUserById(account.userId)
          if (!user || user.emailVerified) return
          const accounts = await internalAdapter.findAccounts(user.id)
          for (const existing of accounts) {
            if (existing.providerId === "credential") await internalAdapter.deleteAccount(existing.id)
          }
          await internalAdapter.deleteUserSessions(user.id)
        },
      },
    },
  },
  // Failed sign-ins return to our login screen, which explains what happened.
  onAPIError: { errorURL: "/login" },
  plugins: [
    magicLink({
      sendMagicLink: async ({ email, url }, ctx) => {
        await deliverMagicLink({ email, url, lang: resolveRequestLang(ctx?.headers) })
      },
    }),
  ],
  trustedOrigins: [
    ...(process.env.NODE_ENV === "development"
      ? [
          "http://localhost:3000",
          ...[
            process.env.V0_RUNTIME_URL,
            process.env.V0_DEV_APP_URL,
            process.env.V0_BUILD_URL,
            process.env.V0_SANDBOX_URL,
          ].filter((url): url is string => Boolean(url)),
        ]
      : []),
    ...(isProductionDeploy ? [PRODUCTION_APP_URL] : []),
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
    ...(process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`]
      : []),
  ],
  hooks: {
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-up/email") return
      const user = ctx.context.newSession?.user
      if (!user?.email) return
      await sendWelcomeEmail({ to: user.email, lang: resolveRequestLang(ctx.headers) })
    }),
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  ...(process.env.NODE_ENV === "development"
    ? {
        advanced: {
          defaultCookieAttributes: {
            sameSite: "none" as const,
            secure: true,
          },
        },
      }
    : {}),
})
