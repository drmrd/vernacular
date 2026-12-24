import type { PorchParameters, PorchRailing, PorchRoof, PorchSupports } from '../model/porch'

const DEFAULT_COLUMN_WIDTH_MM = 150
const DEFAULT_COLUMN_SPACING_MM = 2400
const DEFAULT_PIER_HEIGHT_MM = 0
const DEFAULT_PIER_WIDTH_MM = 300
const DEFAULT_RAILING_HEIGHT_MM = 900
const DEFAULT_ROOF_PITCH = 0.2
const DEFAULT_ROOF_OVERHANG_MM = 300

/** Every parameter key, so the compiler rejects a key added to `PorchParameters` but not listed. */
export const PARAMETER_KEY_FLAGS = {
  deckDrop: true,
  plateHeight: true,
  wallTie: true,
  supports: true,
  railing: true,
  roof: true,
  deckMaterial: true,
} satisfies Record<keyof PorchParameters, true>

export const PARAMETER_KEYS = Object.keys(PARAMETER_KEY_FLAGS) as (keyof PorchParameters)[]

/** The parameters of a porch that a switch can turn off, so the porch stores no value for them. */
export type RemovablePorchParameter = 'plateHeight' | 'supports' | 'railing' | 'roof'

/** The supports a porch takes when its supports are turned on. */
export const DEFAULT_PORCH_SUPPORTS: PorchSupports = {
  shape: 'square',
  columnWidth: DEFAULT_COLUMN_WIDTH_MM,
  maximumSpacing: DEFAULT_COLUMN_SPACING_MM,
  pierHeight: DEFAULT_PIER_HEIGHT_MM,
  pierWidth: DEFAULT_PIER_WIDTH_MM,
}

/** The railing a porch takes when its railing is turned on. */
export const DEFAULT_PORCH_RAILING: PorchRailing = { height: DEFAULT_RAILING_HEIGHT_MM }

/** The roof a porch takes when its roof is turned on. */
export const DEFAULT_PORCH_ROOF: PorchRoof = {
  pitch: DEFAULT_ROOF_PITCH,
  overhang: DEFAULT_ROOF_OVERHANG_MM,
}

/** The parameters of a source. A parameter the source does not store leaves no key. */
export function porchParametersOf(source: PorchParameters): PorchParameters {
  return Object.fromEntries(
    PARAMETER_KEYS.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]),
  ) as PorchParameters
}

/** The parameters of a source with one of them left out. */
export function porchParametersWithout(
  source: PorchParameters,
  key: RemovablePorchParameter,
): PorchParameters {
  const parameters = porchParametersOf(source)
  delete parameters[key]
  return parameters
}
