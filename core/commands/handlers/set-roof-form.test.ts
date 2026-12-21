import { describe, expect, it } from 'vitest'
import type { Roof, RoofBreak, RoofEdgeKind } from '../../model/roof'
import type { Project } from '../../model/types'
import * as core from '../../index'
import { boxRoof } from '../testing/box-roof'
import { SET_ROOF_FORM, setRoofForm, setRoofParameters } from './roof-commands'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  projectWithRoofs,
  refusalOf,
  roofDispatcher,
} from './roof-commands-test-support'

const PLATE_HEIGHT_MM = 2700
const STEEP_PITCH = 0.75
const SMALL_OVERHANG_MM = 300
const SMALL_RAKE_OVERHANG_MM = 200
const BREAK_HEIGHT_MM = 1000
const GENTLE_PITCH_ABOVE = 0.25
const SOUTH = 'r1-south'
const EAST = 'r1-east'
const NORTH = 'r1-north'
const WEST = 'r1-west'
const MISSING = 'r1-missing'
/** Far enough south of the first roof that the two never overlap. */
const SECOND_ROOF_SOUTH_MM = 20_000
const GABLE_ENDS: Record<string, RoofEdgeKind> = { [EAST]: 'gable', [WEST]: 'gable' }
const BREAK: RoofBreak = { height: BREAK_HEIGHT_MM, pitchAbove: GENTLE_PITCH_ABOVE }

const PARAMETERS = {
  pitch: STEEP_PITCH,
  overhang: SMALL_OVERHANG_MM,
  rakeOverhang: SMALL_RAKE_OVERHANG_MM,
  plateHeight: PLATE_HEIGHT_MM,
}

/** The four parameters of a gambrel-like form: one gentle break above the steep lower plane. */
function parametersWithBreak(pitchAbove = GENTLE_PITCH_ABOVE) {
  return { ...PARAMETERS, profile: { breaks: [{ ...BREAK, pitchAbove }] } }
}

/** The box roof with a name and a plate height, so a form edit can show what else stays. */
function hipRoof(): Roof {
  return { ...boxRoof('r1'), name: 'Main block', plateHeight: PLATE_HEIGHT_MM }
}

/** The same roof with the kind of each named edge replaced. */
function withKinds(roof: Roof, kinds: Record<string, RoofEdgeKind>): Roof {
  return {
    ...roof,
    outline: roof.outline.map((edge) => ({ ...edge, kind: kinds[edge.id] ?? edge.kind })),
  }
}

function groundRoof(project: Project): Roof | undefined {
  return project.floors[0]?.roofs?.find((roof) => roof.id === 'r1')
}

function kindsOf(roof: Roof | undefined): (RoofEdgeKind | undefined)[] {
  return roof?.outline.map((edge) => edge.kind) ?? []
}

/** The roof as the form edit leaves it: new kinds and the four values with the break. */
function gambrelRoof(roof: Roof): Roof {
  return { ...withKinds(roof, GABLE_ENDS), ...PARAMETERS, profile: { breaks: [BREAK] } }
}

describe('setRoofForm', () => {
  it('carries its type and the floor, roof, kinds, and parameters it was given', () => {
    const form = { kinds: GABLE_ENDS, parameters: parametersWithBreak() }
    const command = setRoofForm(GROUND_FLOOR_ID, 'r1', form)

    expect(command.type).toBe(SET_ROOF_FORM)
    expect(command.type).toBe('floor/set-roof-form')
    expect(command.params).toEqual({
      floorId: GROUND_FLOOR_ID,
      roofId: 'r1',
      kinds: GABLE_ENDS,
      parameters: parametersWithBreak(),
    })
  })

  it('is exported from the core entry point', () => {
    expect(core.SET_ROOF_FORM).toBe('floor/set-roof-form')
    expect(core.setRoofForm).toBe(setRoofForm)
  })

  it('sets the edge kinds, the parameters, and the break together and keeps every other field', () => {
    const hip = hipRoof()
    const project = projectWithRoofs([hip])
    const form = { kinds: GABLE_ENDS, parameters: parametersWithBreak() }

    roofDispatcher(project).dispatch(setRoofForm(GROUND_FLOOR_ID, 'r1', form))

    expect(groundRoof(project)).toStrictEqual(gambrelRoof(hip))
  })

  it('keeps the kind of an edge that is not named', () => {
    const hip = withKinds(hipRoof(), { [SOUTH]: 'abutting' })
    const project = projectWithRoofs([hip])
    const form = { kinds: { [EAST]: 'gable' as const }, parameters: parametersWithBreak() }

    roofDispatcher(project).dispatch(setRoofForm(GROUND_FLOOR_ID, 'r1', form))

    expect(kindsOf(groundRoof(project))).toEqual(['abutting', 'gable', 'eave', 'eave'])
  })

  it('clears the profile of a roof that has one when the parameters carry none', () => {
    const gambrel = gambrelRoof(hipRoof())
    const project = projectWithRoofs([gambrel])
    const hipKinds = { [EAST]: 'eave' as const, [WEST]: 'eave' as const }

    roofDispatcher(project).dispatch(
      setRoofForm(GROUND_FLOOR_ID, 'r1', { kinds: hipKinds, parameters: PARAMETERS }),
    )

    const result = groundRoof(project)
    expect(result).not.toHaveProperty('profile')
    expect(kindsOf(result)).toEqual(['eave', 'eave', 'eave', 'eave'])
  })

  it('puts back both the kinds and the parameters with one undo and sets both again with one redo', () => {
    const hip = hipRoof()
    const project = projectWithRoofs([hip])
    const dispatcher = roofDispatcher(project)
    const form = { kinds: GABLE_ENDS, parameters: parametersWithBreak() }
    dispatcher.dispatch(setRoofForm(GROUND_FLOOR_ID, 'r1', form))

    dispatcher.undo()
    expect(groundRoof(project)).toStrictEqual(hip)

    dispatcher.redo()
    expect(groundRoof(project)).toStrictEqual(gambrelRoof(hip))
  })

  it('makes a form edit after a parameter edit two undo steps', () => {
    const hip = hipRoof()
    const project = projectWithRoofs([hip])
    const dispatcher = roofDispatcher(project)
    dispatcher.dispatch(setRoofParameters(GROUND_FLOOR_ID, 'r1', PARAMETERS))
    const afterParameters = structuredClone(groundRoof(project))
    const form = { kinds: GABLE_ENDS, parameters: parametersWithBreak() }
    dispatcher.dispatch(setRoofForm(GROUND_FLOOR_ID, 'r1', form))

    dispatcher.undo()
    expect(groundRoof(project)).toStrictEqual(afterParameters)

    dispatcher.undo()
    expect(groundRoof(project)).toStrictEqual(hip)
  })

  it('leaves the other roofs of the floor and the other floors as they were', () => {
    const other = boxRoof('r2', { southMm: SECOND_ROOF_SOUTH_MM })
    const project = projectWithRoofs([hipRoof(), other])
    const upperBefore = project.floors[1]
    const form = { kinds: GABLE_ENDS, parameters: parametersWithBreak() }

    roofDispatcher(project).dispatch(setRoofForm(GROUND_FLOOR_ID, 'r1', form))

    expect(project.floors[0]?.roofs?.find((roof) => roof.id === 'r2')).toBe(other)
    expect(project.floors[1]).toBe(upperBefore)
  })
})

describe('setRoofForm when the form does not fit', () => {
  it.each([
    {
      label: 'an edge id that is not in the outline, with parameters that fit',
      kinds: { [MISSING]: 'gable' } as Record<string, RoofEdgeKind>,
      parameters: parametersWithBreak(),
      rule: 'roof/no-such-edge',
      message: new RegExp(MISSING),
    },
    {
      label: 'an empty kinds record',
      kinds: {} as Record<string, RoofEdgeKind>,
      parameters: parametersWithBreak(),
      rule: 'roof/edge-kinds-empty',
      message: /needs an edge/,
    },
    {
      label: 'kinds that leave no eave, with parameters that fit',
      kinds: { [SOUTH]: 'gable', [EAST]: 'gable', [NORTH]: 'gable', [WEST]: 'gable' } as Record<
        string,
        RoofEdgeKind
      >,
      parameters: parametersWithBreak(),
      rule: 'roof/needs-eave',
      message: /at least one eave edge/,
    },
    {
      label: 'a pitch above equal to the pitch, with kinds that fit',
      kinds: GABLE_ENDS,
      parameters: parametersWithBreak(STEEP_PITCH),
      rule: 'roof/upper-pitch',
      message: /upper pitch/i,
    },
    {
      label: 'a break height of 0, with kinds that fit',
      kinds: GABLE_ENDS,
      parameters: { ...PARAMETERS, profile: { breaks: [{ ...BREAK, height: 0 }] } },
      rule: 'roof/break-height',
      message: /break height/i,
    },
  ])('rejects and changes nothing for $label', ({ kinds, parameters, rule, message }) => {
    const project = projectWithRoofs([hipRoof()])
    const before = structuredClone(project)

    const rejection = refusalOf(
      roofDispatcher(project),
      setRoofForm(GROUND_FLOOR_ID, 'r1', { kinds, parameters }),
    )

    expect(rejection.rule).toBe(rule)
    expect(rejection.message).toMatch(message)
    expect(project).toStrictEqual(before)
  })

  it.each([
    {
      label: 'a floor id that does not exist',
      floorId: 'floor-missing',
      roofId: 'r1',
      rule: 'floor/missing',
      message: /Floor floor-missing does not exist/,
    },
    {
      label: 'a roof id that is not on the floor',
      floorId: GROUND_FLOOR_ID,
      roofId: 'r9',
      rule: 'roof/not-on-floor',
      message: /Roof r9 is not on floor/,
    },
    {
      label: 'a roof id that is on another floor',
      floorId: UPPER_FLOOR_ID,
      roofId: 'r1',
      rule: 'roof/not-on-floor',
      message: /Roof r1 is not on floor/,
    },
  ])('rejects and changes nothing for $label', ({ floorId, roofId, rule, message }) => {
    const project = projectWithRoofs([hipRoof()])
    const before = structuredClone(project)
    const form = { kinds: GABLE_ENDS, parameters: parametersWithBreak() }

    const rejection = refusalOf(roofDispatcher(project), setRoofForm(floorId, roofId, form))

    expect(rejection.rule).toBe(rule)
    expect(rejection.message).toMatch(message)
    expect(project).toStrictEqual(before)
  })
})
