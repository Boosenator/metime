import type { Metadata } from "next"
import { Navigation } from "@/components/navigation"
import { Hero } from "@/components/hero"
import { LatestPosts } from "@/components/latest-posts"
import { PortfolioClient } from "@/components/portfolio-client"
import { Pricing } from "@/components/pricing"
import { Team } from "@/components/team"
import { Contact } from "@/components/contact"
import { Footer } from "@/components/footer"
import { ScrollWrapper } from "@/components/scroll-wrapper"
import { I18nProvider } from "@/lib/i18n"
import { getPortfolioVideoSrc } from "@/lib/portfolio/image-src"
import { readPortfolioData } from "@/lib/portfolio/read-data"
import { readPricingData } from "@/lib/pricing/storage"
import { absoluteUrl, buildPersonsJsonLd, buildServiceOffersJsonLd, buildStudioJsonLd, buildWebsiteJsonLd, OG_IMAGE, SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo"
import { readServices } from "@/lib/services/storage"
import { readBlogPosts } from "@/lib/blog/storage"

export const metadata: Metadata = {
  title: "Фото та відеозйомка в Черкасах",
  description: SITE_DESCRIPTION,
  alternates: {
    // Explicit absolute URL (not relative "/") — Next's metadataBase
    // resolution otherwise strips the trailing slash for root, producing
    // "https://metime.in.ua" while sitemap.xml/redirects all use the
    // slash form. Keeping one canonical form avoids signal dilution.
    canonical: absoluteUrl("/"),
  },
  openGraph: {
    title: `${SITE_NAME} | Фото та відеозйомка в Черкасах`,
    description: SITE_DESCRIPTION,
    url: absoluteUrl("/"),
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} portfolio preview`,
      },
    ],
  },
  twitter: {
    title: `${SITE_NAME} | Фото та відеозйомка в Черкасах`,
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE],
  },
}

export const revalidate = 3600

export default async function Home() {
  const [{ photos, videos, heroVideos, layout }, pricingData, services, allPosts] = await Promise.all([
    readPortfolioData(),
    readPricingData(),
    readServices(),
    readBlogPosts(),
  ])
  const latestPosts = allPosts
    .filter((p) => p.published)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 3)
  const activePhotos = photos.filter((photo) => !photo.excluded)
  const activeVideos = videos.filter((video) => !video.excluded)
  const videoMap = new Map(videos.map((video) => [video.id, video]))
  const desktopHeroVideoSrcs = heroVideos.desktopVideoIds
    .map((id) => videoMap.get(id))
    .filter((video): video is NonNullable<typeof video> => Boolean(video))
    .map((video) => getPortfolioVideoSrc(video))
  const mobileHeroVideoSrcs = heroVideos.mobileVideoIds
    .map((id) => videoMap.get(id))
    .filter((video): video is NonNullable<typeof video> => Boolean(video))
    .map((video) => getPortfolioVideoSrc(video))

  const photoMap = new Map(activePhotos.map((p) => [p.id, p]))
  const cells = layout.cells
    .map((cell) => {
      const photo = photoMap.get(cell.photoId)
      if (!photo) return null
      return { ...cell, photo }
    })
    .filter((c): c is NonNullable<typeof c> => c !== null)

  return (
    <I18nProvider>
      <ScrollWrapper>
        <script
          type="application/ld+json"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: JSON.stringify([
              buildStudioJsonLd(),
              buildWebsiteJsonLd(),
              ...buildPersonsJsonLd(),
              ...buildServiceOffersJsonLd([
                { name: "Весільна відеозйомка", slug: "wedding", packages: pricingData?.uk.wedding.packages ?? [] },
                { name: "Танцювальна відеозйомка", slug: "dance", packages: pricingData?.uk.dance.packages ?? [] },
                { name: "Дитяча відеозйомка", slug: "kids", packages: pricingData?.uk.kids.packages ?? [] },
                { name: "Бренд-зйомка", slug: "brand", packages: pricingData?.uk.brand.packages ?? [] },
              ]),
            ]),
          }}
        />
        <Navigation />
        <main>
          <Hero
            desktopVideoSrcs={desktopHeroVideoSrcs}
            mobileVideoSrcs={mobileHeroVideoSrcs}
            portfolioCount={activePhotos.length + activeVideos.length}
          />
          <div className="fade-in-section">
            <PortfolioClient cells={cells} grid={layout.grid} photos={activePhotos} videos={activeVideos} />
          </div>
          <div className="fade-in-section">
            <Pricing pricingData={pricingData} />
          </div>
          <div className="fade-in-section">
            <LatestPosts posts={latestPosts} />
          </div>
          <div className="fade-in-section">
            <Team />
          </div>
          <div className="fade-in-section">
            <Contact />
          </div>
        </main>
        <Footer services={services} />
      </ScrollWrapper>
    </I18nProvider>
  )
}
