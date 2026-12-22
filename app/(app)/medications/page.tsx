import { MedicationsClient } from "@/components/medications-client"
import { getMedications, getTodaySchedule, getWeekDoses } from "@/app/actions/medications"

export default async function MedicationsPage() {
  const [meds, doses, week] = await Promise.all([getMedications(), getTodaySchedule(), getWeekDoses()])
  return <MedicationsClient meds={meds} doses={doses} week={week} />
}
