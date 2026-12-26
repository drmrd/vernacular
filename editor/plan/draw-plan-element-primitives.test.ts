import { describe, it, expect } from 'vitest'
import {
  ARMCHAIR,
  DIMENSION,
  DIMENSION_AREA,
  DOOR_NODE,
  ONE_MARKER_PER_LAYER,
  PALETTE,
  STAIR,
  STAIR_AREA,
  WALL_AREA,
  FURNITURE_AREA,
  drawn,
  drawnWith,
  drawnWithoutOpenings,
  eventsIn,
  expectSameCalls,
  firstIn,
  indexOfText,
  lastIn,
  markerArea,
  strokesIn,
  timeline,
} from './draw-plan-element-primitives-test-support'
import { PLAN_INK_EMPHASIS, PLAN_INK_WIDTH } from './plan-ink'
import { sampleWall } from './draw-plan-test-fixtures'

describe('drawPlan element primitives', () => {
  const recorder = drawn(ONE_MARKER_PER_LAYER)
  const events = timeline(recorder)
  const roomFill = events.findIndex((event) => event.style === PALETTE.roomFill)

  it('finds every hand-written pass and every marker in the recording', () => {
    expect(roomFill).toBeGreaterThanOrEqual(0)
    expect(firstIn(events, STAIR_AREA)).toBeGreaterThanOrEqual(0)
    expect(events.findIndex((event) => event.op === 'arc')).toBeGreaterThanOrEqual(0)
    expect(firstIn(events, FURNITURE_AREA)).toBeGreaterThanOrEqual(0)
    expect(firstIn(events, DIMENSION_AREA)).toBeGreaterThanOrEqual(0)
  })

  it('draws the primitive below the rooms after the grid and before the first room fill', () => {
    const withGrid = drawnWith({ grid: true })
    const gridEvents = timeline(withGrid)
    // A path takes its color when it is stroked, so the stroke calls tell the grid from the marker.
    const strokeCalls = gridEvents.flatMap((event, index) => (event.op === 'stroke' ? [index] : []))
    const gridStrokes = strokeCalls.filter((_, at) => withGrid.strokes[at]!.style === PALETTE.grid)
    const below = markerArea('belowRooms')

    expect(gridStrokes.length).toBeGreaterThan(0)
    expect(firstIn(gridEvents, below)).toBeGreaterThan(gridStrokes.at(-1)!)
    expect(lastIn(gridEvents, below)).toBeLessThan(
      gridEvents.findIndex((event) => event.style === PALETTE.roomFill),
    )
  })

  it('draws the primitive below the walls after the room fill and before the stair', () => {
    const below = markerArea('belowWalls')

    expect(firstIn(events, below)).toBeGreaterThan(roomFill)
    expect(lastIn(events, below)).toBeLessThan(firstIn(events, STAIR_AREA))
  })

  it('draws the primitive at the walls after the wall faces and before the opening', () => {
    const atWalls = markerArea('atWalls')
    const wallFaceCount = eventsIn(timeline(drawnWithoutOpenings()), WALL_AREA).length
    const wallAreaCalls = eventsIn(events, WALL_AREA)
    const lastWallFace = wallAreaCalls[wallFaceCount - 1]!
    const firstOpeningCall = wallAreaCalls[wallFaceCount]!

    expect(firstIn(events, atWalls)).toBeGreaterThan(lastWallFace)
    expect(lastIn(events, atWalls)).toBeLessThan(firstOpeningCall)
  })

  it('draws the primitive above the walls after the furniture and before the labels and dimension', () => {
    const above = markerArea('aboveWalls')

    expect(firstIn(events, above)).toBeGreaterThan(lastIn(events, FURNITURE_AREA))
    expect(lastIn(events, above)).toBeLessThan(indexOfText(events, recorder, 'Parlor'))
    expect(lastIn(events, above)).toBeLessThan(firstIn(events, DIMENSION_AREA))
  })

  it('draws the annotation primitive after the dimension', () => {
    expect(firstIn(events, markerArea('annotation'))).toBeGreaterThan(
      lastIn(events, DIMENSION_AREA),
    )
  })
})

describe('drawPlan with a selected room over the layer below the rooms', () => {
  const selectedIds = new Set(['room:r'])
  const fillsOf = (recorder: ReturnType<typeof drawn>) =>
    recorder.paintedPaths.filter((path) => path.paint === 'fill')

  it('fills a selected room with no floor paint in the room fill, then the selection fill', () => {
    const fills = fillsOf(drawnWith({ selectedIds }))
    const selection = fills.findIndex((fill) => fill.style === PALETTE.selectionFill)

    expect(selection).toBeGreaterThanOrEqual(0)
    expect(fills[selection - 1]).toEqual({ ...fills[selection]!, style: PALETTE.roomFill })
  })

  it('keeps the one fill of a selected room that has a floor paint', () => {
    const paint = 'marker:floorPaint'
    const fills = fillsOf(drawnWith({ selectedIds, roomFillColors: new Map([['room:r', paint]]) }))
    const painted = fills.find((fill) => fill.style === paint)!
    const onTheRoom = fills.filter(
      (fill) => JSON.stringify(fill.rings) === JSON.stringify(painted.rings),
    )

    expect(onTheRoom).toEqual([painted])
  })
})

describe('drawPlan without element primitives', () => {
  it('records the same calls for an empty list as for an absent one, call for call', () => {
    const absent = drawn()
    const empty = drawn([])

    expect(empty.ops).toEqual(absent.ops)
    expect(empty.segments).toEqual(absent.segments)
    expect(empty.fills).toEqual(absent.fills)
    expect(empty.texts).toEqual(absent.texts)
    expect(empty.arcs).toEqual(absent.arcs)
    expect(empty.strokes).toEqual(absent.strokes)
  })
})

describe('drawPlan with a selected element drawn by primitives', () => {
  const recorder = drawn(ONE_MARKER_PER_LAYER, new Set(['marker:atWalls']))
  const selectionStrokes = recorder.strokes.filter((stroke) => stroke.style === PALETTE.selection)

  it('strokes the selected outline a second time in the selection color, one step heavier', () => {
    expect(selectionStrokes).toEqual([
      { style: PALETTE.selection, width: PLAN_INK_WIDTH.cut + PLAN_INK_EMPHASIS },
    ])
  })

  it('strokes it after every layer of primitives and after the dimension', () => {
    const events = timeline(recorder)
    const strokeOps = events.flatMap((event, index) => (event.op === 'stroke' ? [index] : []))
    const selectionStroke = strokeOps[recorder.strokes.indexOf(selectionStrokes[0]!)] ?? -1

    expect(selectionStroke).toBeGreaterThan(lastIn(events, markerArea('annotation')))
    expect(selectionStroke).toBeGreaterThan(lastIn(events, DIMENSION_AREA))
  })

  it('does not fill the selected outline again', () => {
    expect(recorder.fills).toEqual(drawn(ONE_MARKER_PER_LAYER).fills)
  })

  it('records the same calls for an empty selection as for an absent one, call for call', () => {
    const absent = drawn(ONE_MARKER_PER_LAYER)
    const empty = drawn(ONE_MARKER_PER_LAYER, new Set<string>())

    expect(empty.ops).toEqual(absent.ops)
    expect(empty.segments).toEqual(absent.segments)
    expect(empty.fills).toEqual(absent.fills)
    expect(empty.strokes).toEqual(absent.strokes)
  })
})

describe('drawPlan with a hovered element drawn by primitives', () => {
  const hoveredNodeIds = new Set(['marker:atWalls'])
  const recorder = drawnWith({ hoveredNodeIds })
  const hoverStrokes = strokesIn(recorder, PALETTE.hover)

  it('strokes the hovered outline a second time in the hover color, one step heavier', () => {
    expect(hoverStrokes).toEqual([
      { style: PALETTE.hover, width: PLAN_INK_WIDTH.cut + PLAN_INK_EMPHASIS },
    ])
  })

  it('strokes it in the hover pass, after every layer, the dimension, and a selection mark', () => {
    const withSelection = drawnWith({
      hoveredNodeIds,
      selectedNodeIds: new Set(['marker:aboveWalls']),
    })
    const events = timeline(withSelection)
    const strokeOps = events.flatMap((event, index) => (event.op === 'stroke' ? [index] : []))
    const strokeAt = (style: string) =>
      strokeOps[withSelection.strokes.findIndex((stroke) => stroke.style === style)] ?? -1

    expect(strokeAt(PALETTE.hover)).toBeGreaterThan(lastIn(events, markerArea('annotation')))
    expect(strokeAt(PALETTE.hover)).toBeGreaterThan(lastIn(events, DIMENSION_AREA))
    expect(strokeAt(PALETTE.hover)).toBeGreaterThan(strokeAt(PALETTE.selection))
  })

  it('does not fill the hovered outline again', () => {
    expect(recorder.fills).toEqual(drawn(ONE_MARKER_PER_LAYER).fills)
  })

  it('records the same calls for no hovered node as for an absent one, call for call', () => {
    expectSameCalls(drawnWith({ hoveredNodeIds: new Set<string>() }), drawnWith({}))
  })

  it('does not also draw an element hovered that is selected', () => {
    const selected = drawnWith({ selectedNodeIds: hoveredNodeIds })
    const both = drawnWith({ selectedNodeIds: hoveredNodeIds, hoveredNodeIds })

    expect(strokesIn(both, PALETTE.hover)).toEqual([])
    expectSameCalls(both, selected)
  })
})

describe('drawPlan with a hovered element drawn by hand', () => {
  const HAND_DRAWN: readonly (readonly [string, string])[] = [
    ['wall', sampleWall.id],
    ['opening', DOOR_NODE.id],
    ['dimension', DIMENSION.node.id],
    ['room', 'room:r'],
  ]

  it.each(HAND_DRAWN)('draws a hovered %s as today, one hover outline', (_kind, hoveredId) => {
    const today = drawnWith({ hoveredId })
    const withNodeIds = drawnWith({ hoveredId, hoveredNodeIds: new Set([hoveredId]) })

    expect(strokesIn(today, PALETTE.hover)).toHaveLength(1)
    expectSameCalls(withNodeIds, today)
  })

  it.each([
    ['furniture piece', ARMCHAIR.instance.id],
    ['stair', STAIR.id],
  ])('draws nothing more for a hovered %s and does not highlight the room under it', (_k, id) => {
    const hovered = drawnWith({ hoveredId: id, hoveredNodeIds: new Set([id]) })

    expectSameCalls(hovered, drawnWith({}))
  })
})
