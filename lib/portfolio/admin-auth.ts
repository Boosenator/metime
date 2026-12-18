import { timingSafeEqual } from "crypto"
import { NextResponse } from "next/server"

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}

export function requireAdminAuth(request: Request): NextResponse | null {
  const adminPassword = process.env.ADMIN_PASSWORD?.trim()
  if (!adminPassword) {
    if (process.env.NODE_ENV === "production") {
      return NextResponse.json(
        { error: "Admin authentication is not configured" },
        { status: 503 }
      )
    }
    return null
  }

  const auth = request.headers.get("x-admin-password")
  if (!auth || !safeEqual(auth, adminPassword)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  return null
}
