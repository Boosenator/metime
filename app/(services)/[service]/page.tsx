import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { Navigation } from "@/components/navigation"
import { Footer } from "@/components/footer"
import { HomeLabel, ServicesLabel } from "@/components/i18n-text"
import { I18nProvider } from "@/lib/i18n"
import { readServicesSync, getServiceSync as getService } from "@/lib/services/storage"
import { LANDING_CONTENT } from "@/lib/services/landing-content"
import {
  absoluteUrl,
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildServiceJsonLd,
  SITE_NAME,
  OG_IMAGE,
} from "@/lib/seo"

export function generateStaticParams() {
  return readServicesSync().map((s) => ({ service: s.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ service: string }>
}): Promise<Metadata> {
  const { service: slug } = await params
  const service = getService(slug)
  if (!service) return {}

  return {
    title: service.title,
    description: service.description,
    keywords: service.keywords,
    alternates: { canonical: `/${slug}` },
    openGraph: {
      title: `${service.title} | ${SITE_NAME}`,
      description: service.description,
      url: absoluteUrl(`/${slug}`),
      images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: service.name }],
    },
  }
}

export default async function ServicePage({
  params,
}: {
  params: Promise<{ service: string }>
}) {
  const { service: slug } = await params
  const service = getService(slug)
  if (!service) notFound()
  const landingContent = LANDING_CONTENT[slug]
  const services = readServicesSync()

  return (
    <I18nProvider>
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([
            buildServiceJsonLd(service),
            buildBreadcrumbJsonLd([
              { name: "Головна", url: "/" },
              { name: service.name, url: `/${slug}` },
            ]),
            ...(landingContent ? [buildFaqJsonLd(landingContent.faq)] : []),
          ]),
        }}
      />
      <Navigation />
      <main className="page-main">
        {/* Hero */}
        <div className="article-container">
          <nav aria-label="Breadcrumb" className="breadcrumb-nav">
            <ol className="breadcrumb-list">
              <li><a href="/" className="transition-colors hover:text-cream"><HomeLabel /></a></li>
              <li aria-hidden="true" className="text-white/20">/</li>
              <li className="text-cream">{service.name}</li>
            </ol>
          </nav>

          <div className="page-hero">
            <p className="page-eyebrow"><ServicesLabel /></p>
            <h1 className="page-title mb-6">
              {service.name}
            </h1>
            <div className="max-w-2xl space-y-4 text-base leading-relaxed text-gray-light md:text-lg">
              {service.intro.split("\n\n").map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
          </div>
        </div>

        <div className="page-container">
          {landingContent ? (
            <section className="mb-20">
              <div className="mb-10 max-w-3xl">
                <p className="mb-4 text-xs uppercase tracking-[0.3em] text-wine">
                  Формати зйомки
                </p>
                <h2 className="mb-6 font-serif text-3xl font-light leading-tight text-cream md:text-4xl">
                  {landingContent.heading}
                </h2>
                <div className="space-y-5 text-base leading-[1.85] text-gray-light">
                  {landingContent.paragraphs.map((paragraph) => (
                    <p key={paragraph}>{paragraph}</p>
                  ))}
                </div>
              </div>

              <div className="grid gap-8 lg:grid-cols-[1fr_0.8fr]">
                <div className="border border-white/10 p-6 md:p-8">
                  <h3 className="mb-5 text-xs uppercase tracking-[0.25em] text-wine">
                    Що можна зняти
                  </h3>
                  <ul className="space-y-3">
                    {landingContent.formats.map((item) => (
                      <li key={item} className="flex items-start gap-4 text-gray-light">
                        <span className="mt-[0.65em] h-px w-5 shrink-0 bg-wine" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border border-wine/20 bg-dark-card p-6 md:p-8">
                  <h3 className="mb-5 text-xs uppercase tracking-[0.25em] text-wine">
                    Корисні переходи
                  </h3>
                  <ul className="space-y-3">
                    {landingContent.related.map((item) => (
                      <li key={item.href}>
                        <a
                          href={item.href}
                          className="text-sm text-cream underline underline-offset-4 transition-colors hover:text-wine"
                        >
                          {item.text}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-12">
                <h2 className="mb-6 font-serif text-2xl font-light text-cream md:text-3xl">
                  Часті питання
                </h2>
                <div className="space-y-3">
                  {landingContent.faq.map((item) => (
                    <details
                      key={item.q}
                      className="group border border-white/10 transition-colors open:border-wine/30"
                    >
                      <summary className="flex cursor-pointer list-none items-start justify-between gap-4 px-6 py-5">
                        <span className="font-serif text-lg font-light text-cream">
                          {item.q}
                        </span>
                        <span className="mt-1 shrink-0 text-xl leading-none text-wine transition-transform duration-300 group-open:rotate-45">
                          +
                        </span>
                      </summary>
                      <p className="border-t border-white/8 px-6 py-5 leading-relaxed text-gray-light">
                        {item.a}
                      </p>
                    </details>
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          {/* Topics grid */}
          <section aria-labelledby="topics-heading" className="mb-20">
            <p
              id="topics-heading"
              className="mb-8 text-xs uppercase tracking-[0.3em] text-wine"
            >
              Корисні матеріали
            </p>
            <div className="content-grid md:grid-cols-3">
              {service.topics.map((topic) => (
                <a
                  key={topic.slug}
                  href={`/${slug}/${topic.slug}`}
                  className="group content-card"
                >
                  <h2 className="mb-3 font-serif text-xl font-light text-cream transition-colors duration-300 group-hover:text-wine">
                    {topic.title}
                  </h2>
                  <p className="text-sm leading-relaxed text-gray-mid">
                    {topic.description}
                  </p>
                  <span className="mt-6 inline-block text-xs uppercase tracking-[0.2em] text-wine opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    Читати →
                  </span>
                </a>
              ))}
            </div>
          </section>

          {/* CTA */}
          <div className="cta-panel">
            <p className="mb-6 font-serif text-3xl font-light text-cream">
              Хочете поговорити про вашу зйомку?
            </p>
            <p className="mb-8 text-gray-light">
              Розкажіть нам про вашу ідею — ми підберемо формат і відповімо на всі питання.
            </p>
            <a
              href="/#contact"
              className="outline-cta px-10"
            >
              Написати нам
            </a>
          </div>
        </div>
      </main>
      <Footer services={services} />
    </I18nProvider>
  )
}
