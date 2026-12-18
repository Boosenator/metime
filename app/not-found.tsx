import type { Metadata } from "next"
import { Navigation } from "@/components/navigation"
import { Footer } from "@/components/footer"
import { I18nProvider } from "@/lib/i18n"
import { readServicesSync } from "@/lib/services/storage"

export const metadata: Metadata = {
  title: "Сторінку не знайдено",
  description:
    "Запитану сторінку не знайдено. Перейдіть на головну або оберіть потрібний напрям фото- та відеозйомки MeTime Studio.",
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
    },
  },
  alternates: {
    canonical: null,
  },
}

const HELPFUL_LINKS = [
  { href: "/", label: "На головну" },
  { href: "/wedding", label: "Весільна зйомка" },
  { href: "/dance", label: "Танцювальна зйомка" },
  { href: "/kids", label: "Дитяча зйомка" },
  { href: "/brand", label: "Бренд-зйомка" },
  { href: "/portfolio", label: "Портфоліо" },
] as const

export default function NotFound() {
  const services = readServicesSync()

  return (
    <I18nProvider>
      <Navigation />
      <main className="page-main flex min-h-[70vh] items-center justify-center">
        <div className="article-container py-20 text-center">
          <p className="page-eyebrow mb-4">404</p>
          <h1 className="page-title mb-6">Сторінку не знайдено</h1>
          <p className="mx-auto mb-12 max-w-lg text-base leading-relaxed text-gray-light">
            Схоже, ця сторінка була переміщена або посилання застаріло. Оберіть потрібний розділ нижче:
          </p>

          <nav
            aria-label="Корисні посилання"
            className="mx-auto grid max-w-2xl gap-3 sm:grid-cols-2 lg:grid-cols-3"
          >
            {HELPFUL_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="border border-white/15 px-6 py-4 text-xs uppercase tracking-[0.2em] text-cream transition-colors duration-300 hover:border-wine hover:bg-wine/10 hover:text-cream"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>
      </main>
      <Footer services={services} />
    </I18nProvider>
  )
}
