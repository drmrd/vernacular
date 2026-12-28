import { describe, expect, it } from 'vitest'

import { OPENING_NODE_PREFIX, openingStoneStatesOfGraph } from '../core'
import { HARNESS_FIXTURES } from '../bridge/react/harness-fixtures'
import { masonryOpeningsProject } from '../bridge/react/masonry-openings-harness-fixtures'
import { resolveHarnessPaint } from './harness-paint'

/** The type of each opening of a story and the stones the scene gives it, ordered by type. */
function stonesOfStory(floorId: string): (readonly [string, string[]])[] {
  const states = openingStoneStatesOfGraph(
    HARNESS_FIXTURES['masonry-openings'],
    resolveHarnessPaint('masonry-openings'),
  )
  const floor = masonryOpeningsProject().floors.find(({ id }) => id === floorId)
  return (floor?.openings ?? [])
    .map(({ id, type }) => {
      const stones = states.get(`${OPENING_NODE_PREFIX}${id}`)?.stones ?? []
      return [type, stones.map(({ part }) => part)] as const
    })
    .sort(([first], [second]) => first.localeCompare(second))
}

describe('the stones of the house under its harness paint', () => {
  it('gives the ground window a sill and a lintel, and the door a lintel only', () => {
    expect(stonesOfStory('ground')).toEqual([
      ['double-hung-window', ['sill', 'lintel']],
      ['single-swing-door', ['lintel']],
    ])
  })

  it('gives no opening of the upper story a stone', () => {
    expect(stonesOfStory('upper')).toEqual([
      ['arched-window', []],
      ['double-hung-window', []],
      ['double-hung-window', []],
    ])
  })
})
