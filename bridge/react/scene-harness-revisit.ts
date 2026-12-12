import { useCallback, useState } from 'react'

import { HARNESS_FIXTURES, type HarnessScene } from './harness-fixtures'
import type { MemoryInfoRenderer } from './renderer-memory-attributes'

/** A harness run that draws the `first` fixture, then the `other`, then the `first` again. */
export interface HarnessRevisit {
  first: HarnessScene
  other: HarnessScene
}

function isHarnessScene(name: string | null): name is HarnessScene {
  return name !== null && Object.hasOwn(HARNESS_FIXTURES, name)
}

/** Reads `scene` and `revisit` from the harness query; null with no valid `revisit`. */
export function harnessRevisit(params: URLSearchParams): HarnessRevisit | null {
  const first = params.get('scene')
  const other = params.get('revisit')
  if (!isHarnessScene(first) || !isHarnessScene(other) || first === other) return null
  return { first, other }
}

type RevisitStep = 'first' | 'other' | 'back'

const MEMORY_FIRST_ATTRIBUTE = 'data-harness-memory-first'
const MEMORY_AFTER_ATTRIBUTE = 'data-harness-memory-after'

function memoryText(renderer: MemoryInfoRenderer): string {
  const { geometries, textures } = renderer.info.memory
  return `${geometries}/${textures}`
}

/** Reports a drawn ready frame; true once the harness has nothing left to draw. */
export type ReadyFrameReport = (renderer: MemoryInfoRenderer) => boolean

/** The fixture a revisit run draws now, its memory attributes, and the step after a ready frame. */
export interface HarnessRevisitRun {
  shownScene: HarnessScene
  memoryProps: Record<string, string>
  /** Moves the run on after a drawn ready frame. */
  advance: ReadyFrameReport
}

// Without a revisit the run shows `scene`; with one it shows the revisit's own fixtures, so the
// first and back steps cannot draw a fixture other than `revisit.first`.
function shownSceneAt(
  scene: HarnessScene,
  revisit: HarnessRevisit | undefined,
  step: RevisitStep,
): HarnessScene {
  if (revisit === undefined) return scene
  return step === 'other' ? revisit.other : revisit.first
}

/**
 * Runs a revisit: the renderer's memory counters are read at the first fixture's ready frame,
 * then the other fixture is drawn, then the first again, and the counters are read once more.
 * Without a revisit the run shows `scene` and its first ready frame ends the run.
 */
export function useHarnessRevisitRun(
  scene: HarnessScene,
  revisit: HarnessRevisit | undefined,
): HarnessRevisitRun {
  const [step, setStep] = useState<RevisitStep>('first')
  const [memoryProps, setMemoryProps] = useState<Record<string, string>>({})
  const advance = useCallback(
    (renderer: MemoryInfoRenderer) => {
      if (revisit === undefined) return true
      if (step === 'back') {
        const after = memoryText(renderer)
        setMemoryProps((props) => ({ ...props, [MEMORY_AFTER_ATTRIBUTE]: after }))
        return true
      }
      if (step === 'first') setMemoryProps({ [MEMORY_FIRST_ATTRIBUTE]: memoryText(renderer) })
      setStep(step === 'first' ? 'other' : 'back')
      return false
    },
    [revisit, step],
  )
  return { shownScene: shownSceneAt(scene, revisit, step), memoryProps, advance }
}
