import { createHash, timingSafeEqual } from "node:crypto"

const DEV_KEY = "demo"

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest()
}

/** Лише для сервера. Без змінної сторінка закрита; у development без змінної працює ключ «demo». */
export function isStageKeyValid(
  key: string,
  env: { STAGE_BUILDER_KEY?: string; NODE_ENV?: string } = process.env,
): boolean {
  const expected = env.STAGE_BUILDER_KEY ?? (env.NODE_ENV === "development" ? DEV_KEY : "")
  if (!expected.trim()) return false
  // Хеші однакової довжини: порівняння не видає ні вмісту, ні довжини ключа.
  return timingSafeEqual(digest(key), digest(expected))
}
