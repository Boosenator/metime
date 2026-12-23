"use client"

import { Check, Lock, LockOpen } from "lucide-react"
import { GROUPS, availableOptions } from "@/lib/stage/catalog"
import type { StageGroup } from "@/lib/stage/catalog"
import { availablePresets } from "@/lib/stage/presets"
import type { StagePreset } from "@/lib/stage/presets"
import { differingGroups } from "@/lib/stage/rules"
import type { GroupId, SceneState } from "@/lib/stage/types"
import styles from "./stage.module.css"

function Sample({
  src,
  label,
  chosen,
  portrait,
  lazy,
  onChoose,
}: {
  src: string
  label: string
  chosen: boolean
  portrait?: boolean
  lazy?: boolean
  onChoose: () => void
}) {
  return (
    <button type="button" aria-pressed={chosen} onClick={onChoose} className="group block w-full text-left">
      <span
        className={`relative block overflow-hidden bg-dark-card ${portrait ? "aspect-[9/16]" : "aspect-square"}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          width={portrait ? 360 : 240}
          height={portrait ? 640 : 240}
          loading={lazy ? "lazy" : undefined}
          decoding="async"
          className="h-full w-full object-cover"
        />
        {chosen && (
          <span className="absolute bottom-0 right-0 flex h-6 w-6 items-center justify-center bg-wine text-cream">
            <Check className="h-4 w-4" aria-hidden />
          </span>
        )}
      </span>
      <span
        className={`block border-t-2 pt-2 text-[13px] leading-snug transition-colors duration-300 ${chosen ? "border-wine text-cream" : "border-transparent text-gray-light group-hover:text-cream"}`}
      >
        {label}
      </span>
    </button>
  )
}

export function PresetStrip({
  scene,
  onChoose,
}: {
  scene: SceneState
  onChoose: (preset: StagePreset) => void
}) {
  return (
    <section aria-label="Готові сцени" className="-mx-6 lg:mx-0">
      <ul className={`${styles.strip} flex snap-x scroll-px-6 gap-3 overflow-x-auto px-6 py-1 lg:grid lg:grid-cols-8 lg:px-0`}>
        {availablePresets().map((preset) => (
          <li key={preset.id} className="w-[5.5rem] shrink-0 snap-start lg:w-auto">
            <Sample
              src={`/images/stage/preset-${preset.id}.webp`}
              label={preset.title}
              chosen={differingGroups(scene, preset.state).length === 0}
              portrait
              onChoose={() => onChoose(preset)}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

function OptionGroup({
  group,
  value,
  locked,
  onChoose,
  onToggleLock,
}: {
  group: StageGroup
  value: string
  locked: boolean
  onChoose: (value: string) => void
  onToggleLock: () => void
}) {
  const headingId = `stage-group-${group.id}`
  const LockIcon = locked ? Lock : LockOpen

  return (
    <section
      role="group"
      aria-labelledby={headingId}
      className="border-t border-white/10 py-6 lg:grid lg:grid-cols-[9.5rem_minmax(0,1fr)] lg:gap-x-6 lg:py-7"
    >
      <div className="mb-3 flex items-center justify-between gap-4 lg:mb-0 lg:flex-col lg:items-start lg:justify-start lg:gap-1">
        <h3 id={headingId} className="font-serif text-2xl font-light leading-tight text-cream">
          {group.title}
        </h3>
        <button
          type="button"
          aria-pressed={locked}
          aria-label={`Закріпити групу «${group.title}»`}
          onClick={onToggleLock}
          className={`-mr-1 flex min-h-11 items-center gap-2 px-1 text-[13px] transition-colors duration-300 lg:-ml-1 lg:mr-0 ${locked ? "text-cream" : "text-gray-light hover:text-cream"}`}
        >
          <span className={`flex h-7 w-7 items-center justify-center ${locked ? "bg-wine" : ""}`}>
            <LockIcon className="h-4 w-4" aria-hidden />
          </span>
          {locked ? "Закріплено" : "Закріпити"}
        </button>
      </div>
      <ul className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-5">
        {availableOptions(group.id).map((option) => (
          <li key={option.id}>
            <Sample
              src={`/images/stage/option-${group.id}-${option.id}.webp`}
              label={option.label}
              chosen={option.id === value}
              lazy
              onChoose={() => onChoose(option.id)}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}

export function OptionGroups({
  scene,
  locked,
  onChoose,
  onToggleLock,
}: {
  scene: SceneState
  locked: GroupId[]
  onChoose: (group: GroupId, value: string) => void
  onToggleLock: (group: GroupId) => void
}) {
  return (
    <section aria-labelledby="stage-details" className="mt-14 lg:mt-20">
      <h2 id="stage-details" className="font-serif text-3xl font-light text-cream lg:text-4xl">
        Або змініть деталі
      </h2>
      <p className="mb-7 mt-3 max-w-md text-[15px] leading-relaxed text-gray-light">
        Замочок береже те, що вам подобається: «Здивуй мене» цього не чіпатиме.
      </p>
      {GROUPS.map((group) => (
        <OptionGroup
          key={group.id}
          group={group}
          value={scene[group.id]}
          locked={locked.includes(group.id)}
          onChoose={(value) => onChoose(group.id, value)}
          onToggleLock={() => onToggleLock(group.id)}
        />
      ))}
    </section>
  )
}
