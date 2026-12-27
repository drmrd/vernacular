import { describe, expect, it } from 'vitest'
import { assignSurfaceTreatment } from './paint-commands'
import { colorFromHex } from '../../color/color'
import { patternTreatment, solidTreatment, surfaceKey, type SurfaceRef } from '../../model/paint'
import type { Project } from '../../model/types'
import { exteriorRegionRef } from '../../paint/outdoor-face-surfaces'
import { patternInColor, type PatternFinish } from '../../paint/pattern-colors'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { LEFT_POINT, roomSurfaceAt } from '../testing/room-finish-fixtures'
import {
  dispatcherFor,
  GROUND_FLOOR_ID,
  twoLoopsWithOneRecord,
  twoLoopsWithoutRecords,
} from '../testing/room-record-fixtures'

const OLD_COLOR = colorFromHex('#5b6270')
const NEW_COLOR = colorFromHex('#8a3b2e')
const JOINT = colorFromHex('#c9c4b6')
const ELSEWHERE: SurfaceRef = { kind: 'chimney', chimneyId: 'chimney-1' }

interface Inheritance {
  pattern: string
  project: () => Project
  surface: (project: Project) => SurfaceRef
  inherited: SurfaceRef
}

const PLANE_UNDER_ROOF: Inheritance = {
  pattern: 'slate',
  project: twoLoopsWithoutRecords,
  surface: () => ({ kind: 'roof-plane', roofId: 'roof-1', edgeId: 'edge-1' }),
  inherited: { kind: 'roof-plane', roofId: 'roof-1' },
}

const FACE_UNDER_STORY: Inheritance = {
  pattern: 'coursed-stone',
  project: twoLoopsWithoutRecords,
  surface: () => exteriorRegionRef(`${GROUND_FLOOR_ID}-south`, 'left'),
  inherited: { kind: 'story-exterior', floorId: GROUND_FLOOR_ID },
}

function roomFloorUnderStory(project: () => Project): Inheritance {
  return {
    pattern: 'strip-wood',
    project,
    surface: (drawn) => roomSurfaceAt(drawn, LEFT_POINT),
    inherited: { kind: 'floor', floorId: GROUND_FLOOR_ID },
  }
}

const INHERITANCES: [string, Inheritance][] = [
  ['one plane of a roof under the pattern of the whole roof', PLANE_UNDER_ROOF],
  ['an outdoor face under the cladding of its story', FACE_UNDER_STORY],
  ['the floor of a room with no record', roomFloorUnderStory(twoLoopsWithoutRecords)],
  ['the floor of a room with a record', roomFloorUnderStory(twoLoopsWithOneRecord)],
]

function patternAt(pattern: string, scale: number, first = OLD_COLOR): PatternFinish {
  return patternTreatment(pattern, scale, [first, JOINT]) as PatternFinish
}

/** A surface that shows the pattern it inherits, with another finish elsewhere in the project. */
function inheriting({ pattern, project, surface, inherited }: Inheritance, scale: number) {
  const held = patternAt(pattern, scale)
  const paint = {
    [surfaceKey(ELSEWHERE)]: solidTreatment(JOINT, 'matte'),
    [surfaceKey(inherited)]: held,
  }
  const drawn: Project = { ...project(), paint }
  return { project: drawn, surface: surface(drawn), held, heldKey: surfaceKey(inherited) }
}

describe.each(INHERITANCES)('a new color on %s', (_name, inheritance) => {
  it.each([0, 100_001])('keeps the inherited size of %s mm, as one undo step', (scale) => {
    const { project, surface, held, heldKey } = inheriting(inheritance, scale)
    const command = assignSurfaceTreatment(surface, patternInColor(held, NEW_COLOR))
    const before = structuredClone(project)
    const dispatcher = dispatcherFor(project)

    const outcome = dispatcher.dispatch(command)

    expect(outcome.status).toBe('applied')
    expect(project.paint?.[command.params.key]).toEqual(
      patternAt(inheritance.pattern, scale, NEW_COLOR),
    )
    expect(project.paint?.[heldKey]).toEqual(held)
    expect(dispatcher.history()).toHaveLength(1)

    dispatcher.undo()

    expect(project).toEqual(before)
  })
})

describe('a size that the inherited pattern does not have', () => {
  it.each([-5, 0.5])('is refused at %s mm under a pattern stored at size 0', (scale) => {
    const { project, surface } = inheriting(FACE_UNDER_STORY, 0)
    const treatment = patternAt(FACE_UNDER_STORY.pattern, scale, NEW_COLOR)
    const before = structuredClone(project)
    const dispatcher = dispatcherFor(project)

    const outcome = dispatcher.dispatch(assignSurfaceTreatment(surface, treatment))

    const rejection = rejectionOfOutcome(outcome)
    expect(rejection.rule).toBe('length/positive')
    expect(rejection.detail).toEqual({ label: 'Size', valueMm: scale })
    expect(project).toEqual(before)
    expect(dispatcher.history()).toEqual([])
  })
})
