import type { Bounds3, DistanceFadeRule, Vector3 } from '../../core'
import {
  createDistanceFadeReadout,
  type DistanceFadeInputs,
  type DistanceFadeReadout,
  type OrbitController,
} from '../../engine'

/**
 * The shared state of the fade-by-distance try-out (issue #744, a local spike that is
 * never merged). It is on only when the page is opened with `?fade-try-out=1`; without the
 * parameter `fadeTryOut()` returns null and every caller behaves as before. The control
 * panel writes the rule; the per-frame fade hook reads the rule and writes the readout,
 * which the panel polls. The state lives outside React so a frame never re-renders the panel.
 */
export const FADE_TRY_OUT_PARAM = 'fade-try-out'

/** The try-out's shared state: the rule, the per-frame inputs, and what the frame shows. */
export interface FadeTryOutState {
  rule: DistanceFadeRule
  /** One inputs object reused every frame, so the hook allocates nothing per frame. */
  inputs: DistanceFadeInputs
  readout: DistanceFadeReadout
  /** True while the fade is engaged: orbit mode, Reveal interior on, camera outside. */
  engaged: boolean
  /** The live orbit controls, for the orbit-target measure; null in walk mode. */
  orbit: OrbitController | null
}

/** The rule the try-out starts with: today's direction rule, with distance numbers ready. */
export const INITIAL_TRY_OUT_RULE: DistanceFadeRule = {
  measure: 'run',
  scale: 'absolute',
  shape: { kind: 'threshold', at: 8 },
  combination: 'direction',
}

/** True when the page was opened with the try-out parameter. */
export function fadeTryOutRequested(): boolean {
  const search = globalThis.location?.search ?? ''
  return new URLSearchParams(search).get(FADE_TRY_OUT_PARAM) === '1'
}

let state: FadeTryOutState | null | undefined

/** The try-out's state, or null when the page was opened without the parameter. */
export function fadeTryOut(): FadeTryOutState | null {
  if (state === undefined) {
    state = fadeTryOutRequested()
      ? {
          rule: INITIAL_TRY_OUT_RULE,
          inputs: {
            rule: INITIAL_TRY_OUT_RULE,
            camera: { x: 0, y: 0, z: 0 },
            building: null,
            orbitTarget: null,
          },
          readout: createDistanceFadeReadout(),
          engaged: false,
          orbit: null,
        }
      : null
  }
  return state
}

/** Points the reused inputs at this frame's camera, building box, and orbit target. */
export function frameInputs(
  tryOut: FadeTryOutState,
  camera: Vector3,
  building: Bounds3 | null,
): DistanceFadeInputs {
  const { inputs } = tryOut
  inputs.rule = tryOut.rule
  inputs.camera = camera
  inputs.building = building
  inputs.orbitTarget = tryOut.orbit?.target() ?? null
  return inputs
}
