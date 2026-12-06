import { SUPPORTED_EXTENT_MM } from '../geometry/tolerance'
import type { Roof } from '../model/roof'
import { MAXIMUM_ROOF_OVERHANG_MM } from './roof-rules'
import { sampleRoof } from './roof-samples-test-support'

const FULL_TURN_DEGREES = 360
const ACUTE_APEX_ANGLE_DEGREES = 30
const ACUTE_APEX_ANGLE_RAD = (ACUTE_APEX_ANGLE_DEGREES * 2 * Math.PI) / FULL_TURN_DEGREES
const HALF = 2
const ACUTE_ARM_LENGTH_MM = 10_000

/**
 * An all-eave triangle that points east with a 30 degree apex, and the maximum overhang. The
 * footprint apex sits `overhang / sin(half the angle)` east of the outline apex, so it ends
 * `gapMm` short of the supported extent (past it when negative) while every outline corner,
 * grown by the overhang on each axis, stays inside.
 */
export function acuteRoofWhoseFootprintEndsShortOfExtent(gapMm: number): Roof {
  const reach = MAXIMUM_ROOF_OVERHANG_MM
  const half = ACUTE_APEX_ANGLE_RAD / HALF
  const apexX = SUPPORTED_EXTENT_MM - gapMm - reach / Math.sin(half)
  const armX = ACUTE_ARM_LENGTH_MM * Math.cos(half)
  const armY = ACUTE_ARM_LENGTH_MM * Math.sin(half)
  const corners = [
    { x: apexX - armX, y: -armY },
    { x: apexX, y: 0 },
    { x: apexX - armX, y: armY },
  ]
  const outline = corners.map((start, index) => ({
    id: `edge-${index}`,
    start,
    kind: 'eave' as const,
  }))
  return sampleRoof({}, { outline, overhang: reach, rakeOverhang: reach })
}
