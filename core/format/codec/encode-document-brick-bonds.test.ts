// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { valueOf } from '../../../tests/format/schema-revision-test-support'
import { assignSurfaceTreatment } from '../../commands/handlers/paint-commands'
import {
  dispatcherFor,
  GROUND_FLOOR_ID,
  twoLoopsWithoutRecords,
} from '../../commands/testing/room-record-fixtures'
import {
  builtinBrickSizes,
  builtinCladdingPatterns,
  createChimney,
  CURRENT_SCHEMA_REVISION,
  decodeDocument,
  encodeDocument,
  exteriorRegionRef,
  getEntry,
  inBrickSize,
  surfaceKey,
  treatmentForPattern,
} from '../../index'
import type { PatternFinish, Project, SurfaceRef } from '../../index'

const CHIMNEY_ID = 'chimney-1'
const STORY: SurfaceRef = { kind: 'story-exterior', floorId: GROUND_FLOOR_ID }
const WALL = exteriorRegionRef(`${GROUND_FLOOR_ID}-south`, 'right')
const STACK: SurfaceRef = { kind: 'chimney', chimneyId: CHIMNEY_ID }

function bondInSize(patternId: string, sizeId: string): PatternFinish {
  const first = treatmentForPattern(getEntry(builtinCladdingPatterns, patternId)!)
  return inBrickSize(first as PatternFinish, getEntry(builtinBrickSizes, sizeId)!)
}

const STORY_BOND = bondInSize('brick-common-bond', 'norman')
const WALL_BOND = bondInSize('brick-flemish-bond', 'roman-1889')
const STACK_BOND = bondInSize('brick-english-bond', 'uk-metric')

/** A bond of its own size on a story, on one wall outdoors, and on a chimney stack. */
function bondedProject(): Project {
  const chimney = createChimney({
    id: CHIMNEY_ID,
    baseFloorId: GROUND_FLOOR_ID,
    position: { x: 0, y: 0 },
  })
  const project = { ...twoLoopsWithoutRecords(), chimneys: [chimney] }
  const dispatcher = dispatcherFor(project)
  dispatcher.dispatch(assignSurfaceTreatment(STORY, STORY_BOND))
  dispatcher.dispatch(assignSurfaceTreatment(WALL, WALL_BOND))
  dispatcher.dispatch(assignSurfaceTreatment(STACK, STACK_BOND))
  return project
}

describe('brick bonds in a document', () => {
  it('come back from a file on a story, a wall, and a chimney, each in its own size', () => {
    const project = bondedProject()

    const decoded = valueOf(decodeDocument(encodeDocument(project, undefined).bytes)).project

    expect(decoded.paint).toStrictEqual({
      [surfaceKey(STORY)]: STORY_BOND,
      [surfaceKey(WALL)]: WALL_BOND,
      [surfaceKey(STACK)]: STACK_BOND,
    })
    expect(decoded).toEqual({
      ...project,
      meta: { ...project.meta, schemaRevision: CURRENT_SCHEMA_REVISION },
    })
  })
})
