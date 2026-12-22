import { redirect } from "next/navigation"
import { getCurrentUser, getPrimaryRecipient } from "@/lib/auth-helpers"
import { ensureSubscription } from "@/lib/subscription-store"
import { OnboardingForm } from "@/components/onboarding-form"

export default async function OnboardingPage() {
  const user = await getCurrentUser()
  if (!user) redirect("/login")
  const recipient = await getPrimaryRecipient(user.id)
  if (recipient) redirect("/home")
  // First screen after sign-up, whatever the sign-in method: the free trial starts here.
  await ensureSubscription(user.id)
  return <OnboardingForm />
}
