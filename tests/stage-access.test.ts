import { describe, expect, it } from "vitest"
import { isStageKeyValid } from "../lib/stage/access"

describe("isStageKeyValid", () => {
  it("пускає лише з точним ключем", () => {
    const env = { STAGE_BUILDER_KEY: "s3cret", NODE_ENV: "production" }
    expect(isStageKeyValid("s3cret", env)).toBe(true)
    for (const key of ["", "s3cre", "s3cret ", "S3CRET", "demo"]) expect(isStageKeyValid(key, env)).toBe(false)
  })

  it("demo працює лише в development без змінної", () => {
    expect(isStageKeyValid("demo", { NODE_ENV: "development" })).toBe(true)
    expect(isStageKeyValid("інше", { NODE_ENV: "development" })).toBe(false)
    expect(isStageKeyValid("demo", { NODE_ENV: "production" })).toBe(false)
    expect(isStageKeyValid("demo", {})).toBe(false)
    expect(isStageKeyValid("demo", { NODE_ENV: "development", STAGE_BUILDER_KEY: "s3cret" })).toBe(false)
  })

  it("порожня змінна закриває доступ", () => {
    for (const STAGE_BUILDER_KEY of ["", "  "]) {
      for (const key of ["", "  ", "demo"]) {
        expect(isStageKeyValid(key, { STAGE_BUILDER_KEY, NODE_ENV: "development" })).toBe(false)
      }
    }
  })
})
