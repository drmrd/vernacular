import { describe, expect, it } from 'vitest'
import { deriveSceneGraph } from '../../core'
import { houseFloor, houseProject, southBay } from '../../core/bay/bay-house-test-support'
import { placeOpeningTarget } from './place-opening'

const TOLERANCE_MM = 150

// The sample bay stands on the south wall from 2800 to 5200 and projects 600 mm south of it.
const scene = deriveSceneGraph(houseProject(houseFloor([southBay()])))

const targetAt = (x: number, y: number) => placeOpeningTarget(scene, { x, y }, TOLERANCE_MM)

describe('placeOpeningTarget on a plan with a bay', () => {
  it.each([
    ['front', { x: 4000, y: -600 }],
    ['west side', { x: 3100, y: -300 }],
    ['east side', { x: 4900, y: -300 }],
  ])('finds no host on the %s facet, away from every drawn wall', (_facet, { x, y }) => {
    expect(targetAt(x, y)).toBeNull()
  })

  it('never names a facet as the host where a facet meets the host wall', () => {
    expect(targetAt(2850, -50)?.hostWallId ?? 'no host').not.toMatch(/^bay:/)
  })

  it.each([
    { wall: 'the wall that carries the bay', at: { x: 1000, y: 0 }, host: 'south', from: 1000 },
    { wall: 'another wall', at: { x: 8000, y: 3000 }, host: 'east', from: 3000 },
  ])('still targets $wall', ({ at, host, from }) => {
    expect(targetAt(at.x, at.y)).toEqual({ floorId: 'ground', hostWallId: host, position: from })
  })
})
