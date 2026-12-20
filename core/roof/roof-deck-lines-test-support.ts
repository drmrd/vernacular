import { expect } from 'vitest'
import type { Point } from '../model/types'
import { deriveJoinedRoofGeometry } from './joined-roof-geometry'
import { hasLineThrough, ofKind } from './joined-roof-lines-test-support'
import { oneStory, placedOf } from './joined-roof-samples-test-support'
import { placedRoofBodies } from './placed-roof-bodies'
import { liesOnBoundary } from './roof-face-test-support'
import type { RoofFace } from './roof-faces'
import type { RoofPoint } from './roof-body'
import type { RoofGeometry } from './roof-geometry'
import type { RoofLine, RoofLineKind } from './roof-lines'
import { isSameLineSet, type PlanLine } from './roof-samples-test-support'
import { liesStrictlyInside, othersOf } from './visible-roof-faces-test-support'
import type { Roof } from '../model/roof'

function lineOf(kind: RoofLineKind, from: RoofPoint, to: RoofPoint): RoofLine {
  return { kind, from, to }
}

/*
 * The decked sample mansard: a plate at 3000, a lower slope of pitch 2 that runs 1000 in to a level
 * deck at 5000. The deck edge is a break, never a ridge, and no line runs inside the deck.
 */
export const DECKED_MANSARD_LINES: RoofLine[] = [
  lineOf('eave', { x: 0, y: 0, height: 3000 }, { x: 10000, y: 0, height: 3000 }),
  lineOf('eave', { x: 10000, y: 0, height: 3000 }, { x: 10000, y: 8000, height: 3000 }),
  lineOf('eave', { x: 10000, y: 8000, height: 3000 }, { x: 0, y: 8000, height: 3000 }),
  lineOf('eave', { x: 0, y: 8000, height: 3000 }, { x: 0, y: 0, height: 3000 }),
  lineOf('hip', { x: 0, y: 0, height: 3000 }, { x: 1000, y: 1000, height: 5000 }),
  lineOf('hip', { x: 10000, y: 0, height: 3000 }, { x: 9000, y: 1000, height: 5000 }),
  lineOf('hip', { x: 10000, y: 8000, height: 3000 }, { x: 9000, y: 7000, height: 5000 }),
  lineOf('hip', { x: 0, y: 8000, height: 3000 }, { x: 1000, y: 7000, height: 5000 }),
  lineOf('break', { x: 1000, y: 1000, height: 5000 }, { x: 9000, y: 1000, height: 5000 }),
  lineOf('break', { x: 9000, y: 1000, height: 5000 }, { x: 9000, y: 7000, height: 5000 }),
  lineOf('break', { x: 9000, y: 7000, height: 5000 }, { x: 1000, y: 7000, height: 5000 }),
  lineOf('break', { x: 1000, y: 7000, height: 5000 }, { x: 1000, y: 1000, height: 5000 }),
]

/*
 * The decked sample gambrel: each gable end has three rake pieces, one up the lower slope on each
 * side and a level one along the end of the deck.
 */
export const DECKED_GAMBREL_LINES: RoofLine[] = [
  lineOf('eave', { x: 0, y: 0, height: 3000 }, { x: 10000, y: 0, height: 3000 }),
  lineOf('eave', { x: 10000, y: 8000, height: 3000 }, { x: 0, y: 8000, height: 3000 }),
  lineOf('rake', { x: 10000, y: 0, height: 3000 }, { x: 10000, y: 1000, height: 5000 }),
  lineOf('rake', { x: 10000, y: 1000, height: 5000 }, { x: 10000, y: 7000, height: 5000 }),
  lineOf('rake', { x: 10000, y: 7000, height: 5000 }, { x: 10000, y: 8000, height: 3000 }),
  lineOf('rake', { x: 0, y: 0, height: 3000 }, { x: 0, y: 1000, height: 5000 }),
  lineOf('rake', { x: 0, y: 1000, height: 5000 }, { x: 0, y: 7000, height: 5000 }),
  lineOf('rake', { x: 0, y: 7000, height: 5000 }, { x: 0, y: 8000, height: 3000 }),
  lineOf('break', { x: 0, y: 1000, height: 5000 }, { x: 10000, y: 1000, height: 5000 }),
  lineOf('break', { x: 0, y: 7000, height: 5000 }, { x: 10000, y: 7000, height: 5000 }),
]

const KINDS_OTHER_THAN_BREAK: readonly RoofLineKind[] = [
  'eave',
  'rake',
  'abutment',
  'ridge',
  'hip',
  'valley',
]
const MIDDLE = 0.5
const FIRST_QUARTER = 0.25
const LAST_QUARTER = 0.75
const SAMPLE_FRACTIONS = [FIRST_QUARTER, MIDDLE, LAST_QUARTER]

/** The geometry of the first roof as the joined pass gives it among the other roofs of one story. */
export function joinedGeometryAmong(roofs: readonly Roof[]): RoofGeometry {
  const project = oneStory([...roofs])
  const placed = placedOf(project, roofs[0]?.id ?? '')
  return deriveJoinedRoofGeometry(placed, othersOf(placedRoofBodies(project), placed))
}

function edgesOf(corners: readonly PlanLine['from'][]): PlanLine[] {
  return corners.map((from, index) => ({ from, to: corners[(index + 1) % corners.length] ?? from }))
}

function pointAlong({ from, to }: PlanLine, fraction: number): Point {
  return { x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction }
}

/** The edges the deck faces share with the other faces, each as the deck face has it. */
export function deckEdgesSharedWithLowerFaces(faces: readonly RoofFace[]): PlanLine[] {
  return edgesShared(
    faces.filter((face) => face.deck === true).map((face) => face.corners),
    faces.filter((face) => face.deck !== true).map((face) => face.corners),
  )
}

/** The edges of the first polygons that some edge of the second polygons matches. */
export function edgesShared(
  polygons: readonly (readonly PlanLine['from'][])[],
  others: readonly (readonly PlanLine['from'][])[],
): PlanLine[] {
  const otherEdges = others.flatMap((corners) => edgesOf(corners))
  return polygons
    .flatMap((corners) => edgesOf(corners))
    .filter((edge) => otherEdges.some((other) => isSameLineSet([edge], [other])))
}

/** Expects the lines of the given kind to be exactly the given edges, in any order and direction. */
export function expectLinesOfKindAre(
  lines: readonly RoofLine[],
  kind: RoofLineKind,
  edges: readonly PlanLine[],
): void {
  expect(isSameLineSet(ofKind(lines, kind), edges), `the ${kind} lines`).toBe(true)
}

/**
 * Expects that where the middle of an edge of a deck face lies on another face of the same roof,
 * a break passes through that point and no line of another kind does. The deck can come in pieces,
 * so an edge may be a part of a longer line.
 */
export function expectDeckEdgesOnLowerFacesAreBreaks(
  faces: readonly RoofFace[],
  lines: readonly RoofLine[],
): void {
  const lowerFaces = faces.filter((face) => face.deck !== true)
  const deckEdges = faces
    .filter((face) => face.deck === true)
    .flatMap((face) => edgesOf(face.corners))
  const onLowerFaces = deckEdges
    .map((edge) => pointAlong(edge, MIDDLE))
    .filter((point) => lowerFaces.some((face) => liesOnBoundary(point, face)))

  expect(onLowerFaces.length).toBeGreaterThan(0)
  for (const point of onLowerFaces) {
    expect(hasLineThrough(lines, 'break', point), `a break through ${point.x}, ${point.y}`).toBe(
      true,
    )
    for (const kind of KINDS_OTHER_THAN_BREAK) {
      expect(hasLineThrough(lines, kind, point), `a ${kind} through ${point.x}, ${point.y}`).toBe(
        false,
      )
    }
  }
}

/** Expects that no line passes through the inside of a deck face, as a line along its edge may. */
export function expectNoLineInsideADeck(
  faces: readonly RoofFace[],
  lines: readonly RoofLine[],
): void {
  const decks = faces.filter((face) => face.deck === true)

  for (const line of lines) {
    for (const fraction of SAMPLE_FRACTIONS) {
      const point = pointAlong(line, fraction)
      for (const deck of decks) {
        expect(
          liesStrictlyInside(point, deck.corners),
          `the ${line.kind} line (${line.from.x}, ${line.from.y}) to (${line.to.x}, ${line.to.y}) inside a deck`,
        ).toBe(false)
      }
    }
  }
}
