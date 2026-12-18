import type { PorchParameters, PorchRailing, PorchRoof, PorchSupports } from '../model/porch'

const STARTING_COLUMN_WIDTH_MM = 150
const STARTING_COLUMN_SPACING_MM = 2400
const STARTING_PIER_HEIGHT_MM = 0
const STARTING_PIER_WIDTH_MM = 300
const STARTING_RAILING_HEIGHT_MM = 900
const STARTING_ROOF_PITCH = 0.2
const STARTING_ROOF_OVERHANG_MM = 300

const PARAMETER_KEYS = [
  'deckDrop',
  'plateHeight',
  'wallTie',
  'supports',
  'railing',
  'roof',
] as const satisfies readonly (keyof PorchParameters)[]

/** The parameters of a porch that a switch can turn off, so the porch stores no value for them. */
export type RemovablePorchParameter = 'plateHeight' | 'supports' | 'railing' | 'roof'

/** The supports a porch takes when its supports are turned on. */
export const DEFAULT_PORCH_SUPPORTS: PorchSupports = {
  shape: 'square',
  columnWidth: STARTING_COLUMN_WIDTH_MM,
  maximumSpacing: STARTING_COLUMN_SPACING_MM,
  pierHeight: STARTING_PIER_HEIGHT_MM,
  pierWidth: STARTING_PIER_WIDTH_MM,
}

/** The railing a porch takes when its railing is turned on. */
export const DEFAULT_PORCH_RAILING: PorchRailing = { height: STARTING_RAILING_HEIGHT_MM }

/** The roof a porch takes when its roof is turned on. */
export const DEFAULT_PORCH_ROOF: PorchRoof = {
  pitch: STARTING_ROOF_PITCH,
  overhang: STARTING_ROOF_OVERHANG_MM,
}

/** The six parameters of a source. A parameter the source does not store leaves no key. */
export function porchParametersOf(source: PorchParameters): PorchParameters {
  return Object.fromEntries(
    PARAMETER_KEYS.filter((key) => source[key] !== undefined).map((key) => [key, source[key]]),
  ) as unknown as PorchParameters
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
