import type { MetadataRoute } from "next"
import { absoluteUrl } from "@/lib/seo"
import { readServicesSync } from "@/lib/services/storage"
import { readBlogPosts } from "@/lib/blog/storage"

export const revalidate = 3600

function validDateStr(value?: string): string | undefined {
  if (!value) return undefined
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return undefined
  return parsed.toISOString().split("T")[0]
}

function latestDateStr(values: Array<string | undefined>): string | undefined {
  let latestMs = -Infinity
  let latestIso: string | undefined

  for (const value of values) {
    if (!value) continue
    const parsed = new Date(value)
    const ms = parsed.getTime()
    if (Number.isNaN(ms)) continue
    if (ms > latestMs) {
      latestMs = ms
      latestIso = parsed.toISOString().split("T")[0]
    }
  }

  return latestIso
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await readBlogPosts()
  const publishedPosts = posts.filter((p) => p.published)

  const services = readServicesSync()

  const serviceEntries: MetadataRoute.Sitemap = services.map((s) => {
    const lastModified = latestDateStr(s.topics.map((t) => t.publishedAt))
    return {
      url: absoluteUrl(`/${s.slug}`),
      ...(lastModified ? { lastModified } : {}),
    }
  })

  const topicEntries: MetadataRoute.Sitemap = services.flatMap((s) =>
    s.topics.map((t) => {
      const lastModified = validDateStr(t.publishedAt)
      return {
        url: absoluteUrl(`/${s.slug}/${t.slug}`),
        ...(lastModified ? { lastModified } : {}),
      }
    })
  )

  const blogEntries: MetadataRoute.Sitemap = publishedPosts.map((p) => {
    const lastModified = validDateStr(p.updatedAt || p.publishedAt)
    return {
      url: absoluteUrl(`/blog/${p.slug}`),
      ...(lastModified ? { lastModified } : {}),
    }
  })

  const latestBlogDate = latestDateStr(publishedPosts.map((p) => p.updatedAt || p.publishedAt))
  const blogIndexEntry: MetadataRoute.Sitemap =
    publishedPosts.length > 0
      ? [
          {
            url: absoluteUrl("/blog"),
            ...(latestBlogDate ? { lastModified: latestBlogDate } : {}),
          },
        ]
      : []

  return [
    { url: absoluteUrl("/") },
    { url: absoluteUrl("/portfolio") },
    ...blogIndexEntry,
    ...serviceEntries,
    ...topicEntries,
    ...blogEntries,
  ]
}
