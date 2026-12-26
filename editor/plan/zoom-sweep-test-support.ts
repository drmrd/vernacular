import { MAX_PLAN_SCALE, MIN_PLAN_SCALE } from './viewport'

const SWEEP_STEPS = 100
const ZOOM_RANGE = MAX_PLAN_SCALE / MIN_PLAN_SCALE

/** Scales from the widest to the closest zoom, evenly spaced by ratio. */
export const ZOOM_SWEEP: readonly number[] = Array.from(
  { length: SWEEP_STEPS + 1 },
  (_, step) => MIN_PLAN_SCALE * ZOOM_RANGE ** (step / SWEEP_STEPS),
)
