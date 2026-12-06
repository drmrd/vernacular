import type { Roof } from '../../model/roof'
import { createRoof } from '../../roof/create-roof'

export interface BoxRoofOptions {
  /** Plan x of the west side. */
  westMm?: number
  /** Plan y of the south side. */
  southMm?: number
  widthMm?: number
  depthMm?: number
  overhang?: number
  pitch?: number
}

export const BOX_ROOF_WIDTH_MM = 10_000
export const BOX_ROOF_DEPTH_MM = 6000
export const BOX_ROOF_PITCH = 0.5
export const BOX_ROOF_OVERHANG_MM = 400

/** An axis-aligned roof, all eaves, wound counterclockwise, with edge ids `<id>-south` and so on. */
export function boxRoof(id: string, options: BoxRoofOptions = {}): Roof {
  const west = options.westMm ?? 0
  const south = options.southMm ?? 0
  const east = west + (options.widthMm ?? BOX_ROOF_WIDTH_MM)
  const north = south + (options.depthMm ?? BOX_ROOF_DEPTH_MM)
  return createRoof({
    id,
    edges: [
      { id: `${id}-south`, start: { x: west, y: south } },
      { id: `${id}-east`, start: { x: east, y: south } },
      { id: `${id}-north`, start: { x: east, y: north } },
      { id: `${id}-west`, start: { x: west, y: north } },
    ],
    pitch: options.pitch ?? BOX_ROOF_PITCH,
    overhang: options.overhang ?? BOX_ROOF_OVERHANG_MM,
  })
}
