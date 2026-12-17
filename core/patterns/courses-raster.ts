import type { Color } from '../color/color'
import { parseHex } from '../color/hex'
import type { PatternMotif } from './pattern-motif'
import { PATTERN_RASTER_SIZE, type PatternRaster } from './pattern-raster'

type CoursesMotif = Extract<PatternMotif, { kind: 'courses' }>

const COURSES_PER_CELL = 2
const BYTES_PER_PIXEL = 4
const MAX_CHANNEL = 255
const HALF_PIXEL = 0.5

type Rgba = readonly [number, number, number, number]

function toByte(channel: number): number {
  return Math.round(channel * MAX_CHANNEL)
}

function rgbaOf(color: Color): Rgba {
  const { r, g, b } = parseHex(color.srgbHex)
  return [toByte(r), toByte(g), toByte(b), MAX_CHANNEL]
}

function isJoint(motif: CoursesMotif, xMm: number, yMm: number): boolean {
  const cellWidth = motif.unitWidth
  const course = Math.min(Math.floor(yMm / motif.courseHeight), COURSES_PER_CELL - 1)
  const heightInCourse = yMm - course * motif.courseHeight
  if (heightInCourse < motif.jointWidth) return true
  const offset = course === 0 ? 0 : motif.stagger * motif.unitWidth
  const distanceFromJoint = (((xMm - offset) % cellWidth) + cellWidth) % cellWidth
  return distanceFromJoint < motif.jointWidth
}

/** Draws a running-bond course pattern into one repeat cell, two courses high. */
export function rasterCourses(motif: CoursesMotif, colors: readonly Color[]): PatternRaster {
  const field = rgbaOf(colors[0]!)
  const line = rgbaOf(colors[1] ?? colors[0]!)
  const cellHeight = COURSES_PER_CELL * motif.courseHeight
  const size = PATTERN_RASTER_SIZE
  const pixels = new Uint8ClampedArray(size * size * BYTES_PER_PIXEL)
  for (let row = 0; row < size; row++) {
    const yMm = ((row + HALF_PIXEL) * cellHeight) / size
    for (let column = 0; column < size; column++) {
      const xMm = ((column + HALF_PIXEL) * motif.unitWidth) / size
      pixels.set(isJoint(motif, xMm, yMm) ? line : field, (row * size + column) * BYTES_PER_PIXEL)
    }
  }
  return { size, pixels }
}
