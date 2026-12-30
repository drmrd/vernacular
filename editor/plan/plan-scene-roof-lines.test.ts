import { describe, it, expect, afterEach } from 'vitest'
import { createElement } from 'react'
import { act, cleanup, render } from '@testing-library/react'
import type { PlacedPlanPrimitive, PlanLayer } from '../../core'
import { ViewOverlayProvider, useViewOverlay } from '../viewport/view-overlay-context'
import { recordingContext } from './draw-plan-test-fixtures'
import { buildDrawOptions, usePlanRedraw, type PlanScene } from './plan-scene'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import { emptyScene } from './plan-scene-test-support'

const ALL_OVERLAYS_SHOWN = { showGrid: true, showDimensions: true, showRoofLines: true }
const ROOF_LINES_HIDDEN = { ...ALL_OVERLAYS_SHOWN, showRoofLines: false }

function markOn(layer: PlanLayer): PlacedPlanPrimitive {
  return {
    nodeId: `mark:${layer}`,
    primitive: {
      shape: 'polyline',
      points: [
        { x: -300, y: -300 },
        { x: 900, y: -300 },
      ],
      layer,
      style: { stroke: 'hiddenLine', dash: 'hidden' },
    },
  }
}

function hidingWithRoofLines(placed: PlacedPlanPrimitive): PlacedPlanPrimitive {
  return { ...placed, primitive: { ...placed.primitive, hidesWithRoofLines: true } }
}

const BELOW_ROOMS = markOn('belowRooms')
const BELOW_WALLS = markOn('belowWalls')
const AT_WALLS = markOn('atWalls')
const ROOF_LINE = hidingWithRoofLines(markOn('aboveWalls'))
const ANNOTATION = markOn('annotation')
const ONE_PRIMITIVE_PER_LAYER = [BELOW_ROOMS, BELOW_WALLS, AT_WALLS, ROOF_LINE, ANNOTATION]
const UNMARKED_ABOVE_WALLS = { ...markOn('aboveWalls'), nodeId: 'mark:head-line' }

describe('buildDrawOptions with the roof lines state', () => {
  const elementPrimitives = [...ONE_PRIMITIVE_PER_LAYER, UNMARKED_ABOVE_WALLS]
  const scene = { ...emptyScene(), elementPrimitives }

  it('passes every element primitive while the roof lines show', () => {
    const options = buildDrawOptions(scene, DEFAULT_PLAN_PALETTE, ALL_OVERLAYS_SHOWN)

    expect(options.elementPrimitives).toEqual(elementPrimitives)
  })

  it('drops the marked roof line and keeps every unmarked primitive in order when they hide', () => {
    const options = buildDrawOptions(scene, DEFAULT_PLAN_PALETTE, ROOF_LINES_HIDDEN)

    expect(options.elementPrimitives).toEqual([
      BELOW_ROOMS,
      BELOW_WALLS,
      AT_WALLS,
      ANNOTATION,
      UNMARKED_ABOVE_WALLS,
    ])
  })

  it('leaves the grid flag to the grid state alone', () => {
    const options = buildDrawOptions(scene, DEFAULT_PLAN_PALETTE, {
      ...ROOF_LINES_HIDDEN,
      showGrid: false,
    })

    expect(options.grid).toBe(false)
  })
})

describe('the Roof lines toggle', () => {
  afterEach(cleanup)

  it('redraws without the roof lines when only the flag flips', () => {
    const draws: ReturnType<typeof recordingContext>[] = []
    const canvasRef = {
      current: {
        getContext: () => {
          const recorder = recordingContext()
          draws.push(recorder)
          return recorder.ctx
        },
      } as unknown as HTMLCanvasElement,
    }
    let toggleRoofLines: (() => void) | undefined
    function Probe({ scene }: { scene: PlanScene }) {
      toggleRoofLines = useViewOverlay().toggleRoofLines
      usePlanRedraw(canvasRef, scene, DEFAULT_PLAN_PALETTE)
      return null
    }
    const scene = { ...emptyScene(), elementPrimitives: [ROOF_LINE] }
    render(createElement(ViewOverlayProvider, null, createElement(Probe, { scene })))
    const segmentsShown = draws.at(-1)!.segments.length

    act(() => toggleRoofLines!())

    expect(draws.at(-1)!.segments.length).toBeLessThan(segmentsShown)
  })
})
