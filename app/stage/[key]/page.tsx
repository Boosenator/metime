import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { StageBuilder } from "@/components/stage/stage-builder"
import { SITE_NAME } from "@/lib/seo"
import { isStageKeyValid } from "@/lib/stage/access"
import { kyivToday } from "@/lib/stage/message"
import { decodeScene } from "@/lib/stage/url-state"

export const dynamic = "force-dynamic"

interface StagePageProps {
  params: Promise<{ key: string }>
  searchParams: Promise<{ s?: string | string[] }>
}

const TITLE = "Зберіть свою сцену"
const DESCRIPTION = "Світло, тло і снаряд для вашого танцювального відео."

export async function generateMetadata({ params }: StagePageProps): Promise<Metadata> {
  const { key } = await params
  const hidden: Metadata = {
    robots: {
      index: false,
      follow: false,
      googleBot: {
        index: false,
        follow: false,
      },
    },
    referrer: "no-referrer",
    // Без цього сторінка успадкує canonical і картку головної.
    alternates: {},
  }
  if (!isStageKeyValid(key)) return hidden

  return {
    ...hidden,
    title: TITLE,
    description: DESCRIPTION,
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: TITLE,
      description: DESCRIPTION,
      images: [{ url: "/images/stage/preset-rays.webp", width: 360, height: 640 }],
    },
    twitter: { card: "summary", title: TITLE, description: DESCRIPTION },
  }
}

export default async function StagePage({ params, searchParams }: StagePageProps) {
  const { key } = await params
  if (!isStageKeyValid(key)) notFound()

  const { s } = await searchParams
  return <StageBuilder initialScene={decodeScene(s)} today={kyivToday()} />
}
