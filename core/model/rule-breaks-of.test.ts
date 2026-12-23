import { describe, expect, it } from 'vitest'
import { sampleBowBay } from '../bay/bay-test-support'
import { FIXTURE_DOOR_TYPE, FIXTURE_IDS } from '../commands/testing/extensions-fixture'
import { schemaFixture } from '../commands/testing/schema-fixture'
import { checkCurrentSchema } from '../format/current-schema'
import { createOpening } from './factories'
import type { Bay } from './bay'
import { ruleBreaksOf } from './rule-breaks-of'
import { withoutFacetCount } from './stored-bay-breaks-test-support'
import type { Project } from './types'

// The fixture's door spans 1050 to 1950 of the main wall. A door centered here spans 750 to
// 1650: it shares a stretch with that door and stays clear of the bay, which begins at 2000.
const OVER_THE_MAIN_DOOR_MM = 1200

/** The sample project with a second door stored over part of the first one. */
function withTwoOverlappingDoors(): Project {
  const project = schemaFixture()
  const over = createOpening({
    id: 'opening-over',
    type: FIXTURE_DOOR_TYPE,
    hostWallId: FIXTURE_IDS.mainWall,
    position: OVER_THE_MAIN_DOOR_MM,
  })
  project.floors[0]?.openings.push(over)
  return project
}

/** A bow of five facets that fits on the main wall, from 2200 to 3800 and clear of its door. */
const FITTING_BOW = sampleBowBay({
  hostWallId: FIXTURE_IDS.mainWall,
  position: 3000,
  width: 1600,
  depth: 300,
})

/** The sample project with the bay as the only one on its ground floor. */
function withOnlyBay(bay: Bay): Project {
  const project = schemaFixture()
  const [ground] = project.floors
  if (ground !== undefined) ground.bays = [bay]
  return project
}

describe('the rules that a stored project breaks', () => {
  it('are none for the sample project', () => {
    expect(ruleBreaksOf(schemaFixture())).toEqual([])
  })

  it('are one break for two openings that overlap, naming both', () => {
    const project = withTwoOverlappingDoors()
    expect(checkCurrentSchema(project, 'strict')).toEqual([])

    const breaks = ruleBreaksOf(project)

    expect(breaks).toEqual([
      {
        rule: 'opening/no-overlap',
        message: expect.stringMatching(/\S/),
        elements: [
          { kind: 'opening', id: FIXTURE_IDS.mainOpening },
          { kind: 'opening', id: 'opening-over' },
        ],
      },
    ])
  })

  it('are none for a bow that stores no facet count and is drawn with an allowed one', () => {
    const project = withOnlyBay(withoutFacetCount(FITTING_BOW))
    expect(checkCurrentSchema(project, 'strict')).toEqual([])
    expect(ruleBreaksOf(withOnlyBay(FITTING_BOW))).toEqual([])

    expect(ruleBreaksOf(project)).toEqual([])
  })
})
