import type { AlongRef, FaceSpan, HeightRef } from '../model/finish-regions'
import type { AlongRange } from './visible-wall-stretches'

/** What a person in a scope sees of a wall side, in millimeters along the wall and above the floor. */
export interface FaceExtent extends AlongRange {
  bottomMm: number
  topMm: number
}

/** The place along the wall that an anchored distance names on a face of that extent. */
export function alongAt({ fromMm, toMm }: AlongRange, { from, mm }: AlongRef): number {
  if (from === 'start') return fromMm + mm
  if (from === 'end') return toMm - mm
  return (fromMm + toMm) / 2 + mm
}

/** The height above the floor that an anchored height names on a face of that extent. */
export function heightAt({ bottomMm, topMm }: FaceExtent, { from, mm }: HeightRef): number {
  if (from === 'bottom') return bottomMm + mm
  if (from === 'top') return topMm - mm
  return (bottomMm + topMm) / 2 + mm
}

/** The ends of a span on a face of that extent. An absent end is the end of the extent. */
export function spanAlong(
  extent: AlongRange,
  { from, to }: Pick<FaceSpan, 'from' | 'to'>,
): AlongRange {
  return {
    fromMm: from === undefined ? extent.fromMm : alongAt(extent, from),
    toMm: to === undefined ? extent.toMm : alongAt(extent, to),
  }
}
