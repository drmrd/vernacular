import { describe, expect, it } from 'vitest'
import { createOpening } from '../../model/factories'
import { facetWallId } from '../../scene/bay-node-id'
import { FIXTURE_DOOR_TYPE, FIXTURE_IDS } from '../testing/extensions-fixture'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import { schemaFixture } from '../testing/schema-fixture'
import { placeOpening } from './opening-commands'

const ids = FIXTURE_IDS
const CLEAR_POSITION_MM = 500

describe('placing an opening on a wall that the floor does not hold', () => {
  it.each([
    ['an id that no wall has', ids.groundFloor, 'wall-nobody'],
    ['a wall of another floor', ids.upperFloor, ids.mainWall],
    ['a facet of a bay', ids.groundFloor, facetWallId(ids.mainBay, 0)],
  ])('is refused for %s and keeps the project', (_which, floorId, hostWallId) => {
    const project = schemaFixture()
    const before = structuredClone(project)
    const dispatcher = projectDispatcher(project)
    const opening = createOpening({
      id: 'opening-added',
      type: FIXTURE_DOOR_TYPE,
      hostWallId,
      position: CLEAR_POSITION_MM,
    })

    const rejection = rejectionOfOutcome(dispatcher.dispatch(placeOpening(floorId, opening)))

    expect(rejection.rule).toBe('opening/host-wall')
    expect(rejection.message).toMatch(/wall/i)
    expect(project).toEqual(before)
    expect(dispatcher.history()).toEqual([])
  })
})
