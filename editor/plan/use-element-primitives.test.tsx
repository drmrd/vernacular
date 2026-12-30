import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { ActiveFloorProvider, EditorSessionProvider, createActiveFloorStore } from '../../bridge'
import {
  BUILTIN_ELEMENT_KINDS,
  assignSurfaceTreatment,
  colorFromHex,
  createChimney,
  createElementKindRegistry,
  createEmptyProject,
  createFloor,
  solidTreatment,
  type ElementKind,
  type PlacedPlanPrimitive,
  type PlanPrimitive,
  type Project,
} from '../../core'
import { samplePorch } from '../../core/porch/porch-samples-test-support'
import { HIP_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { createEditorSession } from '../../session/testing'
import { useElementPrimitives } from './use-element-primitives'

afterEach(cleanup)

const LOWER = 'floor-lower'
const UPPER = 'floor-upper'
const UPPER_ELEVATION = 3000

function houseWithRoofAndStack(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return {
    ...project,
    floors: [
      createFloor('Lower', { id: LOWER, elevation: 0 }),
      {
        ...createFloor('Upper', { id: UPPER, elevation: UPPER_ELEVATION }),
        roofs: [sampleRoof(HIP_KINDS)],
      },
    ],
    chimneys: [createChimney({ id: 'stack', position: { x: 1000, y: 1000 }, baseFloorId: LOWER })],
  }
}

function houseWithPorch(): Project {
  const house = houseWithRoofAndStack()
  return {
    ...house,
    floors: [{ ...createFloor('Lower', { id: LOWER, elevation: 0 }), porches: [samplePorch()] }],
    chimneys: [],
  }
}

function renderPrimitives(
  activeFloorId: string | null,
  kinds = BUILTIN_ELEMENT_KINDS,
  project = houseWithRoofAndStack(),
) {
  const activeFloor = createActiveFloorStore(activeFloorId)
  const session = createEditorSession(project)
  function Providers({ children }: { children: ReactNode }) {
    return (
      <EditorSessionProvider session={session}>
        <ActiveFloorProvider store={activeFloor}>{children}</ActiveFloorProvider>
      </EditorSessionProvider>
    )
  }
  const rendered = renderHook(() => useElementPrimitives(kinds), { wrapper: Providers })
  return { ...rendered, activeFloor, session }
}

const DECK_COLOR = colorFromHex('#9aa583')

function renderPorch() {
  const rendered = renderPrimitives(LOWER, BUILTIN_ELEMENT_KINDS, houseWithPorch())
  const paintDeck = () =>
    act(() => {
      const deck = { kind: 'porch-floor', porchId: samplePorch().id } as const
      rendered.session.dispatch(assignSurfaceTreatment(deck, solidTreatment(DECK_COLOR, 'matte')))
    })
  const deck = () =>
    rendered.result.current.find(({ primitive }) => primitive.style.fill === 'surfaceFill')
      ?.primitive
  return { ...rendered, paintDeck, deck }
}

function shapesOf(placed: readonly PlacedPlanPrimitive[]): PlanPrimitive['shape'][] {
  return placed.map((entry) => entry.primitive.shape)
}

describe('useElementPrimitives', () => {
  it('gives the stack polygon and the roof lines while the upper floor is active', () => {
    const { result } = renderPrimitives(UPPER)

    const shapes = shapesOf(result.current)
    expect(shapes.filter((shape) => shape === 'polygon')).toHaveLength(1)
    expect(shapes.filter((shape) => shape === 'polyline').length).toBeGreaterThan(0)
  })

  it('gives the stack polygon alone while the ground floor is active', () => {
    const { result } = renderPrimitives(LOWER)

    expect(shapesOf(result.current)).toEqual(['polygon'])
  })

  it('follows the active floor when it changes', () => {
    const { result, activeFloor } = renderPrimitives(LOWER)

    act(() => activeFloor.setActiveFloorId(UPPER))

    expect(shapesOf(result.current)).toContain('polyline')
  })

  it('gives the same array while neither the graph nor the active floor changes', () => {
    const { result, rerender } = renderPrimitives(UPPER)
    const first = result.current

    rerender()

    expect(result.current).toBe(first)
  })

  it('tints the porch deck with a finish as it is painted, and drops the tint on undo', () => {
    const { session, paintDeck, deck } = renderPorch()
    expect(deck()).toBeDefined()
    expect(deck()?.tint).toBeUndefined()

    paintDeck()
    expect(deck()?.tint).toBe(DECK_COLOR.srgbHex)

    act(() => void session.undo())
    expect(deck()?.tint).toBeUndefined()
  })

  it('gives the same array again while a tinted deck does not change', () => {
    const { result, rerender, paintDeck, deck } = renderPorch()
    paintDeck()
    const first = result.current

    rerender()

    expect(deck()?.tint).toBe(DECK_COLOR.srgbHex)
    expect(result.current).toBe(first)
  })

  it('gives an empty list while no floor is active', () => {
    const { result } = renderPrimitives(null)

    expect(result.current).toEqual([])
  })

  it('reads the whole scene graph, so a kind may answer for a floor other than its own', () => {
    const awayFromHome: ElementKind = {
      ...BUILTIN_ELEMENT_KINDS.kind('chimney')!,
      planPrimitives: (node, context) =>
        node.floorId === context.floorId
          ? []
          : [
              {
                shape: 'polyline',
                points: [
                  { x: 0, y: 0 },
                  { x: 100, y: 0 },
                ],
                layer: 'annotation',
                style: { stroke: 'outline' },
              },
            ],
    }

    const { result } = renderPrimitives(UPPER, createElementKindRegistry([awayFromHome]))

    expect(result.current.map((entry) => entry.nodeId)).toEqual(['chimney:stack:floor-lower'])
  })
})
