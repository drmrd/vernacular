import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { resizeOpening, setOpeningType } from '../commands/handlers/opening-commands'
import { projectDispatcher } from '../commands/testing/sample-results'
import { VOID_SAME_POINT_MM } from '../geometry/tolerance'
import { createEmptyProject, createFloor, createOpening, createWall } from '../model/factories'
import type { Opening, Project } from '../model/types'
import { openingVoidContour } from './opening-void'
import { contourPoints, crossesItself, lineLengths, reachOf } from './opening-void-test-support'
import { deriveSceneGraph, type OpeningSceneNode } from './scene-graph'
import { sceneNode } from './scene-node-test-support'

const FLOOR = 'ground'
const OPENING = 'low'
const ON_THE_LINE_MM = 1e-6

type Size = Pick<Opening, 'width' | 'height' | 'sillHeight'>

/** An invented house with one wall that hosts one window of the given type and size. */
function house(type: string, size: Size): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: 'host' })
  const window = createOpening({ id: OPENING, type, hostWallId: wall.id, position: 2000, ...size })
  const floor = createFloor('Ground', { id: FLOOR, walls: [wall] })
  project.floors = [{ ...floor, openings: [window] }]
  return project
}

/** The void cut for the window of `project`, as the 3D view derives it. */
function voidOf(project: Project) {
  const [node] = deriveSceneGraph(project).openings
  if (node === undefined) throw new Error('the house has no opening node')
  return openingVoidContour(node)
}

/** Expects the void to fill the width and height of the opening and go no further. */
function expectVoidFills(points: ReturnType<typeof contourPoints>, size: Size): void {
  const reach = reachOf(points)
  expect(reach.left).toBeCloseTo(-size.width / 2)
  expect(reach.right).toBeCloseTo(size.width / 2)
  expect(reach.bottom).toBeCloseTo(size.sillHeight)
  expect(reach.top).toBeCloseTo(size.sillHeight + size.height)
}

describe('a low window that is given a pointed head', () => {
  const size = { width: 900, height: 600, sillHeight: 1500 }

  function retyped() {
    const project = house('awning-window', size)
    projectDispatcher(project).dispatch(setOpeningType(FLOOR, OPENING, 'lancet-window'))
    return contourPoints(voidOf(project))
  }

  it('cuts a void from the sill to the top of the opening and no further', () => {
    expectVoidFills(retyped(), size)
  })

  it('has its apex at the top of the opening', () => {
    const apex = retyped().filter((point) => Math.abs(point.y - 2100) < ON_THE_LINE_MM)

    expect(apex.length).toBeGreaterThan(0)
    for (const point of apex) expect(point.x).toBeCloseTo(0)
  })

  it('cuts a void whose outline does not cross itself', () => {
    expect(crossesItself(retyped())).toBe(false)
  })

  it('keeps its full width down to the sill', () => {
    const atSill = retyped().filter((point) => Math.abs(point.y - 1500) < ON_THE_LINE_MM)

    expect(reachOf(atSill)).toMatchObject({ left: -450, right: 450 })
  })
})

describe('a window too low for its curved head', () => {
  it.each([
    {
      what: 'a transom given a round top',
      from: 'transom-window',
      to: 'round-top-window',
      size: { width: 900, height: 400, sillHeight: 2000 },
    },
    {
      what: 'an arched window lower than its arch',
      from: 'awning-window',
      to: 'arched-window',
      size: { width: 900, height: 150, sillHeight: 1500 },
    },
  ])('springs at the sill and crowns at the top for $what', ({ from, to, size }) => {
    const project = house(from, size)

    projectDispatcher(project).dispatch(setOpeningType(FLOOR, OPENING, to))

    const contour = voidOf(project)
    const arc = contour.segments.find((segment) => segment.kind === 'arc')
    expect(arc?.to.x).toBeCloseTo(size.width / 2)
    expect(arc?.to.y).toBeCloseTo(size.sillHeight)
    expectVoidFills(contourPoints(contour), size)
  })

  it('keeps its height when a typed width makes its pointed head rise past it', () => {
    const size = { width: 900, height: 1000, sillHeight: 900 }
    const project = house('lancet-window', size)
    const wider = { ...size, width: 1600 }

    const outcome = projectDispatcher(project).dispatch(resizeOpening(FLOOR, OPENING, wider))

    expect(outcome.status).toBe('applied')
    expectVoidFills(contourPoints(voidOf(project)), wider)
  })

  it.each(['round-top-window', 'lancet-window', 'arched-window'])(
    'has no straight segment of zero length when the head of type %s springs at the sill',
    (type) => {
      const project = house(type, { width: 900, height: 150, sillHeight: 1500 })

      for (const length of lineLengths(voidOf(project))) expect(length).toBeGreaterThan(1)
    },
  )

  it('has no straight segment of zero length when a low pointed head is a drop arch', () => {
    const project = house('lancet-window', { width: 900, height: 600, sillHeight: 1500 })

    for (const length of lineLengths(voidOf(project))) expect(length).toBeGreaterThan(1)
  })

  it('has no straight segment of zero length when a round top is exactly as high as the window', () => {
    const project = house('round-top-window', { width: 900, height: 450, sillHeight: 1500 })

    for (const length of lineLengths(voidOf(project))) expect(length).toBeGreaterThan(1)
  })
})

describe('the void of a window with a curved head, of any size', () => {
  const millimeters = fc.integer({ min: 50, max: 3000 })

  it('fills the rectangle of the opening with no crossing and no line of zero length', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('round-top-window', 'arched-window', 'lancet-window'),
        millimeters,
        millimeters,
        (type, width, height) => {
          const node = sceneNode<OpeningSceneNode>({
            id: 'opening:any',
            kind: 'opening',
            floorId: FLOOR,
            type,
            center: { x: 0, y: 0 },
            along: { x: 1, y: 0 },
            normal: { x: 0, y: 1 },
            width,
            height,
            sillHeight: 500,
            hostThickness: 114,
            orientation: { hinge: 'start', facing: 'positive' },
          })

          const contour = openingVoidContour(node)
          const points = contourPoints(contour)

          expectVoidFills(points, { width, height, sillHeight: 500 })
          expect(crossesItself(points)).toBe(false)
          for (const length of lineLengths(contour)) {
            expect(length).toBeGreaterThan(VOID_SAME_POINT_MM)
          }
        },
      ),
    )
  })
})
