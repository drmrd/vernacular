import type { Porch } from '../model/porch'
import type { Roof, RoofEdgeKind } from '../model/roof'
import type { Point } from '../model/types'
import { porchRoofBodies } from './porch-roof-bodies'
import { storedFrom } from './porch-samples-test-support'

const PER_MM = 1000

/** A side of a roof body: its edge id and kind, and the corners that it runs from and to. */
export type BodySide = [
  edgeId: string,
  kind: RoofEdgeKind,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
]

function cornerText({ x, y }: Point): string {
  return `${Math.round(x * PER_MM) / PER_MM + 0},${Math.round(y * PER_MM) / PER_MM + 0}`
}

function sideText([edgeId, kind, fromX, fromY, toX, toY]: BodySide): string {
  return `${edgeId}:${kind}:${cornerText({ x: fromX, y: fromY })}>${cornerText({ x: toX, y: toY })}`
}

/** The sides of the body as text, sorted, so the corner that the body starts at does not matter. */
export function sidesOfBody(body: Roof): string[] {
  return body.outline
    .map((edge, index) => {
      const next = body.outline[(index + 1) % body.outline.length]?.start ?? edge.start
      return `${edge.id}:${edge.kind}:${cornerText(edge.start)}>${cornerText(next)}`
    })
    .sort()
}

/** The bodies of the porch as the sorted sides of each, sorted, so the order of the bodies does not matter. */
export function bodySidesOf(porch: Porch): string[][] {
  return porchRoofBodies(porch)
    .map(sidesOfBody)
    .sort((a, b) => a.join('|').localeCompare(b.join('|')))
}

/** The same description for bodies that are given by their sides: the bodies, in any order. */
export function expectedBodies(...bodies: BodySide[][]): string[][] {
  return bodies
    .map((sides) => sides.map(sideText).sort())
    .sort((a, b) => a.join('|').localeCompare(b.join('|')))
}

/** The porch stored from each of its corners in turn, with the same winding. */
export function storedFromEveryCorner(porch: Porch): Porch[] {
  return porch.outline.map((_edge, shift) => storedFrom(porch, shift))
}

/** The id and kind of the side of the body that runs from one corner to the next, if there is one. */
export function sideBetween(
  body: Roof,
  from: Point,
  to: Point,
): { id: string; kind: RoofEdgeKind } | undefined {
  const found = body.outline.find((edge, index) => {
    const next = body.outline[(index + 1) % body.outline.length]
    return (
      next !== undefined &&
      cornerText(edge.start) === cornerText(from) &&
      cornerText(next.start) === cornerText(to)
    )
  })
  return found === undefined ? undefined : { id: found.id, kind: found.kind }
}

/** West, south, east, north of the body, in millimeters. */
export function extentOfBody(body: Roof): [number, number, number, number] {
  const xs = body.outline.map((edge) => edge.start.x)
  const ys = body.outline.map((edge) => edge.start.y)
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(
    (value) => Math.round(value) + 0,
  ) as [number, number, number, number]
}
