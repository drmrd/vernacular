import { act, cleanup, renderHook } from '@testing-library/react'
import type { PointerEvent, ReactNode } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { createSurfaceSelectionStore, SurfaceSelectionProvider } from '../../bridge'
import {
  exteriorRegionRef,
  linePath,
  type OutdoorFace,
  type Point,
  type SurfaceRef,
  type WallSceneNode,
} from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import { useWallFacePlanHighlight } from './use-wall-face-plan-highlight'

afterEach(cleanup)

const SCALE = 0.1

/** A wall 6000 long that runs east, so its left side is at positive y. */
const WALL = sceneNode<WallSceneNode>({
  id: 'wall:south',
  kind: 'wall',
  floorId: 'ground',
  path: linePath({ x: 0, y: 0 }, { x: 6000, y: 0 }),
  thickness: 200,
})

/** Each side that is outdoors is so for the first 3000 mm of the wall. */
const LEFT_FACE: OutdoorFace = { wallId: 'south', side: 'left', fromMm: 0, toMm: 3000 }
const ONE_OUTDOOR_SIDE: readonly OutdoorFace[] = [LEFT_FACE]
const GARDEN_WALL: readonly OutdoorFace[] = [LEFT_FACE, { ...LEFT_FACE, side: 'right' }]

const OVER_FACE: Point = { x: 1000, y: 100 }
const PAST_FACE: Point = { x: 5000, y: 100 }
const OFF_WALL: Point = { x: 1000, y: 2000 }

const LEFT_REGION = exteriorRegionRef('south', 'left')
const RIGHT_REGION = exteriorRegionRef('south', 'right')
const LEFT_SIDE: SurfaceRef = { kind: 'wall-face', wallId: 'south', side: 'left' }
const OTHER_WALL: SurfaceRef = { kind: 'wall-face', wallId: 'north', side: 'left' }
const STORY: SurfaceRef = { kind: 'story-exterior', floorId: 'ground' }

/** A pointer move over a canvas at the screen origin, under a viewport with no pan. */
function pointerAt(point: Point, buttons = 0): PointerEvent<HTMLCanvasElement> {
  const canvas = document.createElement('canvas')
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, canvas.width, canvas.height)
  return {
    clientX: point.x * SCALE,
    clientY: -point.y * SCALE,
    buttons,
    currentTarget: canvas,
  } as unknown as PointerEvent<HTMLCanvasElement>
}

interface Setup {
  faces?: readonly OutdoorFace[]
  /** Null when the selection is not one wall, as with a bay. */
  selectedWall?: WallSceneNode | null
}

/** The hook with the story active, as the section leaves it under "This story". */
function mountHighlight({ faces = ONE_OUTDOOR_SIDE, selectedWall = WALL }: Setup = {}) {
  const store = createSurfaceSelectionStore()
  store.select(STORY)
  const { result } = renderHook(
    () =>
      useWallFacePlanHighlight({
        selectedWall,
        tool: 'select',
        viewport: { scale: SCALE },
        outdoorFaces: faces,
      }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <SurfaceSelectionProvider store={store}>{children}</SurfaceSelectionProvider>
      ),
    },
  )
  return {
    moveTo: (point: Point, buttons?: number) =>
      act(() => result.current.onPointerMove(pointerAt(point, buttons))),
    leave: () => act(() => result.current.onPointerLeave()),
    /** A highlight that a section of the inspector sets. */
    highlight: (surface: SurfaceRef) => act(() => store.highlight(surface)),
    highlighted: () => store.getHighlightedSurface(),
  }
}

type Plan = ReturnType<typeof mountHighlight>

const WAYS_OFF = [
  { way: 'moves off the wall', goOff: (plan: Plan) => plan.moveTo(OFF_WALL) },
  { way: 'leaves the plan', goOff: (plan: Plan) => plan.leave() },
]

describe('the plan highlight under a pointer on a face of the selected wall', () => {
  it('is the exterior region of the side over its outdoor face', () => {
    const plan = mountHighlight()

    plan.moveTo(OVER_FACE)

    expect(plan.highlighted()).toEqual(LEFT_REGION)
  })

  it('is the whole side past the outdoor face', () => {
    const plan = mountHighlight()

    plan.moveTo(PAST_FACE)

    expect(plan.highlighted()).toEqual(LEFT_SIDE)
  })

  it.each([
    { y: 100, region: LEFT_REGION },
    { y: -100, region: RIGHT_REGION },
  ])('is the region of the side at y = $y of a garden wall', ({ y, region }) => {
    const plan = mountHighlight({ faces: GARDEN_WALL })

    plan.moveTo({ x: OVER_FACE.x, y })

    expect(plan.highlighted()).toEqual(region)
  })

  it('stays as it was while a button is held, as in a pan or a drag across the face', () => {
    const plan = mountHighlight({ faces: GARDEN_WALL })
    plan.highlight(RIGHT_REGION)

    plan.moveTo(OVER_FACE, 1)
    expect(plan.highlighted()).toEqual(RIGHT_REGION)

    plan.moveTo(OVER_FACE)
    expect(plan.highlighted()).toEqual(LEFT_REGION)
  })

  it('comes back to the face under the pointer after something else took the highlight', () => {
    const plan = mountHighlight()
    plan.moveTo(OVER_FACE)
    plan.highlight(OTHER_WALL)

    plan.moveTo({ x: OVER_FACE.x + 100, y: OVER_FACE.y })
    expect(plan.highlighted()).toEqual(LEFT_REGION)

    plan.leave()
    expect(plan.highlighted()).toEqual(OTHER_WALL)
  })
})

describe.each(WAYS_OFF)('when the pointer $way after a visit to a face', ({ goOff }) => {
  it('puts back the region that the section had highlighted, and not the active story', () => {
    const plan = mountHighlight({ faces: GARDEN_WALL })
    plan.highlight(RIGHT_REGION)

    plan.moveTo(OVER_FACE)
    expect(plan.highlighted()).toEqual(LEFT_REGION)
    goOff(plan)

    expect(plan.highlighted()).toEqual(RIGHT_REGION)
  })

  it.each([
    { then: 'the same face', second: OVER_FACE },
    { then: 'the rest of its side', second: PAST_FACE },
  ])('puts it back after a move over a face and then over $then', ({ second }) => {
    const plan = mountHighlight({ faces: GARDEN_WALL })
    plan.highlight(RIGHT_REGION)

    plan.moveTo(OVER_FACE)
    plan.moveTo(second)
    goOff(plan)

    expect(plan.highlighted()).toEqual(RIGHT_REGION)
  })

  it('puts back what it found on that visit, not what an earlier visit found', () => {
    const plan = mountHighlight()
    plan.highlight(RIGHT_REGION)
    plan.moveTo(OVER_FACE)
    goOff(plan)
    plan.highlight(OTHER_WALL)

    plan.moveTo(OVER_FACE)
    goOff(plan)

    expect(plan.highlighted()).toEqual(OTHER_WALL)
  })

  it('leaves no highlight when there was none before', () => {
    const plan = mountHighlight()

    plan.moveTo(OVER_FACE)
    plan.moveTo(PAST_FACE)
    goOff(plan)

    expect(plan.highlighted()).toBeNull()
  })

  it('keeps a highlight that something else set while it was over the face', () => {
    const plan = mountHighlight()
    plan.highlight(RIGHT_REGION)
    plan.moveTo(OVER_FACE)
    plan.highlight(OTHER_WALL)

    goOff(plan)

    expect(plan.highlighted()).toEqual(OTHER_WALL)
  })
})

describe('a pointer that leaves the plan with no face of its own highlighted', () => {
  it('changes nothing with no single wall selected, as with a bay', () => {
    const plan = mountHighlight({ selectedWall: null })
    plan.highlight(RIGHT_REGION)

    plan.moveTo(OVER_FACE)
    plan.leave()

    expect(plan.highlighted()).toEqual(RIGHT_REGION)
  })

  it('changes nothing with no hit since the last leave', () => {
    const plan = mountHighlight()
    plan.moveTo(OVER_FACE)
    plan.leave()
    plan.highlight(RIGHT_REGION)

    plan.leave()

    expect(plan.highlighted()).toEqual(RIGHT_REGION)
  })
})
