import { afterEach, describe, expect, it } from "vitest"
import { GROUPS, availableOptions, getOption } from "../lib/stage/catalog"
import { DEFAULT_PRESET, PRESETS, availablePresets } from "../lib/stage/presets"
import { applyChoice, differingGroups, isValidScene, normalizeScene } from "../lib/stage/rules"
import type { GroupId, SceneState } from "../lib/stage/types"

const RAYS = DEFAULT_PRESET.state

function disable(group: GroupId, ...ids: string[]) {
  for (const id of ids) getOption(group, id)!.available = false
}

afterEach(() => {
  for (const group of GROUPS) for (const option of group.options) option.available = true
})

describe("presets", () => {
  it.each(PRESETS)("$id проходить правила", ({ state }) => {
    expect(isValidScene(state)).toBe(true)
    expect(normalizeScene(state)).toEqual(state)
  })

  it("ховає пресет, для якого в студії бракує опції", () => {
    disable("backdrop", "red")
    expect(availablePresets().map((preset) => preset.id)).not.toContain("cabaret")
    expect(availablePresets()).toHaveLength(PRESETS.length - 1)
  })
})

describe("applyChoice", () => {
  it("додає легкий серпанок до променів і пояснює це", () => {
    const dry: SceneState = { ...RAYS, light: "branches", haze: "none" }
    const result = applyChoice(dry, "light", "rays")
    expect(result.state).toEqual({ ...dry, light: "rays", haze: "light" })
    expect(result.notes).toEqual(["Додали легкий серпанок, без нього променів не видно"])
  })

  it("не чіпає густий серпанок, коли обрано промені", () => {
    const result = applyChoice({ ...RAYS, light: "rim", haze: "dense" }, "light", "rays")
    expect(result.state.haze).toBe("dense")
    expect(result.notes).toEqual([])
  })

  it("міняє промені на інше світло, коли серпанок прибрали", () => {
    const result = applyChoice(RAYS, "haze", "none")
    expect(result.state.haze).toBe("none")
    expect(result.state.light).not.toBe("rays")
    expect(result.notes).toHaveLength(1)
  })

  it("пояснює, що завіса розсунулася під промені, лише один раз", () => {
    const parted = applyChoice(RAYS, "backdrop", "red")
    expect(parted.notes).toHaveLength(1)
    expect(applyChoice(parted.state, "color", "red").notes).toEqual([])
  })

  it("з кожної сцени будь-який доступний вибір виконується і дає дозволену сцену", () => {
    for (const { state } of PRESETS) {
      for (const group of GROUPS) {
        for (const option of group.options) {
          const next = applyChoice(state, group.id, option.id).state
          expect(next[group.id]).toBe(option.id)
          expect(isValidScene(next)).toBe(true)
        }
      }
    }
  })

  it("відхиляє недоступну опцію з поясненням", () => {
    disable("apparatus", "silks")
    const result = applyChoice(RAYS, "apparatus", "silks")
    expect(result.state).toEqual(RAYS)
    expect(result.notes).toHaveLength(1)
  })

  it("без генератора серпанку не вмикає промені", () => {
    disable("haze", "light", "dense")
    const result = applyChoice({ ...RAYS, light: "rim", haze: "none" }, "light", "rays")
    expect(isValidScene(result.state)).toBe(true)
    expect(result.notes).toHaveLength(1)
  })
})

describe("normalizeScene", () => {
  it("замінює недоступні опції, решту лишає", () => {
    disable("backdrop", "red")
    const scene: SceneState = { ...RAYS, backdrop: "red", light: "top" }
    expect(isValidScene(scene)).toBe(false)
    const fixed = normalizeScene(scene)
    expect(isValidScene(fixed)).toBe(true)
    expect(differingGroups(scene, fixed)).toEqual(["backdrop"])
    expect(availableOptions("backdrop").map((option) => option.id)).not.toContain("red")
  })

  it("бере густий серпанок для променів, коли легкого немає", () => {
    disable("haze", "light")
    expect(normalizeScene(RAYS)).toEqual({ ...RAYS, haze: "dense" })
  })

  it("міняє світло, коли серпанку немає зовсім", () => {
    disable("haze", "light", "dense")
    expect(isValidScene(normalizeScene(RAYS))).toBe(true)
  })
})
