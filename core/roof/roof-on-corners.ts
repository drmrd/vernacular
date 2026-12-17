import type { Point } from '../model/types'
import type { Roof } from '../model/roof'
import { createRoof } from './create-roof'
import { acceptedRoof } from './roof-rules'

export interface RoofStartingValues {
  pitch: number
  overhang: number
}

/** The roof the roof rules accept on these corners, or undefined when they refuse it. */
export function acceptedRoofOn(
  corners: readonly Point[],
  values: RoofStartingValues,
): Roof | undefined {
  return acceptedRoof(
    createRoof({
      edges: corners.map((start) => ({ start })),
      pitch: values.pitch,
      overhang: values.overhang,
    }),
  )
}
