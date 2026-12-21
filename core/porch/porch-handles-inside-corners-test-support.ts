import { expect } from 'vitest'
import type { Porch, PorchEdge } from '../model/porch'
import type { Point } from '../model/types'
import type { PorchHandle } from './porch-handles'
import {
  SAMPLE_SUPPORTS,
  turnedAboutOrigin,
  wrapAroundPorch,
} from './porch-inside-corner-samples-test-support'

export const PRECISION = 6
export const TURN_DEGREES = 30

export const EDGE_IDS = ['south', 'east-end', 'south-wall', 'west-wall', 'north-end', 'west']

/** The wrap-around of the samples, with supports whose piers limit how narrow an arm may get. */
export function wrapAround(): Porch {
  return wrapAroundPorch({ supports: SAMPLE_SUPPORTS })
}

export function expectStarts(
  outline: readonly PorchEdge[] | undefined,
  expected: readonly Point[],
): void {
  expect(outline).toBeDefined()
  const starts = (outline ?? []).map((edge) => edge.start)
  expect(starts).toHaveLength(expected.length)
  starts.forEach((start, index) => {
    expect(start.x, `x of corner ${index}`).toBeCloseTo((expected[index] as Point).x, PRECISION)
    expect(start.y, `y of corner ${index}`).toBeCloseTo((expected[index] as Point).y, PRECISION)
  })
}

export function idsOf(outline: readonly PorchEdge[] | undefined): string[] {
  return (outline ?? []).map((edge) => edge.id)
}

export function handleOf(
  handles: readonly PorchHandle[],
  kind: string,
  edgeId: string,
): PorchHandle {
  const found = handles.find((handle) => handle.kind === kind && handle.edgeId === edgeId)
  if (found === undefined) throw new Error(`No ${kind} handle for the ${edgeId} edge`)
  return found
}

export function expectHandleAt(handle: PorchHandle, point: Point): void {
  expect(handle.point.x).toBeCloseTo(point.x, PRECISION)
  expect(handle.point.y).toBeCloseTo(point.y, PRECISION)
}

export function turned(point: Point): Point {
  return turnedAboutOrigin(
    { ...wrapAroundPorch(), outline: [{ id: 'one', start: point, kind: 'open' }] },
    TURN_DEGREES,
  ).outline[0]!.start
}
