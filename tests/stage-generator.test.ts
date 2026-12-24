import { afterEach, describe, expect, it } from "vitest"
import { GROUPS, getOption } from "../lib/stage/catalog"
import { generateScene } from "../lib/stage/generator"
import { DEFAULT_PRESET } from "../lib/stage/presets"
import { differingGroups, isValidScene } from "../lib/stage/rules"
import type { SceneState } from "../lib/stage/types"

const START = DEFAULT_PRESET.state

function run(count: number, locks: Partial<SceneState> = {}, start = START): SceneState[] {
  const history = [start]
  for (let seed = 0; seed < count; seed++) history.push(generateScene({ seed, history, locks }).state)
  return history
}

afterEach(() => {
  for (const group of GROUPS) for (const option of group.options) option.available = true
})

describe("generateScene", () => {
  it("2000 seed поспіль: дозволені, різні сцени, реквізит приблизно в кожній четвертій", () => {
    const history = run(2000)
    let withProp = 0
    for (let index = 1; index < history.length; index++) {
      const scene = history[index]
      expect(isValidScene(scene)).toBe(true)
      expect(scene.backdrop === "red" && scene.color === "blue").toBe(false)
      expect(differingGroups(scene, history[index - 1]).length).toBeGreaterThanOrEqual(2)
      expect(history.slice(Math.max(0, index - 5), index)).not.toContainEqual(scene)
      if (scene.prop !== "none") withProp++
    }
    expect(withProp / 2000).toBeGreaterThan(0.2)
    expect(withProp / 2000).toBeLessThan(0.3)
  })

  it("однакові аргументи дають однакову сцену й не змінюють історію", () => {
    const history = Object.freeze([START]) as SceneState[]
    const input = { seed: 42, history, locks: { apparatus: "ring" as const } }
    expect(generateScene(input)).toEqual(generateScene(input))
  })

  it("працює без історії", () => {
    const { state, title } = generateScene({ seed: 7, history: [], locks: {} })
    expect(isValidScene(state)).toBe(true)
    expect(title).not.toBe("")
  })

  it("кожну опцію можна закріпити, і цілі різноманіття зберігаються", () => {
    for (const group of GROUPS) {
      for (const option of group.options) {
        const locks = { [group.id]: option.id } as Partial<SceneState>
        const history = run(40, locks)
        for (let index = 1; index < history.length; index++) {
          expect(history[index][group.id]).toBe(option.id)
          expect(isValidScene(history[index])).toBe(true)
          expect(differingGroups(history[index], history[index - 1]).length).toBeGreaterThanOrEqual(2)
          expect(history.slice(Math.max(0, index - 5), index)).not.toContainEqual(history[index])
        }
      }
    }
  })

  it("закріплена червона завіса не отримує синього світла", () => {
    for (const scene of run(300, { backdrop: "red" })) expect(scene.color).not.toBe("blue")
  })

  it("поважає закріплене поєднання, якого немає в жодній ідеї", () => {
    const locks = { backdrop: "red", light: "branches", color: "blue", apparatus: "silks" } as const
    for (const scene of run(20, locks).slice(1)) {
      expect(scene).toMatchObject(locks)
      expect(isValidScene(scene)).toBe(true)
    }
  })

  it("з двома вільними варіантами все одно міняє сцену", () => {
    const { shot: _, ...locks } = START
    const history = run(6, locks)
    for (let index = 1; index < history.length; index++) {
      expect(history[index]).toMatchObject(locks)
      expect(history[index].shot).not.toBe(history[index - 1].shot)
    }
  })

  it("коли закріплено все, повертає ту саму сцену", () => {
    expect(generateScene({ seed: 1, history: [START], locks: START }).state).toEqual(START)
  })

  it("суперечливе закріплення дає дозволену сцену", () => {
    const { state } = generateScene({ seed: 1, history: [START], locks: { light: "rays", haze: "none" } })
    expect(isValidScene(state)).toBe(true)
  })

  it("ніколи не бере недоступного, навіть закріпленого", () => {
    getOption("apparatus", "silks")!.available = false
    getOption("light", "rays")!.available = false
    for (const scene of run(300, { apparatus: "silks" }).slice(1)) {
      expect(isValidScene(scene)).toBe(true)
      expect(scene.apparatus).not.toBe("silks")
      expect(scene.light).not.toBe("rays")
    }
  })
})
