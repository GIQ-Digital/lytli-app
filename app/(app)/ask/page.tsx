import { AskClient } from "@/components/ask-client"
import { getRecentSessions } from "@/app/actions/ask"

export default async function AskPage() {
  const sessions = await getRecentSessions()
  const initialHistory = sessions.map((s) => ({ q: s.question, a: s.answer }))
  return <AskClient initialHistory={initialHistory} />
}
