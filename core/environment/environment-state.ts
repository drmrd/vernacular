import { observationInstantToIso, type ObservationInstant } from './observation-time'
import {
  openingConditions,
  openingConditionsOf,
  openingInstant,
  type OpeningConditions,
} from './opening-instant'
import { DEFAULT_CLOUD_COVER } from './sky-model'
import type { EnvironmentScene, ViewingConditions } from '../model/environment-scene'
import type { Site } from '../model/site'
import { frontDirection, type FrontDirectionInput } from '../scene/front-direction'

export type ViewStyle = 'daylight' | 'drafting'

/**
 * The panel-level session contract (spec: Architecture): everything the Environment
 * panel owns. Location and timezone stay on Site; the bridge composes the two.
 */
export interface EnvironmentState {
  readonly style: ViewStyle
  readonly observedAt: ObservationInstant
  readonly cloudCover: number // 0 clear .. 1 overcast
  readonly colorCheck: boolean
}

export const DEFAULT_ENVIRONMENT_STATE: EnvironmentState = {
  style: 'drafting',
  observedAt: openingInstant({ site: undefined }),
  cloudCover: DEFAULT_CLOUD_COVER,
  colorCheck: false,
}

/** The state a project's environment session starts from: the opening conditions, with the default mode and color check. */
export function environmentStateOpenedWith(conditions: OpeningConditions): EnvironmentState {
  return {
    ...DEFAULT_ENVIRONMENT_STATE,
    observedAt: conditions.observedAt,
    cloudCover: conditions.cloudCover,
  }
}

/** The style a project's 3D view opens in: drafting when the user asks for it, else the default. */
export function openingStyleFor(opensInDrafting: boolean): ViewStyle {
  return opensInDrafting ? 'drafting' : DEFAULT_ENVIRONMENT_STATE.style
}

/**
 * The environment a project opens with: the light chosen from its site and its front, in the default mode.
 *
 * @param stored The light saved with the project; when valid, it wins over the chosen one.
 */
export function openingEnvironmentFor(
  site: Site | undefined,
  graph: FrontDirectionInput,
  stored?: ViewingConditions,
): EnvironmentState {
  return environmentStateOpenedWith(
    openingConditions({
      site,
      front: frontDirection(graph),
      ...(stored !== undefined ? { stored } : {}),
    }),
  )
}

export interface EnvironmentSceneIdentity {
  id: string
  name: string
}

/** The "when and weather" of a state as the serializable conditions a scene or opening light stores. */
export function viewingConditionsOf(state: EnvironmentState): ViewingConditions {
  return {
    observedAt: observationInstantToIso(state.observedAt),
    weather: { cloudCover: state.cloudCover },
  }
}

/** Persists the current "when and weather" as a named scene (observedAt ISO + weather). */
export function captureEnvironmentScene(
  state: EnvironmentState,
  identity: EnvironmentSceneIdentity,
): EnvironmentScene {
  return {
    id: identity.id,
    name: identity.name,
    ...viewingConditionsOf(state),
  }
}

/** Recalls a scene's when-and-weather into the state; style and colorCheck are untouched. */
export function applyEnvironmentScene(
  state: EnvironmentState,
  scene: EnvironmentScene,
): EnvironmentState {
  return { style: state.style, ...openingConditionsOf(scene), colorCheck: state.colorCheck }
}
