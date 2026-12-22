export type InstallTarget = "ios" | "ios-in-app" | "android" | "android-in-app"

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

declare global {
  interface Window {
    __lytliInstallEvent?: BeforeInstallPromptEvent | null
  }
}

const CHANGE_EVENT = "lytli-install-change"
const STORAGE_KEY = "lytli-install-prompt"
const DONE = "installed"
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000

/**
 * Chrome offers installation once per page load, often while the user is still signing up and
 * before React is ready. This runs inline in <head> so the offer is kept until a screen needs it.
 */
export const CAPTURE_INSTALL_SCRIPT = `
addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__lytliInstallEvent=e;dispatchEvent(new Event("${CHANGE_EVENT}"))});
addEventListener("appinstalled",function(){window.__lytliInstallEvent=null;try{localStorage.setItem("${STORAGE_KEY}","${DONE}")}catch(_){}dispatchEvent(new Event("${CHANGE_EVENT}"))});
`

export function subscribeToInstall(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => window.removeEventListener(CHANGE_EVENT, onChange)
}

export function canPromptInstall() {
  return Boolean(window.__lytliInstallEvent)
}

/** Opens the browser's own install dialog. The browser allows each offer to be used only once. */
export async function promptInstall() {
  const event = window.__lytliInstallEvent
  if (!event) return "unavailable" as const
  window.__lytliInstallEvent = null
  await event.prompt()
  const { outcome } = await event.userChoice
  window.dispatchEvent(new Event(CHANGE_EVENT))
  return outcome
}

/** Which instructions fit this phone, or null when already running as an app or not on a phone. */
export function getInstallTarget(): InstallTarget | null {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  if (standalone) return null

  const ua = navigator.userAgent
  // Browsers embedded in apps such as Instagram can't add anything to the home screen.
  const inApp = /FBAN|FBAV|Instagram|Line\/|; wv\)/i.test(ua)
  if (/iphone|ipad|ipod/i.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1)) {
    return inApp || !ua.includes("Safari/") ? "ios-in-app" : "ios"
  }
  if (/android/i.test(ua)) return inApp ? "android-in-app" : "android"
  return null
}

function readState() {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function writeState(value: string) {
  try {
    localStorage.setItem(STORAGE_KEY, value)
  } catch {
    // Private browsing: the card may show again on the next visit.
  }
}

/** "new": never answered. "due": postponed long enough ago to ask again. "quiet": don't ask. */
export function getInviteState(): "new" | "due" | "quiet" {
  const state = readState()
  // "dismissed" is the old permanent refusal, from before the card could be postponed.
  if (state === null || state === "dismissed") return "new"
  if (state === DONE) return "quiet"
  return Date.now() - Number(state) > SNOOZE_MS ? "due" : "quiet"
}

export function snoozeInvite() {
  writeState(String(Date.now()))
}

export function finishInvite() {
  writeState(DONE)
}
