import { describe, expect, it } from 'vitest'
import { placedBodiesOfProject, roofSurroundingsOf } from './overlapping-roof-bodies'
import {
  JOIN_SCENARIOS,
  type ExpectedJoin,
  type JoinScenario,
} from './overlapping-roof-bodies-test-support'

/** The ids of the bodies each roof and porch of the project is handed to join with. */
function joinedIdsOf(scenario: JoinScenario): ExpectedJoin[] {
  const among = placedBodiesOfProject(scenario.project)
  return scenario.project.floors.flatMap((floor) =>
    [...(floor.roofs ?? []), ...(floor.porches ?? [])].map((source) => {
      const others = roofSurroundingsOf(among, floor, source).joined?.others ?? []
      return { id: source.id, joinedWith: others.map((other) => other.source.id) }
    }),
  )
}

describe('the bodies a roof or porch is joined with', () => {
  it.each(JOIN_SCENARIOS.map((scenario) => [scenario.name, scenario] as const))(
    'are only the bodies whose footprint boxes overlap its own: %s',
    (_name, scenario) => {
      expect(joinedIdsOf(scenario)).toStrictEqual(scenario.expected)
    },
  )
})
