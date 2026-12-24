"use client"

import { useEffect, useRef, useState } from "react"
import type { KeyboardEvent } from "react"
import { differingGroups } from "@/lib/stage/rules"
import { PRESETS } from "@/lib/stage/presets"
import { StageUnsupportedError } from "@/lib/stage/types"
import type { GroupId, SceneState, StageEngine, StageView } from "@/lib/stage/types"
import styles from "./stage.module.css"

type Status = "loading" | "ready" | "unsupported" | "failed" | "lost"

const ORBIT_STEP = Math.PI / 24

/** Наскільки помітна різниця між кадрами, якщо група не збігається. */
const STILL_WEIGHT: Record<GroupId, number> = {
  light: 4,
  apparatus: 4,
  color: 3,
  backdrop: 2,
  prop: 2,
  haze: 1,
  shot: 1,
}

function findStill(scene: SceneState) {
  let best = PRESETS[0]
  let bestDistance = Infinity
  for (const preset of PRESETS) {
    let distance = 0
    for (const group of differingGroups(scene, preset.state)) distance += STILL_WEIGHT[group]
    if (distance < bestDistance) {
      best = preset
      bestDistance = distance
    }
  }
  return { id: best.id, exact: bestDistance === 0 }
}

const ORBIT_KEYS: Record<string, [azimuth: number, polar: number]> = {
  ArrowLeft: [-ORBIT_STEP, 0],
  ArrowRight: [ORBIT_STEP, 0],
  ArrowUp: [0, -ORBIT_STEP],
  ArrowDown: [0, ORBIT_STEP],
}

export function StageCanvas({
  scene,
  view,
  description,
}: {
  scene: SceneState
  view: StageView
  description: string
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<StageEngine | null>(null)
  const latestRef = useRef({ scene, view })
  const [status, setStatus] = useState<Status>("loading")
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    latestRef.current = { scene, view }
    engineRef.current?.setState(scene)
  }, [scene, view])

  useEffect(() => {
    engineRef.current?.setView(view)
  }, [view])

  useEffect(() => {
    let cancelled = false
    let raf = 0
    let canvas: HTMLCanvasElement | null = null

    const stop = () => {
      cancelAnimationFrame(raf)
      engineRef.current?.dispose()
      engineRef.current = null
      canvas?.remove()
    }

    import("@/lib/stage/scene").then(
      ({ createStageEngine }) => {
        if (cancelled || !hostRef.current) return
        // Нове полотно на кожен запуск: на старому контекст після dispose вже не відновити.
        canvas = document.createElement("canvas")
        hostRef.current.append(canvas)
        engineRef.current = createStageEngine({
          canvas,
          state: latestRef.current.scene,
          view: latestRef.current.view,
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onLost: () => {
            stop()
            setStatus("lost")
          },
          onLoadFailed: () => {
            stop()
            setStatus("failed")
          },
        })
        raf = requestAnimationFrame(() => {
          raf = requestAnimationFrame(() => setStatus("ready"))
        })
      },
    ).catch((error: unknown) => {
      if (cancelled) return
      stop()
      setStatus(error instanceof StageUnsupportedError ? "unsupported" : "failed")
    })

    return () => {
      cancelled = true
      stop()
    }
  }, [attempt])

  const running = status === "ready"
  const broken = status !== "loading" && status !== "ready"
  const orbiting = running && view === "studio"
  const still = findStill(scene)

  const handleKeyDown = (event: KeyboardEvent) => {
    const step = ORBIT_KEYS[event.key]
    if (!step) return
    event.preventDefault()
    engineRef.current?.orbitBy(step[0], step[1])
  }

  return (
    <>
      <div className={styles.frame} aria-busy={status === "loading"}>
        {/* Лишається під полотном: рушій прозорий, поки довантажує фігуру. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/images/stage/preset-${still.id}.webp`}
          alt=""
          width={360}
          height={640}
          fetchPriority="high"
          className={`absolute inset-0 h-full w-full object-cover ${broken ? "opacity-30" : still.exact ? "" : "opacity-50"}`}
        />
        <div
          ref={hostRef}
          className={`${styles.canvas} absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none ${running ? "opacity-100" : "opacity-0"} ${orbiting ? "cursor-grab active:cursor-grabbing" : ""}`}
          {...(orbiting
            ? {
                role: "application",
                tabIndex: 0,
                "aria-label": `Студія, загальний план. Обертайте стрілками. ${description}`,
                onKeyDown: handleKeyDown,
              }
            : { role: "img", "aria-label": description })}
        />
      </div>

      {(broken || (status === "loading" && view === "studio")) && (
        <div className={`${styles.overlay} flex items-center justify-center px-6`}>
          <div role="status" className="pointer-events-auto max-w-[17rem] text-center text-[15px] leading-relaxed text-cream">
            {status === "loading" && "Студія завантажується…"}
            {status === "unsupported" &&
              "Цей браузер не показує 3D. Обирайте далі: замовлення складеться й без картинки."}
            {status === "failed" &&
              "3D не завантажилось. Замовлення складеться й без картинки. Якщо оновити сторінку, сцена лишиться, а форму доведеться заповнити знову."}
            {status === "lost" && "Браузер зупинив 3D. Усе, що ви обрали, на місці."}
            {(status === "lost" || status === "failed") && (
              <button
                type="button"
                onClick={() => {
                  // Збирач запам'ятовує невдале завантаження файлу: без перезавантаження повтор не допоможе.
                  if (status === "failed") {
                    window.location.reload()
                    return
                  }
                  setStatus("loading")
                  setAttempt((value) => value + 1)
                }}
                className="mx-auto mt-3 block min-h-11 border-b border-wine px-2 text-cream"
              >
                {status === "failed" ? "Оновити сторінку" : "Увімкнути знову"}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  )
}
