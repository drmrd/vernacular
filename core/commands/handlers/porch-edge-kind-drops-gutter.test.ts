import { describe, expect, it } from 'vitest'
import * as core from '../../index'
import type { Porch, PorchEdge } from '../../model/porch'
import { withAttachedEdges } from '../../porch/porch-attachment'
import {
  PORCH_GUTTER,
  withPorchGutters,
  withStoredValues,
} from '../../porch/porch-gutter-samples-test-support'
import { withoutStrayPorchGutters } from '../../porch/porch-gutters'
import { porchResized } from '../../porch/porch-handles'
import { porchOutlineCarriedOver } from '../../porch/porch-outline-carried-over'
import { BAY_NEAR_WEST_END, RECTANGLE } from '../../porch/porch-outline-carried-over-test-support'
import { porchParametersOf, porchParametersWithout } from '../../porch/porch-parameters'
import { porchRoofSides, type PorchRoofSide } from '../../porch/porch-roof-bodies'
import { porchOutlineWithSideKind, porchRoofFormChange } from '../../porch/porch-roof-form'
import { samplePorch } from '../../porch/porch-samples-test-support'
import { porchRoofNodeOf } from '../../scene/porch-reuse-test-support'
import { porchRoofNode } from '../../scene/porch-roof-node'
import {
  setPorchOutline,
  setPorchOutlineAndSteps,
  setPorchParameters,
  setPorchRoofForm,
} from './porch-commands'
import { GROUND_FLOOR_ID } from './porch-commands-test-support'
import {
  guttersOf,
  houseWithPorch,
  storedGutters,
  storedPorch,
} from './set-porch-roof-gutters-test-support'

const PORCH_ID = 'porch-sample'
const OPEN_SIDES = { south: PORCH_GUTTER, east: PORCH_GUTTER, west: PORCH_GUTTER }

/** The sample porch with a box gutter on each of its three eaves. */
function gutteredPorch(overrides: Partial<Porch> = {}): Porch {
  return withPorchGutters(samplePorch(overrides), OPEN_SIDES)
}

function troughEdgeIds(porch: Porch): string[] {
  return porchRoofNodeOf(porch).gutters.floors.map((trough) => trough.edgeId)
}

function eastSideOf(porch: Porch): PorchRoofSide {
  const side = porchRoofSides(porch).find(({ edgeIds }) => edgeIds[0] === 'east')
  if (side === undefined) throw new Error('The porch has no east side')
  return side
}

describe('a porch edge that an outline command makes a gable', () => {
  it.each([
    {
      command: 'the outline command',
      send: (outline: PorchEdge[]) => setPorchOutline(GROUND_FLOOR_ID, PORCH_ID, outline),
    },
    {
      command: 'the outline command with its steps',
      send: (outline: PorchEdge[]) =>
        setPorchOutlineAndSteps(GROUND_FLOOR_ID, PORCH_ID, {
          outline,
          steps: samplePorch().steps ?? [],
        }),
    },
  ])('loses its gutter through $command, and one undo gives both back', ({ send }) => {
    const porch = gutteredPorch()
    const { project, dispatcher } = houseWithPorch(porch)

    dispatcher.dispatch(send(withStoredValues(porch, ['east'], { roofEdge: 'gable' }).outline))

    const kept = withPorchGutters(samplePorch(), { south: PORCH_GUTTER, west: PORCH_GUTTER })
    expect(storedPorch(project).outline).toStrictEqual(
      withStoredValues(kept, ['east'], { roofEdge: 'gable' }).outline,
    )

    dispatcher.undo()

    expect(storedPorch(project)).toStrictEqual(porch)
    expect(dispatcher.canUndo()).toBe(false)
  })
})

describe('a porch edge that the roof form command makes a gable end', () => {
  it('loses its gutter while the eave sides keep theirs, in one undo step', () => {
    const porch = gutteredPorch()
    const change = porchRoofFormChange(porch, 'gable', 'victorian')
    const { project, dispatcher } = houseWithPorch(porch)
    const gableEnds = change.outline.filter((edge) => edge.roofEdge === 'gable')
    expect(gableEnds.map((edge) => edge.id)).toEqual(['south'])
    expect(guttersOf(change.outline)).toStrictEqual(OPEN_SIDES)

    dispatcher.dispatch(setPorchRoofForm(GROUND_FLOOR_ID, PORCH_ID, change))

    expect(storedGutters(project)).toStrictEqual({ east: PORCH_GUTTER, west: PORCH_GUTTER })

    dispatcher.undo()

    expect(storedPorch(project)).toStrictEqual(porch)
    expect(dispatcher.canUndo()).toBe(false)
  })
})

describe('a gutter left on a porch gable, which a command then makes an eave', () => {
  it.each([
    {
      command: 'the roof form command',
      send: (porch: Porch) =>
        setPorchRoofForm(GROUND_FLOOR_ID, PORCH_ID, porchRoofFormChange(porch, 'hip', 'victorian')),
    },
    {
      command: 'the outline command with the kind of one side',
      send: (porch: Porch) =>
        setPorchOutline(
          GROUND_FLOOR_ID,
          PORCH_ID,
          porchOutlineWithSideKind(porch, eastSideOf(porch), 'eave'),
        ),
    },
  ])('does not come back through $command, and one undo gives the porch back', ({ send }) => {
    const porch = withStoredValues(gutteredPorch(), ['east'], { roofEdge: 'gable' })
    const { project, dispatcher } = houseWithPorch(porch)

    dispatcher.dispatch(send(porch))

    const kept = withPorchGutters(samplePorch(), { south: PORCH_GUTTER, west: PORCH_GUTTER })
    expect(storedPorch(project).outline).toStrictEqual(kept.outline)

    dispatcher.undo()

    expect(storedPorch(project)).toStrictEqual(porch)
    expect(dispatcher.canUndo()).toBe(false)
  })
})

describe('a porch edge that the outline command puts against the house', () => {
  it.each([
    { stored: 'the roof edge kind of an eave', values: { roofEdge: 'eave' as const } },
    { stored: 'no roof edge kind', values: {} },
  ])('loses its gutter when it stores $stored', ({ values }) => {
    const porch = gutteredPorch({ steps: [] })
    const attached = { ...values, kind: 'attached' as const }
    const { project, dispatcher } = houseWithPorch(porch)
    const { outline } = withStoredValues(porch, ['south'], attached)

    dispatcher.dispatch(setPorchOutline(GROUND_FLOOR_ID, PORCH_ID, outline))

    expect(troughEdgeIds(storedPorch(project))).toEqual(['east', 'west'])
    const kept = withPorchGutters(samplePorch(), { east: PORCH_GUTTER, west: PORCH_GUTTER })
    expect(storedPorch(project).outline).toStrictEqual(
      withStoredValues(kept, ['south'], attached).outline,
    )
  })
})

describe('the parameters command on a porch with gutters', () => {
  it('keeps them while the roof is off, and the troughs show when the roof is back', () => {
    const porch = gutteredPorch()
    const { project, dispatcher } = houseWithPorch(porch)
    const set = (parameters: ReturnType<typeof porchParametersOf>) =>
      dispatcher.dispatch(setPorchParameters(GROUND_FLOOR_ID, PORCH_ID, parameters))

    set(porchParametersWithout(porch, 'roof'))

    expect(storedPorch(project).outline).toStrictEqual(porch.outline)
    expect(porchRoofNode(storedPorch(project), project.floors[0]!)).toBeUndefined()

    set(porchParametersOf(porch))

    expect(troughEdgeIds(storedPorch(project)).sort()).toEqual(['east', 'south', 'west'])
  })
})

describe('withoutStrayPorchGutters', () => {
  it('is exported from the core entry point', () => {
    expect(core.withoutStrayPorchGutters).toBeTypeOf('function')
    expect(core.withoutStrayPorchGutters).toBe(withoutStrayPorchGutters)
  })

  it('takes the gutter off each edge that is no open eave and returns the other edges', () => {
    const withGable = withStoredValues(gutteredPorch(), ['east'], { roofEdge: 'gable' })
    const { outline } = withStoredValues(withGable, ['north'], {
      roofEdge: 'eave',
      gutter: PORCH_GUTTER,
    })
    const given = structuredClone(outline)

    const [south, east, north, west] = withoutStrayPorchGutters(outline)

    expect(south).toBe(outline[0])
    expect(west).toBe(outline[3])
    expect(guttersOf([east!, north!])).toStrictEqual({})
    expect([east?.roofEdge, north?.roofEdge]).toEqual(['gable', 'eave'])
    expect(outline).toStrictEqual(given)
  })

  it('returns an edge that has no gutter as it was given, whatever its kind', () => {
    const { outline } = withStoredValues(samplePorch(), ['east'], { roofEdge: 'gable' })

    const result = withoutStrayPorchGutters(outline)

    expect(result).toHaveLength(outline.length)
    result.forEach((edge, index) => expect(edge).toBe(outline[index]))
  })
})

describe('a gutter travels with a porch edge that stays open', () => {
  it('through the marking of the edges against the walls', () => {
    const edges = withAttachedEdges(gutteredPorch().outline, [])

    expect(guttersOf(edges)).toStrictEqual(OPEN_SIDES)
  })

  it('through a drag that moves the eave', () => {
    const south = { kind: 'edge', edgeId: 'south' } as const

    const resized = porchResized(gutteredPorch(), south, { x: 3000, y: -600 })

    expect(guttersOf(resized ?? [])).toStrictEqual(OPEN_SIDES)
  })

  it('to both parts of a split edge', () => {
    const previous = RECTANGLE.map((edge) =>
      edge.id === 'south' ? { ...edge, roofEdge: 'eave' as const, gutter: PORCH_GUTTER } : edge,
    )

    const result = porchOutlineCarriedOver(previous, BAY_NEAR_WEST_END)

    // The parts of the south edge are the first and the fifth; the arm lies between them.
    expect(Object.values(guttersOf(result))).toStrictEqual([PORCH_GUTTER, PORCH_GUTTER])
    expect(guttersOf([result[0]!, result[4]!])).toStrictEqual(guttersOf(result))
  })
})
