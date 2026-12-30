import {
  builtinCladdingPatterns,
  builtinInteriorWallCoverings,
  getEntry,
  type CladdingMaterial,
  type CladdingPattern,
  type InteriorWallCovering,
  type InteriorWallMaterial,
} from '../../core'

export interface PatternColorNames {
  legend: string
  searchLabel: string
}

/** What the values of a pattern are called. A value with no name here has no control. */
export interface PatternValueNames {
  secondColor?: PatternColorNames
  size?: string
}

const MORTAR: PatternColorNames = { legend: 'Mortar', searchLabel: 'Search mortar colors' }

// Brick has size fields of its own.
const CLADDING_NAMES: Record<CladdingMaterial, PatternValueNames> = {
  brick: { secondColor: MORTAR },
  stone: { secondColor: MORTAR, size: 'Course height' },
  stucco: {},
  wood: { size: 'Exposure' },
}

const COVERING_NAMES: Record<InteriorWallMaterial, PatternValueNames> = {
  plaster: {},
  paper: {
    secondColor: { legend: 'Pattern color', searchLabel: 'Search pattern colors' },
    size: 'Repeat',
  },
  wood: { size: 'Board width' },
  tile: {
    secondColor: { legend: 'Grout', searchLabel: 'Search grout colors' },
    size: 'Tile height',
  },
}

function claddingNames({ material, motif }: CladdingPattern): PatternValueNames {
  return motif.kind === 'battens' ? { size: 'Board spacing' } : CLADDING_NAMES[material]
}

function coveringNames({ material, motif }: InteriorWallCovering): PatternValueNames {
  const isBeaded = material === 'wood' && motif.kind === 'seams'
  return isBeaded ? { size: 'Bead spacing' } : COVERING_NAMES[material]
}

/** The names for a cladding or an interior covering, or undefined for any other pattern. */
export function patternValueNames(patternId: string): PatternValueNames | undefined {
  const cladding = getEntry(builtinCladdingPatterns, patternId)
  if (cladding !== undefined) return claddingNames(cladding)
  const covering = getEntry(builtinInteriorWallCoverings, patternId)
  return covering && coveringNames(covering)
}
