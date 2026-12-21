import { describe, expect, it } from 'vitest'
import type { Porch, PorchSupports } from '../../model/porch'
import type { Project } from '../../model/types'
import { samplePorch } from '../../porch/porch-samples-test-support'
import {
  SET_PORCH_PARAMETERS,
  removePorch,
  setPorchOutline,
  setPorchParameters,
  type PorchParameters,
} from './porch-commands'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  groundPorches,
  porchDispatcher,
  projectWithPorches,
  refusalOf,
} from './porch-commands-test-support'

const NEW_DECK_DROP_MM = 300
const NEW_PLATE_HEIGHT_MM = 2600
const NEW_PITCH = 0.5
const NEW_OVERHANG_MM = 200
const NEW_RAILING_HEIGHT_MM = 1000
const SCRUB_PITCHES = [0.3, 0.35, 0.4, 0.45, 0.5]
const EXTENSIONS = { houseNote: 'kept' }
/** Just past the largest pitch the porch rules allow. */
const TOO_STEEP_PITCH = 5.01
/** Wider than the porch is deep, so its column line cannot keep an edge one pier wide. */
const PIER_WIDER_THAN_PORCH_MM = 5000
const PIER_ABOVE_WALL_HEIGHT_MM = 3000
const LOW_PLATE_HEIGHT_MM = 600
const PIER_ABOVE_LOW_PLATE_MM = 900
const PIER_ERROR = /Porch pier top is at or above the bottom of the porch beam/

function sampleSupports(): PorchSupports {
  const { supports } = samplePorch()
  if (!supports) throw new Error('The sample porch has supports')
  return supports
}

const PARAMETERS: PorchParameters = {
  deckDrop: NEW_DECK_DROP_MM,
  plateHeight: NEW_PLATE_HEIGHT_MM,
  wallTie: 'column',
  supports: { ...sampleSupports(), shape: 'round', pierHeight: 100 },
  railing: { height: NEW_RAILING_HEIGHT_MM },
  roof: { pitch: NEW_PITCH, overhang: NEW_OVERHANG_MM },
}

/** A porch with a name, a ledger tie, and extensions, so an edit can show what else stays. */
function namedPorch(id: string): Porch {
  return samplePorch({ id, name: 'Front porch', wallTie: 'ledger', extensions: EXTENSIONS })
}

function porchOnGround(project: Project, id = 'porch-sample'): Porch | undefined {
  return groundPorches(project)?.find((porch) => porch.id === id)
}

function withPitch(pitch: number): PorchParameters {
  return { ...PARAMETERS, roof: { pitch, overhang: NEW_OVERHANG_MM } }
}

describe('setPorchParameters', () => {
  it('carries its type, its description, and the floor, porch, and parameters it was given', () => {
    const command = setPorchParameters(GROUND_FLOOR_ID, 'porch-sample', PARAMETERS)

    expect(command.type).toBe(SET_PORCH_PARAMETERS)
    expect(command.type).toBe('floor/set-porch-parameters')
    expect(command.params).toEqual({
      floorId: GROUND_FLOOR_ID,
      porchId: 'porch-sample',
      parameters: PARAMETERS,
    })
    expect(command.description).toBe('Set porch parameters')
  })

  it('replaces the six values and keeps the outline, steps, name, and extensions', () => {
    const porch = namedPorch('porch-sample')
    const project = projectWithPorches({ ground: [porch] })

    porchDispatcher(project).dispatch(
      setPorchParameters(GROUND_FLOOR_ID, 'porch-sample', PARAMETERS),
    )

    expect(porchOnGround(project)).toEqual({ ...porch, ...PARAMETERS })
  })

  it('keeps the id, name, and outline when the parameters carry the keys of another porch', () => {
    const project = projectWithPorches({
      ground: [samplePorch(), samplePorch({ id: 'porch-other' })],
    })
    const fromOther: PorchParameters = {
      ...samplePorch({ id: 'porch-other', name: 'Back' }),
      deckDrop: NEW_DECK_DROP_MM,
    }

    porchDispatcher(project).dispatch(
      setPorchParameters(GROUND_FLOOR_ID, 'porch-sample', fromOther),
    )

    const stored = porchOnGround(project)
    expect(stored?.id).toBe('porch-sample')
    expect(stored?.name).toBeUndefined()
    expect(stored?.outline).toEqual(samplePorch().outline)
    expect(stored?.deckDrop).toBe(NEW_DECK_DROP_MM)
    expect(groundPorches(project)?.map((porch) => porch.id)).toEqual([
      'porch-sample',
      'porch-other',
    ])
  })

  it.each(['plateHeight', 'wallTie', 'supports', 'railing', 'roof'])(
    'leaves a porch with no %s key when the parameters name none',
    (key) => {
      const project = projectWithPorches({ ground: [namedPorch('porch-sample')] })

      porchDispatcher(project).dispatch(
        setPorchParameters(GROUND_FLOOR_ID, 'porch-sample', { deckDrop: NEW_DECK_DROP_MM }),
      )

      const stored = porchOnGround(project)
      expect(stored).toBeDefined()
      expect(stored).not.toHaveProperty(key)
    },
  )

  it('leaves the other porches of the floor and the other floor as they were', () => {
    const other = samplePorch({ id: 'porch-other' })
    const project = projectWithPorches({ ground: [samplePorch(), other] })
    const upperBefore = project.floors[1]

    porchDispatcher(project).dispatch(
      setPorchParameters(GROUND_FLOOR_ID, 'porch-sample', PARAMETERS),
    )

    expect(porchOnGround(project, 'porch-other')).toBe(other)
    expect(project.floors[1]).toBe(upperBefore)
  })

  it('takes back the old values with one undo and restores the new ones with one redo', () => {
    const porch = namedPorch('porch-sample')
    const project = projectWithPorches({ ground: [porch] })
    const dispatcher = porchDispatcher(project)
    dispatcher.dispatch(setPorchParameters(GROUND_FLOOR_ID, 'porch-sample', PARAMETERS))

    dispatcher.undo()
    expect(porchOnGround(project)).toStrictEqual(porch)

    dispatcher.redo()
    expect(porchOnGround(project)).toStrictEqual({ ...porch, ...PARAMETERS })
  })

  it('brings back the cleared values with one undo of an edit that named none', () => {
    const porch = namedPorch('porch-sample')
    const project = projectWithPorches({ ground: [porch] })
    const dispatcher = porchDispatcher(project)
    dispatcher.dispatch(
      setPorchParameters(GROUND_FLOOR_ID, 'porch-sample', { deckDrop: NEW_DECK_DROP_MM }),
    )

    dispatcher.undo()

    expect(porchOnGround(project)).toStrictEqual(porch)
  })
})

describe('setPorchParameters as one undo step for a scrub', () => {
  it('undoes five commands in a row for one porch back to the first values', () => {
    const porch = samplePorch()
    const project = projectWithPorches({ ground: [porch] })
    const dispatcher = porchDispatcher(project)

    for (const pitch of SCRUB_PITCHES) {
      dispatcher.dispatch(setPorchParameters(GROUND_FLOOR_ID, 'porch-sample', withPitch(pitch)))
    }
    expect(porchOnGround(project)?.roof?.pitch).toBe(SCRUB_PITCHES.at(-1))

    dispatcher.undo()
    expect(porchOnGround(project)).toStrictEqual(porch)

    dispatcher.redo()
    expect(porchOnGround(project)).toStrictEqual({
      ...porch,
      ...withPitch(SCRUB_PITCHES.at(-1) ?? 0),
    })
  })

  it('starts a new step for a command on another porch', () => {
    const project = projectWithPorches({
      ground: [samplePorch(), samplePorch({ id: 'porch-other' })],
    })
    const dispatcher = porchDispatcher(project)
    dispatcher.dispatch(setPorchParameters(GROUND_FLOOR_ID, 'porch-sample', PARAMETERS))
    dispatcher.dispatch(setPorchParameters(GROUND_FLOOR_ID, 'porch-other', PARAMETERS))

    dispatcher.undo()

    expect(porchOnGround(project)).toEqual({ ...samplePorch(), ...PARAMETERS })
    expect(porchOnGround(project, 'porch-other')).toEqual(samplePorch({ id: 'porch-other' }))
  })

  // Dispatch cannot build this document, because porch ids share one namespace across the
  // building. A loaded file can, and only this test catches a coalescer that drops the floor id.
  it('starts a new step for a porch with the same id on another floor', () => {
    const project = projectWithPorches({ ground: [samplePorch()], upper: [samplePorch()] })
    const dispatcher = porchDispatcher(project)
    dispatcher.dispatch(setPorchParameters(GROUND_FLOOR_ID, 'porch-sample', PARAMETERS))
    dispatcher.dispatch(setPorchParameters(UPPER_FLOOR_ID, 'porch-sample', PARAMETERS))

    dispatcher.undo()

    expect(porchOnGround(project)).toEqual({ ...samplePorch(), ...PARAMETERS })
    expect(project.floors[1]?.porches).toEqual([samplePorch()])
  })

  it('starts a new step after a command of another type in between', () => {
    const project = projectWithPorches({
      ground: [samplePorch(), samplePorch({ id: 'porch-other' })],
    })
    const dispatcher = porchDispatcher(project)
    dispatcher.dispatch(
      setPorchParameters(GROUND_FLOOR_ID, 'porch-sample', withPitch(SCRUB_PITCHES[0] ?? 1)),
    )
    dispatcher.dispatch(removePorch(GROUND_FLOOR_ID, 'porch-other'))
    dispatcher.dispatch(setPorchParameters(GROUND_FLOOR_ID, 'porch-sample', PARAMETERS))

    dispatcher.undo()

    expect(porchOnGround(project)?.roof?.pitch).toBe(SCRUB_PITCHES[0])
  })

  it('does not merge with a command of another type that names the same floor and porch', () => {
    const edit = setPorchParameters(GROUND_FLOOR_ID, 'porch-sample', PARAMETERS)

    expect(edit.coalesceWith?.(removePorch(GROUND_FLOOR_ID, 'porch-sample'))).toBeNull()
    expect(
      edit.coalesceWith?.(setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', samplePorch().outline)),
    ).toBeNull()
  })
})

describe('setPorchParameters when the parameters do not fit', () => {
  it.each([
    {
      label: 'a roof pitch above the largest allowed',
      parameters: withPitch(TOO_STEEP_PITCH),
      rule: 'roof/pitch-range',
      message: /pitch/i,
    },
    {
      label: 'a plate height of zero',
      parameters: { ...PARAMETERS, plateHeight: 0 },
      rule: 'porch/plate-height',
      message: /plate height/i,
    },
    {
      label: 'a negative deck drop',
      parameters: { ...PARAMETERS, deckDrop: -1 },
      rule: 'porch/deck-drop',
      message: /deck drop/i,
    },
    {
      label: 'a pier width that the porch is too small for',
      parameters: {
        ...PARAMETERS,
        supports: { ...sampleSupports(), pierWidth: PIER_WIDER_THAN_PORCH_MM },
      },
      rule: 'porch/column-line',
      message: /column line/i,
    },
    {
      label: 'a pier that rises above the beam on the wall height of the floor',
      parameters: {
        deckDrop: samplePorch().deckDrop,
        supports: { ...sampleSupports(), pierHeight: PIER_ABOVE_WALL_HEIGHT_MM },
      },
      rule: 'porch/pier-below-beam',
      message: PIER_ERROR,
    },
    {
      label: 'a plate height lowered under a pier',
      parameters: {
        deckDrop: 0,
        plateHeight: LOW_PLATE_HEIGHT_MM,
        supports: { ...sampleSupports(), pierHeight: PIER_ABOVE_LOW_PLATE_MM },
      },
      rule: 'porch/pier-below-beam',
      message: PIER_ERROR,
    },
  ])('rejects and changes nothing for $label', ({ parameters, rule, message }) => {
    const project = projectWithPorches({ ground: [samplePorch()] })
    const before = structuredClone(project)

    const rejection = refusalOf(
      porchDispatcher(project),
      setPorchParameters(GROUND_FLOOR_ID, 'porch-sample', parameters),
    )

    expect(rejection.rule).toBe(rule)
    expect(rejection.message).toMatch(message)
    expect(project).toStrictEqual(before)
  })

  it.each([
    {
      label: 'a floor id that does not exist',
      floorId: 'floor-missing',
      porchId: 'porch-sample',
      rule: 'floor/missing',
      message: /Floor floor-missing does not exist/,
    },
    {
      label: 'a porch id that is not on the floor',
      floorId: GROUND_FLOOR_ID,
      porchId: 'p9',
      rule: 'porch/not-on-floor',
      message: /Porch p9 is not on floor/,
    },
    {
      label: 'a porch id that is on another floor',
      floorId: UPPER_FLOOR_ID,
      porchId: 'porch-sample',
      rule: 'porch/not-on-floor',
      message: /Porch porch-sample is not on floor/,
    },
  ])('rejects and changes nothing for $label', ({ floorId, porchId, rule, message }) => {
    const project = projectWithPorches({ ground: [samplePorch()] })
    const before = structuredClone(project)

    const rejection = refusalOf(
      porchDispatcher(project),
      setPorchParameters(floorId, porchId, PARAMETERS),
    )

    expect(rejection.rule).toBe(rule)
    expect(rejection.message).toMatch(message)
    expect(project).toStrictEqual(before)
  })
})
