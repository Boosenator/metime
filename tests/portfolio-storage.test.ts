import { afterEach, describe, expect, it, vi } from "vitest"

vi.mock("@vercel/blob", () => ({
  list: vi.fn(async ({ prefix }: { prefix: string }) => ({
    blobs: [{ pathname: prefix, url: `https://blob.example/${prefix}` }],
  })),
  put: vi.fn(),
  del: vi.fn(),
}))

import { readPhotos } from "@/lib/portfolio/storage"

describe("portfolio storage caching", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it("uses Next.js ISR revalidation (3600s) for public blob reads", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test-token")
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify([]), { status: 200 })
    )

    await readPhotos()

    expect(fetchSpy).toHaveBeenCalledWith(
      "https://blob.example/portfolio/photos.json",
      { next: { revalidate: 3600 } }
    )
  })

  it("uses cache: no-store for fresh admin blob reads", async () => {
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test-token")
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify([]), { status: 200 })
    )

    await readPhotos({ fresh: true })

    expect(fetchSpy).toHaveBeenCalledWith(
      "https://blob.example/portfolio/photos.json",
      { cache: "no-store" }
    )
  })
})
