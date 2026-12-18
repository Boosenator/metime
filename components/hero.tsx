"use client"

import { useEffect, useRef, useState } from "react"
import { ChevronDown } from "lucide-react"
import { formatHeroSeoText, useI18n } from "@/lib/i18n"

const HERO_POSTER = "/images/hero.jpg"
const DESKTOP_MEDIA_QUERY = "(min-width: 768px)"

function pickRandom(srcs: string[]): string | null {
  if (srcs.length === 0) return null
  return srcs[Math.floor(Math.random() * srcs.length)] ?? null
}

export function Hero({
  desktopVideoSrcs,
  mobileVideoSrcs,
  portfolioCount,
}: {
  desktopVideoSrcs: string[]
  mobileVideoSrcs: string[]
  portfolioCount?: number
}) {
  const { locale, t } = useI18n()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [isDesktop, setIsDesktop] = useState<boolean | null>(null)
  const [activeVideoSrc, setActiveVideoSrc] = useState<string | null>(null)

  useEffect(() => {
    const mediaQuery = window.matchMedia(DESKTOP_MEDIA_QUERY)
    const updateViewport = () => setIsDesktop(mediaQuery.matches)
    updateViewport()
    mediaQuery.addEventListener("change", updateViewport)
    return () => mediaQuery.removeEventListener("change", updateViewport)
  }, [])

  useEffect(() => {
    if (isDesktop === null) return
    const sources = isDesktop ? desktopVideoSrcs : mobileVideoSrcs
    setActiveVideoSrc(pickRandom(sources))
  }, [isDesktop, desktopVideoSrcs, mobileVideoSrcs])

  useEffect(() => {
    // Fallback: деякі браузери ігнорують autoplay до взаємодії
    const video = videoRef.current
    if (!video || !video.paused) return
    video.play().catch(() => {})
  }, [activeVideoSrc])

  return (
    <section
      className="relative flex items-center justify-center overflow-hidden"
      style={{ height: "100svh", transform: "translateZ(0)" }}
    >
      {/* Background poster + single viewport-appropriate video */}
      <div className="absolute inset-0" style={{ transform: "translateZ(0)" }}>
        <img
          src={HERO_POSTER}
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          className="h-full w-full object-cover"
        />
        {activeVideoSrc ? (
          <video
            key={activeVideoSrc}
            ref={videoRef}
            src={activeVideoSrc}
            poster={HERO_POSTER}
            autoPlay
            loop
            muted
            playsInline
            preload={isDesktop ? "metadata" : "none"}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : null}
      </div>

      {/* Gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-dark/40 via-dark/50 to-dark/80" />

      {/* Content */}
      <div className="relative z-10 px-6 text-center">
        <h1 className="mb-4 text-xs uppercase tracking-[0.4em] text-gray-light md:text-sm">
          {t.hero.subtitle}
        </h1>
        <p className="font-serif text-4xl font-light leading-tight text-cream md:text-6xl lg:text-7xl xl:text-8xl">
          <span className="text-balance">
            {t.hero.title1}
            <br />
            {t.hero.title2}
          </span>
        </p>
        <a
          href="#contact"
          className="group mt-10 inline-block border border-cream/30 px-10 py-4 text-xs uppercase tracking-[0.3em] text-cream transition-all duration-500 hover:border-wine hover:bg-wine"
        >
          {t.hero.cta}
        </a>
        <p className="mx-auto mt-8 max-w-sm text-[11px] leading-relaxed text-gray-mid/60">
          {formatHeroSeoText(locale, portfolioCount)}
        </p>
      </div>

      {/* Scroll Indicator */}
      <div className="absolute bottom-10 left-1/2 z-10 -translate-x-1/2">
        <a
          href="#portfolio"
          className="flex flex-col items-center gap-2 text-gray-mid transition-colors duration-300 hover:text-cream"
          aria-label="Scroll down"
        >
          <span className="text-[10px] uppercase tracking-[0.3em]">{t.hero.scroll}</span>
          <ChevronDown className="h-4 w-4 animate-bounce" />
        </a>
      </div>
    </section>
  )
}
