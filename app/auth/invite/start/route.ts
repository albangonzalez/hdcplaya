import { NextResponse } from "next/server"
import { invitationCookie, pendingInvitation } from "@/lib/invitations"
import { usersCollection } from "@/models/user"

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token")
  const origin = process.env.APP_URL ?? request.url
  const response = NextResponse.redirect(new URL("/auth/invite", origin))
  response.headers.set("Referrer-Policy", "no-referrer")
  response.headers.set("Cache-Control", "no-store")
  if (token && /^[a-f0-9]{64}$/.test(token) &&
      await usersCollection().findOne(pendingInvitation(token), { projection: { _id: 1 } })) {
    response.cookies.set(invitationCookie, token, {
      httpOnly: true, secure: process.env.NODE_ENV === "production",
      sameSite: "lax", path: "/auth", maxAge: 7 * 86400,
    })
  } else {
    response.cookies.set(invitationCookie, "", { path: "/auth", maxAge: 0 })
  }
  return response
}
