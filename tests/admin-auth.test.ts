import { afterEach, describe, expect, it, vi } from "vitest"
import { requireAdminAuth } from "@/lib/portfolio/admin-auth"
import { GET as getAdminBlog } from "@/app/api/admin/blog/route"
import { GET as getAdminBlogById } from "@/app/api/admin/blog/[id]/route"
import { GET as getAdminServiceTopic } from "@/app/api/admin/services/[slug]/topics/[topicSlug]/route"

describe("requireAdminAuth", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("fails closed with 503 in production when ADMIN_PASSWORD is missing", async () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("ADMIN_PASSWORD", "")

    const req = new Request("https://metime.in.ua/api/admin/blog")
    const res = requireAdminAuth(req)

    expect(res).not.toBeNull()
    expect(res!.status).toBe(503)
    const body = await res!.json()
    expect(body.error).toMatch(/not configured/i)
  })

  it("fails closed with 503 in production when ADMIN_PASSWORD is whitespace only", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("ADMIN_PASSWORD", "   ")

    const req = new Request("https://metime.in.ua/api/admin/blog", {
      headers: { "x-admin-password": "   " },
    })
    const res = requireAdminAuth(req)

    expect(res).not.toBeNull()
    expect(res!.status).toBe(503)
  })

  it("allows requests in non-production when ADMIN_PASSWORD is unset", () => {
    vi.stubEnv("NODE_ENV", "development")
    vi.stubEnv("ADMIN_PASSWORD", "")

    const req = new Request("https://metime.in.ua/api/admin/blog")
    expect(requireAdminAuth(req)).toBeNull()
  })

  it("rejects missing or wrong password with 401 when ADMIN_PASSWORD is set", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("ADMIN_PASSWORD", "super-secret-password")

    const noHeader = requireAdminAuth(new Request("https://metime.in.ua/api/admin/blog"))
    expect(noHeader?.status).toBe(401)

    const wrongHeader = requireAdminAuth(
      new Request("https://metime.in.ua/api/admin/blog", {
        headers: { "x-admin-password": "wrong-password" },
      })
    )
    expect(wrongHeader?.status).toBe(401)
  })

  it("allows requests with matching x-admin-password header", () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("ADMIN_PASSWORD", "super-secret-password")

    const req = new Request("https://metime.in.ua/api/admin/blog", {
      headers: { "x-admin-password": "super-secret-password" },
    })
    expect(requireAdminAuth(req)).toBeNull()
  })
})

describe("Protected admin GET endpoints", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it("GET /api/admin/blog requires valid admin auth and fails closed in production", async () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("ADMIN_PASSWORD", "")

    const prodNoPwd = await getAdminBlog(new Request("https://metime.in.ua/api/admin/blog"))
    expect(prodNoPwd.status).toBe(503)

    vi.stubEnv("ADMIN_PASSWORD", "test-pass")

    const unauth = await getAdminBlog(new Request("https://metime.in.ua/api/admin/blog"))
    expect(unauth.status).toBe(401)

    const authed = await getAdminBlog(
      new Request("https://metime.in.ua/api/admin/blog", {
        headers: { "x-admin-password": "test-pass" },
      })
    )
    expect(authed.status).toBe(200)
    expect(Array.isArray(await authed.json())).toBe(true)
  })

  it("GET /api/admin/blog/[id] enforces admin auth", async () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("ADMIN_PASSWORD", "test-pass")

    const unauth = await getAdminBlogById(
      new Request("https://metime.in.ua/api/admin/blog/missing-id"),
      { params: Promise.resolve({ id: "missing-id" }) }
    )
    expect(unauth.status).toBe(401)
  })

  it("GET /api/admin/services/[slug]/topics/[topicSlug] enforces admin auth", async () => {
    vi.stubEnv("NODE_ENV", "production")
    vi.stubEnv("ADMIN_PASSWORD", "test-pass")

    const unauth = await getAdminServiceTopic(
      new Request("https://metime.in.ua/api/admin/services/wedding/topics/tsiny"),
      { params: Promise.resolve({ slug: "wedding", topicSlug: "tsiny" }) }
    )
    expect(unauth.status).toBe(401)

    const authed = await getAdminServiceTopic(
      new Request("https://metime.in.ua/api/admin/services/wedding/topics/tsiny", {
        headers: { "x-admin-password": "test-pass" },
      }),
      { params: Promise.resolve({ slug: "wedding", topicSlug: "tsiny" }) }
    )
    expect(authed.status).toBe(200)
  })
})
