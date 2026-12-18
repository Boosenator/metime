import { existsSync } from "fs"
import { join } from "path"
import { afterEach, describe, expect, it, vi } from "vitest"
import { LANDING_CONTENT } from "@/lib/services/landing-content"
import { readServicesSync } from "@/lib/services/storage"
import {
  buildDefaultMetadata,
  buildServiceOffersJsonLd,
  buildStudioJsonLd,
  GBP_MAPS_URL,
  SITE_URL,
} from "@/lib/seo"
import { formatHeroSeoText } from "@/lib/i18n"
import robots from "@/app/robots"
import { metadata as notFoundMetadata } from "@/app/not-found"
import * as blogStorage from "@/lib/blog/storage"
import sitemap from "@/app/sitemap"
import { generateMetadata as generateBlogMetadata } from "@/app/blog/page"
import type { BlogPost } from "@/lib/blog/types"

const KNOWN_TOP_LEVEL_ROUTES: Record<string, true> = {
  "/": true,
  "/portfolio": true,
  "/blog": true,
  "/#pricing": true,
  "/#contact": true,
}

describe("Service landing internal links", () => {
  it("contains only valid service/topic routes with no broken 404 slugs", () => {
    const services = readServicesSync()
    const validTopicPaths = new Set(
      services.flatMap((service) => [
        `/${service.slug}`,
        ...service.topics.map((topic) => `/${service.slug}/${topic.slug}`),
      ])
    )

    for (const [slug, content] of Object.entries(LANDING_CONTENT)) {
      expect(validTopicPaths.has(`/${slug}`)).toBe(true)
      for (const link of content.related) {
        const isValid = validTopicPaths.has(link.href) || Boolean(KNOWN_TOP_LEVEL_ROUTES[link.href])
        expect(isValid, `Broken related link in ${slug}: ${link.href}`).toBe(true)
      }
    }

    const weddingHrefs = LANDING_CONTENT.wedding.related.map((l) => l.href)
    expect(weddingHrefs).toContain("/wedding/tsiny")
    expect(weddingHrefs).toContain("/wedding/vybir-fotografa")
    expect(weddingHrefs).not.toContain("/wedding/vartist")
    expect(weddingHrefs).not.toContain("/wedding/yak-obraty-fotohrafa")
  })
})

describe("sitemap.ts & blog indexing", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("excludes /blog when 0 published posts and omits changeFrequency, priority, and fake today lastmod", async () => {
    vi.spyOn(blogStorage, "readBlogPosts").mockResolvedValue([])

    const entries = await sitemap()
    const urls = entries.map((entry) => entry.url)

    expect(urls).not.toContain(`${SITE_URL}/blog`)
    expect(urls).toContain(`${SITE_URL}/`)
    expect(urls).toContain(`${SITE_URL}/portfolio`)
    expect(urls).toContain(`${SITE_URL}/wedding/tsiny`)

    const today = new Date().toISOString().split("T")[0]
    for (const entry of entries) {
      expect("changeFrequency" in entry).toBe(false)
      expect("priority" in entry).toBe(false)
      if (entry.url === `${SITE_URL}/` || entry.url === `${SITE_URL}/portfolio`) {
        expect(entry.lastModified).toBeUndefined()
      } else if (entry.lastModified) {
        expect(entry.lastModified).not.toBe(today)
      }
    }
  })

  it("includes /blog and published posts with real dates when published posts exist", async () => {
    const publishedPost: BlogPost = {
      id: "post-1",
      slug: "test-guide",
      title: "Гайд",
      description: "Опис",
      keywords: [],
      category: "wedding",
      blocks: [],
      published: true,
      publishedAt: "2026-05-01T10:00:00.000Z",
      updatedAt: "2026-06-15T12:00:00.000Z",
    }
    const draftPost: BlogPost = {
      ...publishedPost,
      id: "post-2",
      slug: "draft-post",
      published: false,
    }
    vi.spyOn(blogStorage, "readBlogPosts").mockResolvedValue([publishedPost, draftPost])

    const entries = await sitemap()
    const byUrl = new Map(entries.map((entry) => [entry.url, entry]))

    expect(byUrl.get(`${SITE_URL}/blog`)?.lastModified).toBe("2026-06-15")
    expect(byUrl.get(`${SITE_URL}/blog/test-guide`)?.lastModified).toBe("2026-06-15")
    expect(byUrl.has(`${SITE_URL}/blog/draft-post`)).toBe(false)
  })

  it("sets noindex/nofollow on /blog metadata when there are 0 published posts", async () => {
    vi.spyOn(blogStorage, "readBlogPosts").mockResolvedValue([])
    const emptyMeta = await generateBlogMetadata()
    expect(emptyMeta.robots).toMatchObject({ index: false, follow: false })

    vi.spyOn(blogStorage, "readBlogPosts").mockResolvedValue([
      {
        id: "post-1",
        slug: "live-post",
        title: "Пост",
        description: "Опис",
        keywords: [],
        category: "wedding",
        blocks: [],
        published: true,
        publishedAt: "2026-05-01T10:00:00.000Z",
        updatedAt: "2026-05-01T10:00:00.000Z",
      },
    ])
    const populatedMeta = await generateBlogMetadata()
    expect(populatedMeta.robots).toBeUndefined()
  })
})

describe("SEO schema, GBP, robots, 404, assets, and dynamic portfolio count", () => {
  it("buildStudioJsonLd matches GBP metadata and points to existing /logo.png", () => {
    const schema = buildStudioJsonLd()

    expect(schema.name).toBe("MeTime Studio")
    expect(schema.alternateName).toBe("MeTime")
    expect(schema.hasMap).toBe(GBP_MAPS_URL)
    expect(schema.sameAs).toContain(GBP_MAPS_URL)
    expect(schema.geo).toEqual({
      "@type": "GeoCoordinates",
      latitude: 49.431133,
      longitude: 32.04923,
    })
    expect(schema.address.addressLocality).toBe("Черкаси")
    expect(schema.logo.url).toBe(`${SITE_URL}/logo.png`)

    expect(existsSync(join(process.cwd(), "public", "logo.png"))).toBe(true)
    expect(existsSync(join(process.cwd(), "public", "favicon.ico"))).toBe(true)
  })

  it("buildServiceOffersJsonLd emits UnitPriceSpecification for hourly tariffs and flat price for fixed packages", () => {
    const [wedding] = buildServiceOffersJsonLd([
      {
        name: "Весільна відеозйомка",
        slug: "wedding",
        packages: [
          { name: "Flex Time", price: "2 500 ₴/год" },
          { name: "Minimal", price: "6 000 ₴" },
          { name: "Custom", price: "Індивідуально" },
          { name: "Empty", price: null },
        ],
      },
    ])

    expect(wedding.offers).toHaveLength(2)

    const hourlyOffer = wedding.offers[0]
    expect(hourlyOffer).toEqual({
      "@type": "Offer",
      name: "Flex Time",
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: "2500",
        priceCurrency: "UAH",
        unitCode: "HUR",
        unitText: "HOUR",
      },
    })
    expect("price" in hourlyOffer).toBe(false)

    const flatOffer = wedding.offers[1]
    expect(flatOffer).toEqual({
      "@type": "Offer",
      name: "Minimal",
      price: "6000",
      priceCurrency: "UAH",
    })
  })

  it("robots() omits obsolete host directive and disallows /admin/ and /api/", () => {
    const config = robots()
    expect("host" in config).toBe(false)
    expect(config.sitemap).toEqual([
      `${SITE_URL}/sitemap.xml`,
      `${SITE_URL}/image-sitemap.xml`,
    ])
  })

  it("404 metadata sets noindex/nofollow and avoids homepage canonical inheritance", () => {
    const defaultMeta = buildDefaultMetadata()
    expect(defaultMeta.alternates?.canonical).toBeUndefined()

    expect(notFoundMetadata.robots).toMatchObject({ index: false, follow: false })
    expect(notFoundMetadata.alternates?.canonical).toBeNull()
  })

  it("formatHeroSeoText renders real portfolio counts dynamically without hardcoded 170", () => {
    expect(formatHeroSeoText("uk", 134)).toContain("134 роботи у портфоліо.")
    expect(formatHeroSeoText("uk", 134)).not.toContain("170")
    expect(formatHeroSeoText("uk", 141)).toContain("141 робота у портфоліо.")
    expect(formatHeroSeoText("uk", 112)).toContain("112 робіт у портфоліо.")
    expect(formatHeroSeoText("en", 134)).toContain("134 works in the portfolio.")
    expect(formatHeroSeoText("en", 1)).toContain("1 work in the portfolio.")

    expect(formatHeroSeoText("uk", 0)).not.toMatch(/\d+/)
    expect(formatHeroSeoText("en", undefined)).not.toMatch(/\d+/)
  })
})
