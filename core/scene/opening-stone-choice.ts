import type { SillOrLintelSetting } from '../model/opening-sill-and-lintel'
import { builtinElementTypes } from '../registries/element-types'
import { openingKindOfType } from '../registries/opening-kind'
import { getEntry } from '../registries/registry'
import { stoneSizesFor, type SillOrLintelPart } from '../registries/sills-and-lintels'
import type { OpeningSceneNode } from './scene-graph'

/** The sizes of one stone, in millimeters; see SillOrLintelSizes. */
export interface StoneSize {
  readonly height: number
  readonly projection: number
  readonly extension: number
}

/** The stone parts of an opening with their sizes; an absent part is not stone. */
export interface OpeningStoneChoice {
  readonly sill?: StoneSize
  readonly lintel?: StoneSize
}

/** Whether an opening of this type can have a lintel: its head is flat (ADR-0310, decision 4). */
export function openingTakesLintel(typeId: string): boolean {
  const shape = getEntry(builtinElementTypes, typeId)?.scene3D.voidContour
  return shape === undefined || shape === 'rectangular'
}

/** The size of a stone part: each stored size, and the registry size where none is stored. */
function stoneSize(
  part: SillOrLintelPart,
  setting: SillOrLintelSetting | undefined,
  stoneByDefault: boolean,
): StoneSize | undefined {
  const chosen: SillOrLintelSetting = setting ?? { kind: stoneByDefault ? 'stone' : 'none' }
  if (chosen.kind === 'none') return undefined
  const registered = stoneSizesFor(part)
  return {
    height: chosen.height ?? registered.height,
    projection: chosen.projection ?? registered.projection,
    extension: chosen.extension ?? registered.extension,
  }
}

/**
 * The stone parts of an opening. `masonry` says whether its outdoor face draws a brick or
 * stone cladding, which decides the parts with no stored setting.
 */
export function openingStoneChoice(
  opening: Pick<OpeningSceneNode, 'type' | 'sill' | 'lintel'>,
  masonry: boolean,
): OpeningStoneChoice {
  const isDoor = openingKindOfType(opening.type) === 'door'
  const sill = stoneSize('sill', opening.sill, masonry && !isDoor)
  const lintel = openingTakesLintel(opening.type)
    ? stoneSize('lintel', opening.lintel, masonry)
    : undefined
  return { ...(sill && { sill }), ...(lintel && { lintel }) }
}
