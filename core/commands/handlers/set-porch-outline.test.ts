import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { solidTreatment, surfaceKey } from '../../model/paint'
import type { Porch, PorchEdge } from '../../model/porch'
import type { Project } from '../../model/types'
import { samplePorch } from '../../porch/porch-samples-test-support'
import { SET_PORCH_OUTLINE, removePorch, setPorchOutline } from './porch-commands'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  groundPorches,
  porchDispatcher,
  projectWithPorches,
  refusalCause,
} from './porch-commands-test-support'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')

const SAMPLE_LENGTH_MM = 6000
const DEPTH_MM = 2400
const LONGER_MM = 7000
const LONGEST_MM = 8000
const LONGEST_OF_ALL_MM = 9000
/** Shorter than the 3000 mm at which the sample flight sits, so the flight falls off the edge. */
const SHORT_SOUTH_MM = 2000

/** The sample rectangle `lengthMm` long, counterclockwise, with the same edge ids as the sample. */
function outlineOf(lengthMm: number): PorchEdge[] {
  return [
    { id: 'south', start: { x: 0, y: 0 }, kind: 'open' },
    { id: 'east', start: { x: lengthMm, y: 0 }, kind: 'open' },
    { id: 'north', start: { x: lengthMm, y: DEPTH_MM }, kind: 'attached' },
    { id: 'west', start: { x: 0, y: DEPTH_MM }, kind: 'open' },
  ]
}

/** The sample rectangle wound clockwise: the south edge starts at its east end. */
function clockwiseOutline(): PorchEdge[] {
  return [
    { id: 'west', start: { x: 0, y: 0 }, kind: 'open' },
    { id: 'north', start: { x: 0, y: DEPTH_MM }, kind: 'attached' },
    { id: 'east', start: { x: SAMPLE_LENGTH_MM, y: DEPTH_MM }, kind: 'open' },
    { id: 'south', start: { x: SAMPLE_LENGTH_MM, y: 0 }, kind: 'open' },
  ]
}

function withSouthKind(outline: PorchEdge[], kind: PorchEdge['kind']): PorchEdge[] {
  return outline.map((edge) => (edge.id === 'south' ? { ...edge, kind } : edge))
}

/** The sample without its west side: a triangle with the house on the long side. */
function triangleOutline(): PorchEdge[] {
  return outlineOf(SAMPLE_LENGTH_MM).filter((edge) => edge.id !== 'west')
}

/** Five corners with the fifth pushed inward, so the outline is not convex. */
function dentedOutline(): PorchEdge[] {
  const corners = [
    { x: 0, y: 0 },
    { x: SAMPLE_LENGTH_MM, y: 0 },
    { x: SAMPLE_LENGTH_MM, y: DEPTH_MM },
    { x: SAMPLE_LENGTH_MM / 2, y: DEPTH_MM / 2 },
    { x: 0, y: DEPTH_MM },
  ]
  return corners.map((start, index) => ({
    id: ['south', 'east', 'north', 'dent', 'west'][index] ?? `edge-${index}`,
    start,
    kind: index === 2 ? 'attached' : 'open',
  }))
}

/** The sample outline with its south edge ending at 2000 mm, short of its flight. */
function outlineShorteningSouth(): PorchEdge[] {
  return outlineOf(SHORT_SOUTH_MM)
}

function porchOnGround(project: Project, id = 'porch-sample'): Porch | undefined {
  return groundPorches(project)?.find((porch) => porch.id === id)
}

function namedPorch(id: string): Porch {
  return samplePorch({ id, name: 'Front porch', wallTie: 'ledger' })
}

describe('setPorchOutline', () => {
  it('carries its type, its description, and the floor, porch, and outline it was given', () => {
    const outline = outlineOf(LONGER_MM)

    const command = setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outline)

    expect(command.type).toBe(SET_PORCH_OUTLINE)
    expect(command.type).toBe('floor/set-porch-outline')
    expect(command.params).toEqual({
      floorId: GROUND_FLOOR_ID,
      porchId: 'porch-sample',
      outline,
    })
    expect(command.description).toBe('Set porch outline')
  })

  it('replaces the outline and keeps every other field of the porch', () => {
    const porch = namedPorch('porch-sample')
    const project = projectWithPorches({ ground: [porch] })

    porchDispatcher(project).dispatch(
      setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outlineOf(LONGER_MM)),
    )

    expect(porchOnGround(project)).toEqual({ ...porch, outline: outlineOf(LONGER_MM) })
  })

  it('leaves the other porches of the floor and the other floor as they were', () => {
    const other = samplePorch({ id: 'porch-other' })
    const project = projectWithPorches({ ground: [samplePorch(), other] })
    const upperBefore = project.floors[1]

    porchDispatcher(project).dispatch(
      setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outlineOf(LONGER_MM)),
    )

    expect(porchOnGround(project, 'porch-other')).toBe(other)
    expect(project.floors[1]).toBe(upperBefore)
  })

  it('keeps an off-center flight in place when the outline is set clockwise', () => {
    const OFF_CENTER_POSITION_MM = 1000
    const [flight] = samplePorch().steps
    const porch = samplePorch({ steps: [{ ...flight!, position: OFF_CENTER_POSITION_MM }] })
    const project = projectWithPorches({ ground: [porch] })

    porchDispatcher(project).dispatch(
      setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', clockwiseOutline()),
    )

    expect(porchOnGround(project)).toEqual({ ...porch, outline: samplePorch().outline })
  })

  // A file can store a porch clockwise, and then its flight positions run along the clockwise
  // edges. Each case names the flight's stored position and the position along the edge once the
  // loop is counterclockwise, so the flight stays at the same place in plan.
  it.each([
    { label: 'south', edgeId: 'south', storedMm: 5000, windedMm: 1000 },
    { label: 'west', edgeId: 'west', storedMm: 600, windedMm: 1800 },
  ])(
    'keeps a flight on the $label edge in place when the porch was stored clockwise',
    ({ edgeId, storedMm, windedMm }) => {
      const sample = samplePorch()
      const [flight] = sample.steps
      const porch: Porch = {
        ...sample,
        outline: clockwiseOutline(),
        steps: [{ ...flight!, edgeId, position: storedMm }],
      }
      const project = projectWithPorches({ ground: [porch] })

      porchDispatcher(project).dispatch(
        setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outlineOf(SAMPLE_LENGTH_MM)),
      )

      expect(porchOnGround(project)?.steps).toEqual([{ ...flight!, edgeId, position: windedMm }])
    },
  )

  it('takes back the old outline with one undo and restores the new one with one redo', () => {
    const porch = samplePorch()
    const project = projectWithPorches({ ground: [porch] })
    const dispatcher = porchDispatcher(project)
    dispatcher.dispatch(setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outlineOf(LONGER_MM)))

    dispatcher.undo()
    expect(porchOnGround(project)).toEqual(porch)

    dispatcher.redo()
    expect(porchOnGround(project)?.outline).toEqual(outlineOf(LONGER_MM))
  })

  it('keeps the paint key of an edge that left the outline', () => {
    const westRoofKey = surfaceKey({ kind: 'porch-roof', porchId: 'porch-sample', edgeId: 'west' })
    const project = projectWithPorches({ ground: [samplePorch()] })
    project.paint = { [westRoofKey]: SAGE }
    const paintBefore = project.paint

    porchDispatcher(project).dispatch(
      setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', triangleOutline()),
    )

    expect(project.paint).toBe(paintBefore)
    expect(Object.keys(project.paint)).toEqual([westRoofKey])
  })
})

describe('setPorchOutline as one undo step for a drag', () => {
  it('undoes three commands in a row for one porch back to the first outline', () => {
    const porch = samplePorch()
    const project = projectWithPorches({ ground: [porch] })
    const dispatcher = porchDispatcher(project)

    dispatcher.dispatch(setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outlineOf(LONGER_MM)))
    dispatcher.dispatch(setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outlineOf(LONGEST_MM)))
    dispatcher.dispatch(
      setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outlineOf(LONGEST_OF_ALL_MM)),
    )
    expect(porchOnGround(project)?.outline).toEqual(outlineOf(LONGEST_OF_ALL_MM))

    dispatcher.undo()
    expect(porchOnGround(project)).toEqual(porch)

    dispatcher.redo()
    expect(porchOnGround(project)?.outline).toEqual(outlineOf(LONGEST_OF_ALL_MM))
  })

  it('starts a new step for a command on another porch', () => {
    const project = projectWithPorches({
      ground: [samplePorch(), samplePorch({ id: 'porch-other' })],
    })
    const dispatcher = porchDispatcher(project)
    dispatcher.dispatch(setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outlineOf(LONGER_MM)))
    dispatcher.dispatch(setPorchOutline(GROUND_FLOOR_ID, 'porch-other', outlineOf(LONGER_MM)))

    dispatcher.undo()

    expect(porchOnGround(project)?.outline).toEqual(outlineOf(LONGER_MM))
    expect(porchOnGround(project, 'porch-other')).toEqual(samplePorch({ id: 'porch-other' }))
  })

  // Dispatch cannot build this document, because porch ids share one namespace across the
  // building. A loaded file can, and only this test catches a coalescer that drops the floor id.
  it('starts a new step for a porch with the same id on another floor', () => {
    const project = projectWithPorches({ ground: [samplePorch()], upper: [samplePorch()] })
    const dispatcher = porchDispatcher(project)
    dispatcher.dispatch(setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outlineOf(LONGER_MM)))
    dispatcher.dispatch(setPorchOutline(UPPER_FLOOR_ID, 'porch-sample', outlineOf(LONGER_MM)))

    dispatcher.undo()

    expect(porchOnGround(project)?.outline).toEqual(outlineOf(LONGER_MM))
    expect(project.floors[1]?.porches).toEqual([samplePorch()])
  })

  it('starts a new step after a command of another type in between', () => {
    const project = projectWithPorches({
      ground: [samplePorch(), samplePorch({ id: 'porch-other' })],
    })
    const dispatcher = porchDispatcher(project)
    dispatcher.dispatch(setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outlineOf(LONGER_MM)))
    dispatcher.dispatch(removePorch(GROUND_FLOOR_ID, 'porch-other'))
    dispatcher.dispatch(setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outlineOf(LONGEST_MM)))

    dispatcher.undo()

    expect(porchOnGround(project)?.outline).toEqual(outlineOf(LONGER_MM))
  })

  it('does not merge with a command of another type that names the same floor and porch', () => {
    const edit = setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outlineOf(LONGER_MM))

    expect(edit.coalesceWith?.(removePorch(GROUND_FLOOR_ID, 'porch-sample'))).toBeNull()
  })

  it.each([undefined, null])(
    'does not merge with a command of another type whose params are %s',
    (params) => {
      const edit = setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outlineOf(LONGER_MM))

      expect(edit.coalesceWith?.({ type: 'other/thing', params, description: 'Other' })).toBeNull()
    },
  )
})

describe('setPorchOutline when the outline does not fit', () => {
  it.each([
    [
      'an outline that shortens the south edge short of its flight',
      outlineShorteningSouth(),
      /lie within edge/i,
    ],
    [
      'an outline that makes the edge with the flight an attached edge',
      withSouthKind(outlineOf(SAMPLE_LENGTH_MM), 'attached'),
      /attached/i,
    ],
    ['an outline that is not convex', dentedOutline(), /convex/],
  ])('throws and changes nothing for %s', (_label, outline, cause) => {
    const project = projectWithPorches({ ground: [samplePorch()] })
    const before = structuredClone(project)

    const thrown = refusalCause(
      porchDispatcher(project),
      setPorchOutline(GROUND_FLOOR_ID, 'porch-sample', outline),
    )

    expect(thrown.message).toMatch(cause)
    expect(project).toStrictEqual(before)
  })

  it.each([
    {
      label: 'a floor id that does not exist',
      floorId: 'floor-missing',
      porchId: 'porch-sample',
      cause: /Floor floor-missing does not exist/,
    },
    {
      label: 'a porch id that is not on the floor',
      floorId: GROUND_FLOOR_ID,
      porchId: 'p9',
      cause: /Porch p9 is not on floor/,
    },
    {
      label: 'a porch id that is on another floor',
      floorId: UPPER_FLOOR_ID,
      porchId: 'porch-sample',
      cause: /Porch porch-sample is not on floor/,
    },
  ])('throws and changes nothing for $label', ({ floorId, porchId, cause }) => {
    const project = projectWithPorches({ ground: [samplePorch()] })
    const before = structuredClone(project)

    const thrown = refusalCause(
      porchDispatcher(project),
      setPorchOutline(floorId, porchId, outlineOf(LONGER_MM)),
    )

    expect(thrown.message).toMatch(cause)
    expect(project).toStrictEqual(before)
  })
})
