import { existsSync, mkdirSync, readFileSync } from "fs"
import { readFile, unlink, writeFile } from "fs/promises"
import { join } from "path"
import { del, list, put } from "@vercel/blob"
import { arrangeByColor } from "./arrange-by-color"
import type { GridConfig, HeroVideoConfig, LayoutData, PhotoMeta, VideoMeta } from "./types"

const PORTFOLIO_DIR = join(process.cwd(), "data", "portfolio")
const PHOTOS_DIR = join(process.cwd(), "public", "images", "portfolio")
const VIDEOS_DIR = join(process.cwd(), "public", "videos", "portfolio")
const PHOTOS_JSON = join(PORTFOLIO_DIR, "photos.json")
const VIDEOS_JSON = join(PORTFOLIO_DIR, "videos.json")
const HERO_VIDEOS_JSON = join(PORTFOLIO_DIR, "hero-videos.json")
const LAYOUT_JSON = join(PORTFOLIO_DIR, "layout.json")

const BLOB_PHOTOS_JSON = "portfolio/photos.json"
const BLOB_VIDEOS_JSON = "portfolio/videos.json"
const BLOB_HERO_VIDEOS_JSON = "portfolio/hero-videos.json"
const BLOB_LAYOUT_JSON = "portfolio/layout.json"
const BLOB_IMAGE_PREFIX = "portfolio/images"
const BLOB_VIDEO_PREFIX = "portfolio/videos"

const DEFAULT_GRID: GridConfig = { cols: 12, rows: 24 }
const DEFAULT_HERO_VIDEOS: HeroVideoConfig = {
  desktopVideoIds: [],
  mobileVideoIds: [],
}

function uniqueStrings(values: unknown): string[] {
  if (!Array.isArray(values)) return []
  return Array.from(new Set(values.filter((value): value is string => typeof value === "string" && value.length > 0)))
}

function normalizeHeroVideos(config: Partial<HeroVideoConfig> | null | undefined): HeroVideoConfig {
  const desktopVideoIds = uniqueStrings(config?.desktopVideoIds)
  const mobileVideoIds = uniqueStrings(config?.mobileVideoIds)

  if (typeof config?.desktopVideoId === "string" && config.desktopVideoId.length > 0) {
    desktopVideoIds.unshift(config.desktopVideoId)
  }
  if (typeof config?.mobileVideoId === "string" && config.mobileVideoId.length > 0) {
    mobileVideoIds.unshift(config.mobileVideoId)
  }

  return {
    desktopVideoIds: Array.from(new Set(desktopVideoIds)),
    mobileVideoIds: Array.from(new Set(mobileVideoIds)),
  }
}

export type ReadStorageOptions = {
  fresh?: boolean
}

const PUBLIC_REVALIDATE_SECONDS = 3600

function useBlobStorage() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN)
}

async function readBlobJson<T>(pathname: string, options?: ReadStorageOptions): Promise<T | null> {
  try {
    const { blobs } = await list({ prefix: pathname })
    const blob = blobs.find((b) => b.pathname === pathname)
    if (!blob) return null
    const fetchInit: RequestInit & { next?: { revalidate?: number } } = options?.fresh
      ? { cache: "no-store" }
      : { next: { revalidate: PUBLIC_REVALIDATE_SECONDS } }
    const res = await fetch(blob.url, fetchInit)
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

async function writeBlobJson(pathname: string, data: unknown) {
  await put(pathname, JSON.stringify(data, null, 2), {
    access: "public",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json; charset=utf-8",
  })
}

function readLocalJson<T>(path: string): T | null {
  if (!existsSync(path)) return null
  try {
    return JSON.parse(readFileSync(path, "utf8")) as T
  } catch {
    return null
  }
}

function ensureLocalDirs() {
  mkdirSync(PORTFOLIO_DIR, { recursive: true })
  mkdirSync(PHOTOS_DIR, { recursive: true })
  mkdirSync(VIDEOS_DIR, { recursive: true })
}

function mergePhotoRecords(blobPhotos: PhotoMeta[], localPhotos: PhotoMeta[]) {
  const localById = new Map(localPhotos.map((photo) => [photo.id, photo]))
  const localByFilename = new Map(localPhotos.map((photo) => [photo.filename, photo]))

  return blobPhotos.map((photo) => {
    const fallback = localById.get(photo.id) ?? localByFilename.get(photo.filename)
    if (!fallback) return photo

    return {
      ...fallback,
      ...photo,
      src: photo.src || fallback.src,
    }
  })
}

function mergeVideoRecords(blobVideos: VideoMeta[], localVideos: VideoMeta[]) {
  const localById = new Map(localVideos.map((video) => [video.id, video]))
  const localByFilename = new Map(localVideos.map((video) => [video.filename, video]))

  return blobVideos.map((video) => {
    const fallback = localById.get(video.id) ?? localByFilename.get(video.filename)
    if (!fallback) return video

    return {
      ...fallback,
      ...video,
      src: video.src || fallback.src,
    }
  })
}

export async function readPhotos(options?: ReadStorageOptions): Promise<PhotoMeta[]> {
  const localPhotos = readLocalJson<PhotoMeta[]>(PHOTOS_JSON) ?? []

  if (useBlobStorage()) {
    const photos = await readBlobJson<PhotoMeta[]>(BLOB_PHOTOS_JSON, options)
    if (photos) return mergePhotoRecords(photos, localPhotos)
  }

  return localPhotos
}

export async function readVideos(options?: ReadStorageOptions): Promise<VideoMeta[]> {
  const localVideos = readLocalJson<VideoMeta[]>(VIDEOS_JSON) ?? []

  if (useBlobStorage()) {
    const videos = await readBlobJson<VideoMeta[]>(BLOB_VIDEOS_JSON, options)
    if (videos) return mergeVideoRecords(videos, localVideos)
  }

  return localVideos
}

export async function readHeroVideos(options?: ReadStorageOptions): Promise<HeroVideoConfig> {
  const localHeroVideos = readLocalJson<HeroVideoConfig>(HERO_VIDEOS_JSON)

  if (useBlobStorage()) {
    const heroVideos = await readBlobJson<HeroVideoConfig>(BLOB_HERO_VIDEOS_JSON, options)
    if (heroVideos) {
      return normalizeHeroVideos(heroVideos)
    }
  }

  return localHeroVideos ? normalizeHeroVideos(localHeroVideos) : DEFAULT_HERO_VIDEOS
}

export async function readLayout(photos: PhotoMeta[], options?: ReadStorageOptions): Promise<LayoutData> {
  if (useBlobStorage()) {
    const layout = await readBlobJson<LayoutData>(BLOB_LAYOUT_JSON, options)
    if (
      layout &&
      typeof layout.grid?.cols === "number" &&
      typeof layout.grid?.rows === "number" &&
      Array.isArray(layout.cells)
    ) {
      return layout
    }
  }

  const localLayout = readLocalJson<LayoutData>(LAYOUT_JSON)
  if (
    localLayout &&
    typeof localLayout.grid?.cols === "number" &&
    typeof localLayout.grid?.rows === "number" &&
    Array.isArray(localLayout.cells)
  ) {
    return localLayout
  }

  return {
    grid: DEFAULT_GRID,
    cells: arrangeByColor(photos.filter((photo) => !photo.excluded), DEFAULT_GRID),
    version: 1,
    updatedAt: new Date().toISOString(),
  }
}

export async function readPortfolioData(
  options?: ReadStorageOptions
): Promise<{ photos: PhotoMeta[]; videos: VideoMeta[]; heroVideos: HeroVideoConfig; layout: LayoutData }> {
  const [photos, videos, heroVideos] = await Promise.all([
    readPhotos(options),
    readVideos(options),
    readHeroVideos(options),
  ])
  const layout = await readLayout(photos, options)
  return { photos, videos, heroVideos, layout }
}

export async function saveLayoutData(layout: LayoutData) {
  if (useBlobStorage()) {
    await writeBlobJson(BLOB_LAYOUT_JSON, layout)
    return
  }

  ensureLocalDirs()
  await writeFile(LAYOUT_JSON, JSON.stringify(layout, null, 2), "utf8")
}

export async function savePhotosData(photos: PhotoMeta[]) {
  if (useBlobStorage()) {
    await writeBlobJson(BLOB_PHOTOS_JSON, photos)
    return
  }

  ensureLocalDirs()
  await writeFile(PHOTOS_JSON, JSON.stringify(photos, null, 2), "utf8")
}

export async function saveVideosData(videos: VideoMeta[]) {
  if (useBlobStorage()) {
    await writeBlobJson(BLOB_VIDEOS_JSON, videos)
    return
  }

  ensureLocalDirs()
  await writeFile(VIDEOS_JSON, JSON.stringify(videos, null, 2), "utf8")
}

export async function saveHeroVideosData(heroVideos: HeroVideoConfig) {
  const normalized = normalizeHeroVideos(heroVideos)

  if (useBlobStorage()) {
    await writeBlobJson(BLOB_HERO_VIDEOS_JSON, normalized)
    return
  }

  ensureLocalDirs()
  await writeFile(HERO_VIDEOS_JSON, JSON.stringify(normalized, null, 2), "utf8")
}

export async function savePortfolioImage(filename: string, buffer: Buffer, contentType?: string) {
  if (useBlobStorage()) {
    const uploaded = await put(`${BLOB_IMAGE_PREFIX}/${filename}`, buffer, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: contentType || undefined,
    })
    return uploaded.url
  }

  ensureLocalDirs()
  const destPath = join(PHOTOS_DIR, filename)
  if (!existsSync(destPath)) {
    await writeFile(destPath, buffer)
  }
  return null
}

export async function savePortfolioVideo(filename: string, buffer: Buffer, contentType?: string) {
  if (useBlobStorage()) {
    const uploaded = await put(`${BLOB_VIDEO_PREFIX}/${filename}`, buffer, {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: contentType || undefined,
    })
    return uploaded.url
  }

  ensureLocalDirs()
  const destPath = join(VIDEOS_DIR, filename)
  if (!existsSync(destPath)) {
    await writeFile(destPath, buffer)
  }
  return null
}

export async function readLocalPhotoBuffer(filename: string) {
  const localPath = join(PHOTOS_DIR, filename)
  if (!existsSync(localPath)) return null
  return readFile(localPath)
}

export async function deletePortfolioImage(photo: Pick<PhotoMeta, "filename" | "src">) {
  if (useBlobStorage()) {
    await del(photo.src || `${BLOB_IMAGE_PREFIX}/${photo.filename}`)
    return
  }

  const localPath = join(PHOTOS_DIR, photo.filename)
  if (!existsSync(localPath)) return
  await unlink(localPath)
}

export async function deletePortfolioVideo(video: Pick<VideoMeta, "filename" | "src">) {
  if (useBlobStorage()) {
    await del(video.src || `${BLOB_VIDEO_PREFIX}/${video.filename}`)
    return
  }

  const localPath = join(VIDEOS_DIR, video.filename)
  if (!existsSync(localPath)) return
  await unlink(localPath)
}
