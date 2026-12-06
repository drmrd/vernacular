import { describe, it, expect } from 'vitest'
import { harnessEnvironmentState, resolveHarnessScene } from './harness-environment'
import { HARNESS_FIXTURES } from '../bridge/react/harness-fixtures'

// The image-textures room's clear interior and ceiling height, read from the fixture itself.
// Under planToWorld a plan point (x, y) at height h is world (x, h, -y), so plan y bounds map
// to negated world z bounds.
function imageTexturesClearInteriorWorld(): {
  x: [number, number]
  y: [number, number]
  z: [number, number]
} {
  const room = HARNESS_FIXTURES['image-textures'].rooms[0]
  expect(room).toBeDefined()
  const { clearPolygon, ceilingHeight } = room as NonNullable<typeof room>
  expect(ceilingHeight).toBeDefined()
  const xs = clearPolygon.map((corner) => corner.x)
  const ys = clearPolygon.map((corner) => corner.y)
  return {
    x: [Math.min(...xs), Math.max(...xs)],
    y: [0, ceilingHeight as number],
    z: [-Math.max(...ys), -Math.min(...ys)],
  }
}

function expectInsideClearInterior(point: { x: number; y: number; z: number }): void {
  const bounds = imageTexturesClearInteriorWorld()
  expect(point.x).toBeGreaterThan(bounds.x[0])
  expect(point.x).toBeLessThan(bounds.x[1])
  expect(point.y).toBeGreaterThan(bounds.y[0])
  expect(point.y).toBeLessThan(bounds.y[1])
  expect(point.z).toBeGreaterThan(bounds.z[0])
  expect(point.z).toBeLessThan(bounds.z[1])
}

describe('harnessEnvironmentState image-textures-interior', () => {
  it('pairs image-textures-interior with the image-textures fixture at the raised-furniture site and instant', () => {
    const raisedFurniture = harnessEnvironmentState('raised-furniture')
    const interior = harnessEnvironmentState('image-textures-interior')

    expect(raisedFurniture).toBeDefined()
    expect(interior).toBeDefined()
    expect(interior?.scene).toBe('image-textures')
    expect(interior?.site).toEqual(raisedFurniture?.site)
    expect(interior?.observedAt).toEqual(raisedFurniture?.observedAt)
    expect(interior?.realistic).toBe(true)
    expect(resolveHarnessScene('image-textures-interior')).toBe('image-textures')
  })

  it('places the image-textures-interior camera inside the room looking along a non-vertical direction', () => {
    const pose = harnessEnvironmentState('image-textures-interior')?.cameraPose
    expect(pose).toBeDefined()
    const { position, target } = pose as NonNullable<typeof pose>

    expectInsideClearInterior(position)
    expectInsideClearInterior(target)
    expect(Math.hypot(target.x - position.x, target.z - position.z)).toBeGreaterThan(0)
  })
})
