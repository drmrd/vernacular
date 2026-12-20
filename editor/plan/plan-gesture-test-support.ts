import type { Point } from '../../core'
import {
  IDLE_GESTURE,
  stepGesture,
  type GestureState,
  type PlanGestureInput,
  type PointerFacts,
} from './plan-gesture'

export const PRIMARY = 0

/** A pointer fact at a canvas position, with the plan point two millimeters to each pixel. */
export function facts(
  phase: PointerFacts['phase'],
  canvasX: number,
  overrides: Partial<PointerFacts> = {},
): PointerFacts {
  const canvasY = overrides.canvas?.y ?? 0
  return {
    phase,
    pointerId: 1,
    button: PRIMARY,
    pointerType: 'mouse',
    canvas: { x: canvasX, y: canvasY },
    at: planPointOf(canvasX, canvasY),
    ...overrides,
  }
}

export function planPointOf(canvasX: number, canvasY: number): Point {
  return { x: canvasX * 2, y: -canvasY * 2 }
}

/** Feeds the facts to the recognizer in order, and gives the inputs of each fact and the last state. */
export function run(
  all: readonly PointerFacts[],
  from: GestureState = IDLE_GESTURE,
): { readonly inputs: readonly (readonly PlanGestureInput[])[]; readonly state: GestureState } {
  let state = from
  const inputs: (readonly PlanGestureInput[])[] = []
  for (const fact of all) {
    const step = stepGesture(state, fact)
    state = step.state
    inputs.push(step.inputs)
  }
  return { inputs, state }
}

/** The inputs of the last fact only. */
export function lastInputs(all: readonly PointerFacts[]): readonly PlanGestureInput[] {
  return run(all).inputs.at(-1) ?? []
}
