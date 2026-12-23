import { afterEach, describe, expect, it } from "vitest"
import { getOption } from "../lib/stage/catalog"
import { generateScene } from "../lib/stage/generator"
import { DEFAULT_PRESET, PRESETS } from "../lib/stage/presets"
import { decodeScene, encodeScene } from "../lib/stage/url-state"

const GOOD = encodeScene(PRESETS[3].state)

afterEach(() => {
  getOption("backdrop", "red")!.available = true
})

describe("url-state", () => {
  it("читає сцену назад без втрат і без екранування в URL", () => {
    const generated = Array.from({ length: 200 }, (_, seed) => generateScene({ seed, history: [], locks: {} }).state)
    for (const state of [...PRESETS.map((preset) => preset.state), ...generated]) {
      const raw = encodeScene(state)
      expect(encodeURIComponent(raw)).toBe(raw)
      expect(decodeScene(raw)).toEqual(state)
    }
  })

  it("версія 1 лишається читабельною для вже надісланих посилань", () => {
    expect(decodeScene("1.ring.black.rim.blue.dense.none.close")).toEqual({
      apparatus: "ring",
      backdrop: "black",
      light: "rim",
      color: "blue",
      haze: "dense",
      prop: "none",
      shot: "close",
    })
  })

  it.each([
    undefined,
    null,
    "",
    "1",
    ".......",
    "%E0%A4%A",
    "<script>",
    GOOD.slice(0, -3),
    `${GOOD}.full`,
    GOOD.replace(/^1/, "2"),
    GOOD.replace("pole", "constructor"),
    GOOD.replace("pole", "POLE"),
    [],
  ])("зіпсоване %j відкриває «Промені»", (raw) => {
    expect(decodeScene(raw)).toEqual(DEFAULT_PRESET.state)
  })

  it("з повтореного параметра бере перший", () => {
    expect(decodeScene([GOOD, "x"])).toEqual(PRESETS[3].state)
  })

  it("доповнює промені серпанком", () => {
    expect(decodeScene("1.pole.metal.rays.white.none.none.full")).toMatchObject({
      backdrop: "metal",
      light: "rays",
      haze: "light",
    })
  })

  it("замінює опцію, якої вже немає в студії", () => {
    getOption("backdrop", "red")!.available = false
    expect(decodeScene(GOOD)).toEqual({ ...PRESETS[3].state, backdrop: "black" })
  })
})
