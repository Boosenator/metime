import type { Metadata } from "next"

export const SITE_NAME = "MeTime Studio"
export const SITE_ALTERNATE_NAME = "MeTime"
export const SITE_URL = "https://metime.in.ua"
export const DEFAULT_LOCALE = "uk-UA"
export const SITE_TITLE = "MeTime Studio | Фото та відеозйомка в Черкасах"
export const SITE_DESCRIPTION =
  "MeTime Studio — фото та відеопродакшн у Черкасах. Весілля, love story, dance, портрет, бренд-зйомка та дитячі історії."
export const SITE_DESCRIPTION_EN =
  "MeTime Studio is a photo and video production studio in Cherkasy, Ukraine. Weddings, love story, dance, portrait, brand, and kids shoots."
export const OG_IMAGE = "/images/hero.jpg"
export const OG_IMAGE_PORTFOLIO = "/images/hero.jpg"
export const STUDIO_LOGO = "/logo.png"
export const GBP_MAPS_URL = "https://maps.google.com/?cid=15484309761715279832"

export const CONTACT_INFO = {
  email: "boosyonya@gmail.com",
  phone: "+380988692311",
  phoneDisplay: "+38 (098) 869-23-11",
  instagram: "metime_ck",
  instagramUrl: "https://instagram.com/metime_ck",
  gbpUrl: GBP_MAPS_URL,
  city: "Черкаси",
  country: "UA",
}

export function absoluteUrl(path = "/") {
  return new URL(path, SITE_URL).toString()
}

export function buildDefaultMetadata(): Metadata {
  return {
    metadataBase: new URL(SITE_URL),
    applicationName: SITE_NAME,
    title: {
      default: SITE_TITLE,
      template: `%s | ${SITE_NAME}`,
    },
    description: SITE_DESCRIPTION,
    keywords: [
      "відеограф Черкаси",
      "фотограф Черкаси",
      "весільна зйомка Черкаси",
      "весільне відео Черкаси",
      "love story Черкаси",
      "танцювальна зйомка Черкаси",
      "дитяча зйомка Черкаси",
      "портретна зйомка Черкаси",
      "бренд зйомка Черкаси",
      "сімейна фотосесія Черкаси",
      "фотосесія Черкаси",
      "відеограф Черкаська область",
      "MeTime Studio",
      "videographer Cherkasy",
      "photographer Cherkasy",
      "wedding videography Ukraine",
      "dance photography Ukraine",
      "studio photography Cherkasy",
    ],
    authors: [{ name: SITE_NAME }],
    creator: SITE_NAME,
    publisher: SITE_NAME,
    category: "photography",
    openGraph: {
      type: "website",
      locale: DEFAULT_LOCALE,
      url: SITE_URL,
      siteName: SITE_NAME,
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
      images: [
        {
          url: OG_IMAGE,
          width: 1200,
          height: 630,
          alt: `${SITE_NAME} hero image`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
      images: [OG_IMAGE],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    formatDetection: {
      email: false,
      address: false,
      telephone: false,
    },
    referrer: "origin-when-cross-origin",
  }
}

export function buildStudioJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": ["LocalBusiness", "ProfessionalService"],
    "@id": `${SITE_URL}/#studio`,
    name: SITE_NAME,
    alternateName: SITE_ALTERNATE_NAME,
    image: absoluteUrl(OG_IMAGE),
    logo: {
      "@type": "ImageObject",
      url: absoluteUrl(STUDIO_LOGO),
      width: 493,
      height: 301,
    },
    url: SITE_URL,
    telephone: CONTACT_INFO.phone,
    email: CONTACT_INFO.email,
    address: {
      "@type": "PostalAddress",
      addressLocality: CONTACT_INFO.city,
      addressCountry: CONTACT_INFO.country,
    },
    geo: {
      "@type": "GeoCoordinates",
      latitude: 49.431133,
      longitude: 32.04923,
    },
    hasMap: GBP_MAPS_URL,
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
        opens: "09:00",
        closes: "21:00",
      },
    ],
    sameAs: [CONTACT_INFO.instagramUrl, GBP_MAPS_URL],
    description: SITE_DESCRIPTION,
    areaServed: ["Черкаси", "Україна"],
    priceRange: "$$",
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Послуги фото та відеозйомки",
      itemListElement: [
        { "@type": "Offer", itemOffered: { "@type": "Service", name: "Весільна зйомка" } },
        { "@type": "Offer", itemOffered: { "@type": "Service", name: "Love story" } },
        { "@type": "Offer", itemOffered: { "@type": "Service", name: "Танцювальна зйомка" } },
        { "@type": "Offer", itemOffered: { "@type": "Service", name: "Дитяча зйомка" } },
        { "@type": "Offer", itemOffered: { "@type": "Service", name: "Портретна зйомка" } },
        { "@type": "Offer", itemOffered: { "@type": "Service", name: "Бренд-зйомка" } },
      ],
    },
  }
}

export function buildWebsiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: "uk-UA",
  }
}

export function buildPortfolioJsonLd(imageCount: number) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${SITE_NAME} Portfolio`,
    url: absoluteUrl("/portfolio"),
    description: SITE_DESCRIPTION,
    isPartOf: {
      "@type": "WebSite",
      name: SITE_NAME,
      url: SITE_URL,
    },
    mainEntity: {
      "@type": "ImageGallery",
      name: "Portfolio Gallery",
      numberOfItems: imageCount,
    },
  }
}

export function buildVideoObjectJsonLd(
  video: { title?: string; filename: string; uploadedAt: string; category?: string },
  contentUrl: string,
  thumbnailUrl?: string
) {
  const name = video.title
    || video.filename.replace(/\.[^.]+$/, "").replace(/^\d+-/, "").replace(/[-_]+/g, " ").trim()
    || video.filename

  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name,
    description: SITE_DESCRIPTION,
    thumbnailUrl: thumbnailUrl ?? absoluteUrl(OG_IMAGE),
    uploadDate: video.uploadedAt,
    contentUrl,
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
    },
  }
}

export function buildPersonsJsonLd() {
  return [
    { name: "Андрій", jobTitle: "Відеограф" },
    { name: "Нікіта", jobTitle: "Відеограф / Фотограф" },
    { name: "Анна", jobTitle: "Монтажер" },
    { name: "Ігор", jobTitle: "Менеджер" },
  ].map((m) => ({
    "@context": "https://schema.org",
    "@type": "Person",
    name: m.name,
    jobTitle: m.jobTitle,
    worksFor: {
      "@type": "Organization",
      "@id": `${SITE_URL}/#studio`,
      name: SITE_NAME,
    },
    url: SITE_URL,
  }))
}

const HOURLY_PRICE_RE = /\/\s*(?:год|годин|hr|hour)/iu

type FlatOfferJsonLd = {
  "@type": "Offer"
  name: string
  price: string
  priceCurrency: "UAH"
}

type HourlyOfferJsonLd = {
  "@type": "Offer"
  name: string
  priceSpecification: {
    "@type": "UnitPriceSpecification"
    price: string
    priceCurrency: "UAH"
    unitCode: "HUR"
    unitText: "HOUR"
  }
}

type ServiceOfferJsonLd = FlatOfferJsonLd | HourlyOfferJsonLd

function extractNumericPrice(raw: string): string | null {
  const match = raw.match(/\d[\d\s\u00A0\u202F]*/)
  if (!match) return null
  const digits = match[0].replace(/\D/g, "")
  return digits.length > 0 ? digits : null
}

export function buildServiceOffersJsonLd(
  services: Array<{
    name: string
    slug: string
    packages: Array<{ name: string; price: string | null }>
  }>
) {
  return services.map((service) => ({
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.name,
    url: absoluteUrl(`/${service.slug}`),
    provider: { "@type": "LocalBusiness", "@id": `${SITE_URL}/#studio` },
    areaServed: { "@type": "City", name: CONTACT_INFO.city },
    offers: service.packages.flatMap<ServiceOfferJsonLd>((pkg) => {
      if (!pkg.price) return []
      const numericPrice = extractNumericPrice(pkg.price)
      if (!numericPrice) return []

      if (HOURLY_PRICE_RE.test(pkg.price)) {
        return [
          {
            "@type": "Offer",
            name: pkg.name,
            priceSpecification: {
              "@type": "UnitPriceSpecification",
              price: numericPrice,
              priceCurrency: "UAH",
              unitCode: "HUR",
              unitText: "HOUR",
            },
          },
        ]
      }

      return [
        {
          "@type": "Offer",
          name: pkg.name,
          price: numericPrice,
          priceCurrency: "UAH",
        },
      ]
    }),
  }))
}

export function buildServiceJsonLd(service: { name: string; description: string; slug: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.name,
    description: service.description,
    url: absoluteUrl(`/${service.slug}`),
    provider: {
      "@type": "LocalBusiness",
      "@id": `${SITE_URL}/#studio`,
      name: SITE_NAME,
      url: SITE_URL,
    },
    areaServed: { "@type": "City", name: CONTACT_INFO.city },
  }
}

export function buildArticleJsonLd(article: {
  title: string
  description: string
  publishedAt: string
  slug: string
  serviceSlug: string
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.description,
    datePublished: article.publishedAt,
    url: absoluteUrl(`/${article.serviceSlug}/${article.slug}`),
    author: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: absoluteUrl(STUDIO_LOGO),
        width: 493,
        height: 301,
      },
    },
    image: absoluteUrl(OG_IMAGE),
    inLanguage: "uk-UA",
  }
}

export function buildFaqJsonLd(items: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.a,
      },
    })),
  }
}

export function buildBreadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.url),
    })),
  }
}
