import type { BayGlazing } from '../model/bay'
import { createRegistry, type Registry, type RegistryEntry } from './registry'

/** The function that lays out the facets of a bay. */
export type BayForm = 'canted' | 'box' | 'bow'

/** The starting values of a bay. Lengths are in millimeters at wall centerlines. */
export interface BayDefaults {
  readonly width: number
  readonly depth: number
  /** Degrees between a side facet and the host wall. Only the canted form has it. */
  readonly sideAngle?: number
  /** The number of facets. Only the bow form has it. */
  readonly segments?: number
  readonly support?: 'bracket'
  readonly glazing: BayGlazing
}

/** A named set of values that replace defaults of the type when a bay is placed. */
export interface BayPreset {
  readonly id: string
  readonly label: string
  readonly values: Omit<BayDefaults, 'glazing'>
}

export interface BayType extends RegistryEntry {
  readonly label: string
  readonly form: BayForm
  readonly defaults: BayDefaults
  readonly presets: readonly BayPreset[]
}

export const BAY_TYPE_REGISTRY_VERSION = 1

/** The jamb of a bay that stores no default window. */
export const DEFAULT_BAY_JAMB_MM = 150

const DEFAULT_GLAZING: BayGlazing = {
  type: 'double-hung-window',
  height: 1500,
  sillHeight: 600,
  jamb: DEFAULT_BAY_JAMB_MM,
}

// First guesses from section 14 of the bay window spec for the owner to check against period sources.
export const builtinBayTypes: Registry<BayType> = createRegistry(BAY_TYPE_REGISTRY_VERSION, [
  {
    id: 'canted-bay',
    label: 'Canted bay',
    form: 'canted',
    defaults: { width: 2400, depth: 600, sideAngle: 45, glazing: DEFAULT_GLAZING },
    presets: [
      {
        id: 'degrees-45',
        label: '45 degrees',
        values: { width: 2400, depth: 600, sideAngle: 45 },
      },
      {
        id: 'degrees-30',
        label: '30 degrees',
        values: { width: 2400, depth: 450, sideAngle: 30 },
      },
      {
        id: 'oriel',
        label: 'Oriel',
        values: { width: 1800, depth: 450, sideAngle: 45, support: 'bracket' },
      },
    ],
  },
  {
    id: 'box-bay',
    label: 'Box bay',
    form: 'box',
    defaults: { width: 1800, depth: 450, glazing: DEFAULT_GLAZING },
    presets: [
      { id: 'on-the-ground', label: 'On the ground', values: { width: 1800, depth: 450 } },
      {
        id: 'on-brackets',
        label: 'On brackets',
        values: { width: 1800, depth: 450, support: 'bracket' },
      },
    ],
  },
  {
    id: 'bow-window',
    label: 'Bow window',
    form: 'bow',
    defaults: {
      width: 2400,
      depth: 450,
      segments: 5,
      glazing: {
        type: 'casement-window',
        height: 1350,
        sillHeight: 750,
        jamb: DEFAULT_BAY_JAMB_MM,
      },
    },
    presets: [
      { id: 'lights-4', label: '4 lights', values: { width: 2000, depth: 300, segments: 4 } },
      { id: 'lights-5', label: '5 lights', values: { width: 2400, depth: 450, segments: 5 } },
      { id: 'lights-6', label: '6 lights', values: { width: 2800, depth: 650, segments: 6 } },
    ],
  },
])
