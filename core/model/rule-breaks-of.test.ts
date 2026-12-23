import { describe, expect, it } from 'vitest'
import { FIXTURE_DOOR_TYPE, FIXTURE_IDS } from '../commands/testing/extensions-fixture'
import { schemaFixture } from '../commands/testing/schema-fixture'
import { checkCurrentSchema } from '../format/current-schema'
import { createOpening } from './factories'
import { ruleBreaksOf } from './rule-breaks-of'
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
})
