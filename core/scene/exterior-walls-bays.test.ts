import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, southBay } from '../bay/bay-house-test-support'
import { sampleBowBay } from '../bay/bay-test-support'
import type { Bay } from '../model/bay'
import { exteriorWalls } from './exterior-walls'
import { deriveSceneGraph } from './scene-graph'

const FACET = 'wall:bay:bay-1:facet:'
const HALF_SIDE = Math.SQRT1_2

function runsOf(bay: Bay) {
  const { walls, rooms, openings } = deriveSceneGraph(houseProject(houseFloor([bay])))
  return exteriorWalls(walls, rooms, openings)
}

describe('the exterior runs of a house with a canted bay', () => {
  const runs = runsOf(southBay())

  it('keep the host wall on both sides of the open stretch and none across it', () => {
    const host = runs.filter((run) => run.wallId === 'wall:south')

    expect(host.map(({ fromMm, toMm }) => [fromMm, toMm])).toEqual([
      [0, 2800],
      [5200, 8000],
    ])
  })

  it('hold each facet as one run that faces away from the room, with its window', () => {
    const facets = runs.filter((run) => run.wallId.startsWith(FACET))

    expect(facets.map((run) => run.wallId)).toEqual([`${FACET}0`, `${FACET}1`, `${FACET}2`])
    expect(facets.map((run) => run.openingIds)).toEqual([
      ['opening:bay:bay-1:window:0'],
      ['opening:bay:bay-1:window:1'],
      ['opening:bay:bay-1:window:2'],
    ])
    const outward = facets.map(({ outwardNormal: { x, y } }) => [x, y])
    expect(outward[0]).toEqual([expect.closeTo(-HALF_SIDE), expect.closeTo(-HALF_SIDE)])
    expect(outward[1]).toEqual([expect.closeTo(0), expect.closeTo(-1)])
    expect(outward[2]).toEqual([expect.closeTo(HALF_SIDE), expect.closeTo(-HALF_SIDE)])
  })
})

describe('the exterior runs of a house with a bow window', () => {
  it('hold one run for each facet, and every one faces south of the host wall', () => {
    const facets = runsOf(sampleBowBay({ side: 'negative', segments: 3 })).filter((run) =>
      run.wallId.startsWith(FACET),
    )

    expect(facets).toHaveLength(3)
    for (const run of facets) expect(run.outwardNormal.y).toBeLessThan(0)
  })
})
