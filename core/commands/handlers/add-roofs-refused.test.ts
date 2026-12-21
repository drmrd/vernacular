import { describe, expect, it } from 'vitest'
import { samplePorch } from '../../porch/porch-samples-test-support'
import type { RuleName } from '../../model/rejection'
import type { Roof } from '../../model/roof'
import { addRoofs } from './roof-commands'
import { boxRoof } from '../testing/box-roof'
import { sampleRoofTooThinForAFace } from '../../roof/roof-samples-test-support'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  projectWithRoofs,
  refusalOf,
  roofDispatcher,
} from './roof-commands-test-support'

function withEdgeId(roof: Roof, id: string): Roof {
  return {
    ...roof,
    outline: roof.outline.map((edge, index) => (index === 0 ? { ...edge, id } : edge)),
  }
}

const REFUSED_COMMANDS: {
  label: string
  floorId: string
  roofs: Roof[]
  existing: Roof[]
  rule: RuleName
  message: RegExp
}[] = [
  {
    label: 'a floor id that does not exist',
    floorId: 'floor-missing',
    roofs: [boxRoof('r1')],
    existing: [],
    rule: 'floor/missing',
    message: /Floor floor-missing does not exist/,
  },
  {
    label: 'an empty list',
    floorId: GROUND_FLOOR_ID,
    roofs: [],
    existing: [],
    rule: 'roof/none-given',
    message: /at least one roof/,
  },
  {
    label: 'a roof with pitch 0',
    floorId: GROUND_FLOOR_ID,
    roofs: [boxRoof('r1', { pitch: 0 })],
    existing: [],
    rule: 'roof/pitch-range',
    message: /pitch/,
  },
  {
    label: 'a roof id that is already on the floor',
    floorId: GROUND_FLOOR_ID,
    roofs: [boxRoof('r1', { southMm: 20_000 })],
    existing: [boxRoof('r1')],
    rule: 'roof/id-taken',
    message: /Roof id r1 is already on floor floor-ground/,
  },
  {
    label: 'a roof id that is one of two roofs already on the floor',
    floorId: GROUND_FLOOR_ID,
    roofs: [boxRoof('r1', { southMm: 20_000 })],
    existing: [boxRoof('r0'), boxRoof('r1')],
    rule: 'roof/id-taken',
    message: /Roof id r1 is already on floor floor-ground/,
  },
  {
    label: 'a roof id with a colon',
    floorId: GROUND_FLOOR_ID,
    roofs: [boxRoof('r:1')],
    existing: [],
    rule: 'roof/id-separator',
    message: /Roof and edge ids must not contain a colon/,
  },
  {
    label: 'an edge id with a colon',
    floorId: GROUND_FLOOR_ID,
    roofs: [withEdgeId(boxRoof('r1'), 'r1:east')],
    existing: [],
    rule: 'roof/id-separator',
    message: /Roof and edge ids must not contain a colon/,
  },
  {
    label: 'one roof id twice in the command',
    floorId: GROUND_FLOOR_ID,
    roofs: [boxRoof('r1'), boxRoof('r1', { southMm: 20_000 })],
    existing: [],
    rule: 'roof/id-taken',
    message: /Roof id r1 appears twice/,
  },
]

describe('addRoofs when the roofs conflict with the document', () => {
  it('refuses a roof whose outline is too thin to give a face, saying the roof has no face', () => {
    const project = projectWithRoofs()
    const before = structuredClone(project)

    const rejection = refusalOf(
      roofDispatcher(project),
      addRoofs(GROUND_FLOOR_ID, [sampleRoofTooThinForAFace()]),
    )

    expect(rejection.rule).toBe('roof/has-face')
    expect(rejection.message).toMatch(/no face/)
    expect(project).toEqual(before)
  })

  it.each(REFUSED_COMMANDS)('rejects and changes nothing for $label', (refused) => {
    const project = projectWithRoofs(refused.existing)
    const before = structuredClone(project)

    const rejection = refusalOf(roofDispatcher(project), addRoofs(refused.floorId, refused.roofs))

    expect(rejection.rule).toBe(refused.rule)
    expect(rejection.message).toMatch(refused.message)
    expect(project).toEqual(before)
  })

  it('refuses a roof id that is already on another floor', () => {
    const project = projectWithRoofs([boxRoof('r1')])
    const before = structuredClone(project)

    const rejection = refusalOf(
      roofDispatcher(project),
      addRoofs(UPPER_FLOOR_ID, [boxRoof('r1', { southMm: 20_000 })]),
    )

    expect(rejection.rule).toBe('roof/id-taken')
    expect(rejection.message).toMatch(/Roof id r1 is already on floor floor-ground/)
    expect(project).toEqual(before)
  })

  it('refuses a roof id that is already a porch on any floor', () => {
    const project = projectWithRoofs()
    project.floors[1] = { ...project.floors[1]!, porches: [samplePorch()] }
    const before = structuredClone(project)

    const rejection = refusalOf(
      roofDispatcher(project),
      addRoofs(GROUND_FLOOR_ID, [boxRoof('porch-sample')]),
    )

    expect(rejection.rule).toBe('roof/id-taken')
    expect(rejection.message).toMatch(
      /Roof id porch-sample is already a porch on floor floor-upper/,
    )
    expect(project).toEqual(before)
  })

  it('refuses a roof id that is one of two porches on the floor', () => {
    const project = projectWithRoofs()
    project.floors[0] = {
      ...project.floors[0]!,
      porches: [samplePorch({ id: 'porch-other' }), samplePorch()],
    }
    const before = structuredClone(project)

    const rejection = refusalOf(
      roofDispatcher(project),
      addRoofs(GROUND_FLOOR_ID, [boxRoof('porch-sample')]),
    )

    expect(rejection.rule).toBe('roof/id-taken')
    expect(rejection.message).toMatch(
      /Roof id porch-sample is already a porch on floor floor-ground/,
    )
    expect(project).toEqual(before)
  })
})
