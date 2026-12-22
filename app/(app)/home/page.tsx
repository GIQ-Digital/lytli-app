import { HomeClient } from "@/components/home-client"
import { InstallPrompt } from "@/components/install-prompt"
import { getSession } from "@/lib/auth-helpers"
import { getRecipient } from "@/app/actions/care"
import { getTodaySchedule } from "@/app/actions/medications"
import { getTasks } from "@/app/actions/tasks"
import { getUpcomingAppointments } from "@/app/actions/appointments"
import { getPatientStatus } from "@/app/actions/patient-status"

export default async function HomePage() {
  const [session, recipient, doses, tasks, appts] = await Promise.all([
    getSession(),
    getRecipient(),
    getTodaySchedule(),
    getTasks(),
    getUpcomingAppointments(),
  ])

  const firstName = session?.user?.name?.split(" ")[0] ?? "there"
  const patientStatus = recipient ? await getPatientStatus(recipient.id) : null

  return (
    <>
      <HomeClient
        name={firstName}
        recipientName={recipient?.name ?? "—"}
        doses={doses}
        tasks={tasks}
        nextAppt={appts[0] ?? null}
        careProfileId={recipient?.id ?? null}
        patientStatus={patientStatus}
      />
      <InstallPrompt />
    </>
  )
}
