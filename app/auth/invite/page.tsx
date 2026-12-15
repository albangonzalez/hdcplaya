import { Suspense } from "react"
import { cookies } from "next/headers"
import { getTranslations } from "next-intl/server"
import { invitationCookie, pendingInvitation } from "@/lib/invitations"
import { usersCollection } from "@/models/user"
import { InviteForm } from "./invite-form"

export default function InvitePage() {
  return <main className="grid min-h-svh place-items-center p-6">
    <Suspense><Invitation /></Suspense>
  </main>
}

async function Invitation() {
  const token = (await cookies()).get(invitationCookie)?.value
  const user = token && await usersCollection().findOne(pendingInvitation(token))
  const t = await getTranslations("Invitation")
  if (!user) return <p>{t("invalid")}</p>
  return <InviteForm email={user.email} />
}
