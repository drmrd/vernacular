import { describe, expect, it } from 'vitest'
import { PORCH_KIND_ID, type Point, type Porch } from '../../../core'
import {
  entryBayPorch,
  SAMPLE_SUPPORTS,
  wrapAroundPorch,
} from '../../../core/porch/porch-inside-corner-samples-test-support'
import { porchHandleEditing } from './porch-handles'
import { projectWithPorches } from './porch-inspector-test-support'

const NEAR_MM = 1

function labelsOf(porch: Porch): { label: string; point: Point }[] {
  const project = projectWithPorches([porch])
  return porchHandleEditing
    .handlesOf(project, { kind: PORCH_KIND_ID, id: porch.id })
    .map(({ label, point }) => ({ label, point }))
}

function labelAt(porch: Porch, point: Point): string | undefined {
  return labelsOf(porch).find(
    (handle) =>
      Math.abs(handle.point.x - point.x) < NEAR_MM && Math.abs(handle.point.y - point.y) < NEAR_MM,
  )?.label
}

describe('the handle labels of a porch that wraps the corner of a house', () => {
  const porch = wrapAroundPorch({ supports: SAMPLE_SUPPORTS })

  it('give twelve handles, one at each corner and one at the middle of each edge', () => {
    expect(labelsOf(porch)).toHaveLength(12)
  })

  it.each([
    ['south edge', { x: 4000, y: -2000 }, 'South edge'],
    ['end of the south arm', { x: 10000, y: -1000 }, 'East edge'],
    ['end of the west arm', { x: -1000, y: 6000 }, 'North edge'],
    ['west edge', { x: -2000, y: 2000 }, 'West edge'],
  ])('name the %s as the roof row of that edge is named', (_name, point, label) => {
    expect(labelAt(porch, point)).toBe(label)
  })

  it.each([
    ['outer corner', { x: -2000, y: -2000 }, 'Southwest corner'],
    ['south arm end corner', { x: 10000, y: -2000 }, 'Southeast corner'],
    ['west arm end corner', { x: -2000, y: 6000 }, 'Northwest corner'],
  ])('name the %s by the compass sides of its two edges', (_name, point, label) => {
    expect(labelAt(porch, point)).toBe(label)
  })

  it('name the corner at the house as an inside corner, by the sides its two edges face', () => {
    expect(labelAt(porch, { x: 0, y: 0 })).toBe('Northeast inside corner')
  })

  it('name no other handle an inside corner', () => {
    const inside = labelsOf(porch).filter(({ label }) => label.includes('inside'))

    expect(inside).toHaveLength(1)
  })
})

describe('the handle labels of a porch with an entry bay', () => {
  const porch = entryBayPorch({ supports: SAMPLE_SUPPORTS })

  it.each([
    ['west part of the front', { x: 1500, y: -2000 }, 'South edge 1'],
    ['west side of the bay', { x: 3000, y: -2750 }, 'West edge 1'],
    ['front of the bay', { x: 4000, y: -3500 }, 'South edge 2'],
    ['east side of the bay', { x: 5000, y: -2750 }, 'East edge 1'],
    ['east end', { x: 8000, y: -1000 }, 'East edge 2'],
    ['west end', { x: 0, y: -1000 }, 'West edge 2'],
  ])('number the %s as the roof rows number their sides', (_name, point, label) => {
    expect(labelAt(porch, point)).toBe(label)
  })
})
