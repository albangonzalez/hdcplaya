import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { acceptInvitation, invitationCookie } from "@/lib/invitations"
import { createClient } from "@/lib/supabase/server"

async function finish(request: Request) {
  const origin = process.env.APP_URL ?? request.url
  const token = (await cookies()).get(invitationCookie)?.value
  const supabase = await createClient()
  const params = new URL(request.url).searchParams
  const code = params.get("code")
  if (!token || params.has("error") || (request.method === "GET" &&
      (!code || (await supabase.auth.exchangeCodeForSession(code)).error))) {
    return NextResponse.redirect(new URL("/auth/invite?error=auth", origin), 303)
  }
  const { data: { user } } = await supabase.auth.getUser()
  if (!user || !(await acceptInvitation(token, user))) {
    await supabase.auth.signOut({ scope: "local" })
    return NextResponse.redirect(new URL("/auth/invite?error=identity", origin), 303)
  }
  const response = NextResponse.redirect(new URL("/", origin), 303)
  response.cookies.set(invitationCookie, "", { path: "/auth", maxAge: 0 })
  return response
}

export { finish as GET, finish as POST }
