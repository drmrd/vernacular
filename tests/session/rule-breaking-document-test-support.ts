// A stored document that breaks two rules, as a file written before those rules would: a second
// door over part of the first on the main wall, and an opening below the narrowest width on the
// side wall. The rest is the schema fixture of the command tests.

import { encodeDocument } from '../../core'
import type { Project } from '../../core'
import { FIXTURE_DOOR_TYPE, FIXTURE_IDS } from '../../core/commands/testing/extensions-fixture'
import { schemaFixture } from '../../core/commands/testing/schema-fixture'
import { createOpening } from '../../core/model/factories'
import { placeDocument, type TestPorts } from '../../session/testing'

export const OVER_DOOR_ID = 'opening-over'
export const NARROW_OPENING_ID = 'opening-narrow'
export const NARROW_WIDTH_MM = 10

const OVER_DOOR_POSITION_MM = 1200
const NARROW_POSITION_MM = 300

export function ruleBreakingProject(): Project {
  const project = schemaFixture()
  const over = createOpening({
    id: OVER_DOOR_ID,
    type: FIXTURE_DOOR_TYPE,
    hostWallId: FIXTURE_IDS.mainWall,
    position: OVER_DOOR_POSITION_MM,
  })
  const narrow = createOpening({
    id: NARROW_OPENING_ID,
    type: FIXTURE_DOOR_TYPE,
    hostWallId: FIXTURE_IDS.sideWall,
    position: NARROW_POSITION_MM,
    width: NARROW_WIDTH_MM,
  })
  project.floors[0]?.openings.push(over, narrow)
  return project
}

/** Stores the project as the document of `id` and gives back the bytes written. */
export async function placeProject(
  ports: TestPorts,
  id: string,
  project: Project,
): Promise<Uint8Array> {
  const { bytes } = encodeDocument(project, undefined)
  await placeDocument(ports, id, bytes)
  return bytes
}
