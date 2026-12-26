import { describe, it, expect } from 'vitest'
import { swingLeafGeometry } from './opening-geometry'
import type { OpeningSceneNode, Point } from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'

// A horizontal opening matching the draw-opening test fixture: center off the
// origin, leaf running along +x, the host-wall left-hand normal pointing +y, a
// residential door width, and a typical interior-wall thickness. The default
// orientation hinges on the start jamb and opens toward the +y (positive)
// facing side.
const OPENING_CENTER_X_MM = 1000
const OPENING_WIDTH_MM = 800
const OPENING_HEIGHT_MM = 2032
const OPENING_SILL_HEIGHT_MM = 0
const HOST_THICKNESS_MM = 114

function openingNode(overrides: Partial<OpeningSceneNode> = {}): OpeningSceneNode {
  return sceneNode<OpeningSceneNode>({
    id: 'opening:a',
    kind: 'opening',
    floorId: 'f',
    type: 'single-swing-door',
    center: { x: OPENING_CENTER_X_MM, y: 0 },
    along: { x: 1, y: 0 },
    normal: { x: 0, y: 1 },
    width: OPENING_WIDTH_MM,
    height: OPENING_HEIGHT_MM,
    sillHeight: OPENING_SILL_HEIGHT_MM,
    hostThickness: HOST_THICKNESS_MM,
    orientation: { hinge: 'start', facing: 'positive' },
    ...overrides,
  })
}

describe('swingLeafGeometry', () => {
  it('reports the hinge, open leaf end, closed jamb, and minor-arc sweep for the default door', () => {
    const geometry = swingLeafGeometry(openingNode())

    // The pivot jamb is the start jamb (center - along * width / 2).
    expect(geometry.hinge).toEqual({ x: 600, y: 0 })
    // The open leaf tip is one width along the +y facing normal from the hinge.
    expect(geometry.leafEnd).toEqual({ x: 600, y: 800 })
    // The arc sweeps toward the opposite (end) jamb.
    expect(geometry.closed).toEqual({ x: 1400, y: 0 })
    // After the screen y-flip this minor (quarter-circle) arc sweeps clockwise.
    expect(geometry.counterclockwise).toBe(false)
  })

  it('hinges on the start jamb facing positive and sweeps the minor (quarter-circle) arc', () => {
    const geometry = swingLeafGeometry(
      openingNode({ orientation: { hinge: 'start', facing: 'positive' } }),
    )

    expect(geometry.hinge).toEqual({ x: 600, y: 0 })
    expect(geometry.leafEnd).toEqual({ x: 600, y: 800 })
    expect(geometry.closed).toEqual({ x: 1400, y: 0 })
    expect(geometry.counterclockwise).toBe(false)
  })

  it('hinges on the end jamb facing positive and sweeps the minor (quarter-circle) arc', () => {
    const geometry = swingLeafGeometry(
      openingNode({ orientation: { hinge: 'end', facing: 'positive' } }),
    )

    // The pivot jamb moves to the +x end, so the minor-arc sweep flag flips.
    expect(geometry.hinge).toEqual({ x: 1400, y: 0 })
    expect(geometry.leafEnd).toEqual({ x: 1400, y: 800 })
    expect(geometry.closed).toEqual({ x: 600, y: 0 })
    expect(geometry.counterclockwise).toBe(true)
  })

  it('hinges on the start jamb facing negative and sweeps the minor (quarter-circle) arc', () => {
    const geometry = swingLeafGeometry(
      openingNode({ orientation: { hinge: 'start', facing: 'negative' } }),
    )

    // The leaf opens onto the -y wall face, so the minor-arc sweep flag flips.
    expect(geometry.hinge).toEqual({ x: 600, y: 0 })
    expect(geometry.leafEnd).toEqual({ x: 600, y: -800 })
    expect(geometry.closed).toEqual({ x: 1400, y: 0 })
    expect(geometry.counterclockwise).toBe(true)
  })

  it('hinges on the end jamb facing negative and sweeps the minor (quarter-circle) arc', () => {
    const geometry = swingLeafGeometry(
      openingNode({ orientation: { hinge: 'end', facing: 'negative' } }),
    )

    // The diagonal cell of the matrix: leaf on the -y side anchored at the +x jamb.
    expect(geometry.hinge).toEqual({ x: 1400, y: 0 })
    expect(geometry.leafEnd).toEqual({ x: 1400, y: -800 })
    expect(geometry.closed).toEqual({ x: 600, y: 0 })
    expect(geometry.counterclockwise).toBe(false)
  })
})

const DOUBLE_DOOR_WIDTH_MM = 1626
const DOUBLE_LEAF_WIDTH_MM = DOUBLE_DOOR_WIDTH_MM / 2
const DOUBLE_DOOR_CENTER = { x: 1000, y: 500 }
const SINGLE_DOOR_WIDTH_MM = 813

const WALLS = [
  { wall: 'along x', along: { x: 1, y: 0 }, normal: { x: 0, y: 1 } },
  { wall: 'along y', along: { x: 0, y: 1 }, normal: { x: -1, y: 0 } },
  { wall: 'slanted', along: { x: 0.6, y: 0.8 }, normal: { x: -0.8, y: 0.6 } },
]

const DOUBLE_DOORS = WALLS.flatMap((wall) =>
  (['start', 'end'] as const).flatMap((hinge) =>
    (['positive', 'negative'] as const).map((facing) => ({ ...wall, hinge, facing })),
  ),
)

type DoubleDoor = (typeof DOUBLE_DOORS)[number]

function offsetBy(origin: Point, direction: Point, millimeters: number): Point {
  return { x: origin.x + direction.x * millimeters, y: origin.y + direction.y * millimeters }
}

function distanceBetween(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y)
}

function expectPoint(actual: Point, expected: Point): void {
  expect(actual.x).toBeCloseTo(expected.x)
  expect(actual.y).toBeCloseTo(expected.y)
}

function doubleDoorLeaves({ along, normal, hinge, facing }: DoubleDoor) {
  const node = openingNode({
    center: DOUBLE_DOOR_CENTER,
    width: DOUBLE_DOOR_WIDTH_MM,
    along,
    normal,
    orientation: { hinge, facing },
  })
  return (['primary', 'secondary'] as const).map((leaf) =>
    swingLeafGeometry(node, { leaf, double: true }),
  )
}

/** The angle the canvas arc covers from the leaf end to the closed point, on the y-down screen. */
function sweptAngle(geometry: ReturnType<typeof swingLeafGeometry>): number {
  const { hinge, leafEnd, closed, counterclockwise } = geometry
  const screenAngle = (point: Point) => Math.atan2(hinge.y - point.y, point.x - hinge.x)
  const clockwise = screenAngle(closed) - screenAngle(leafEnd)
  const swept = counterclockwise ? -clockwise : clockwise
  return (swept + 2 * Math.PI) % (2 * Math.PI)
}

describe('swingLeafGeometry for a double door', () => {
  it.each(DOUBLE_DOORS)(
    'makes each leaf half the opening, closing at its middle ($wall, hinge $hinge, $facing)',
    (door) => {
      const leaves = doubleDoorLeaves(door)
      const towardHingeJamb = door.hinge === 'start' ? -1 : 1
      const swingSide = door.facing === 'positive' ? 1 : -1

      leaves.forEach((leaf, index) => {
        const jambSide = index === 0 ? towardHingeJamb : -towardHingeJamb
        const jamb = offsetBy(DOUBLE_DOOR_CENTER, door.along, jambSide * DOUBLE_LEAF_WIDTH_MM)
        expectPoint(leaf.hinge, jamb)
        expectPoint(leaf.leafEnd, offsetBy(jamb, door.normal, swingSide * DOUBLE_LEAF_WIDTH_MM))
        expectPoint(leaf.closed, DOUBLE_DOOR_CENTER)
        expect(distanceBetween(leaf.hinge, leaf.leafEnd)).toBeCloseTo(DOUBLE_LEAF_WIDTH_MM)
        expect(distanceBetween(leaf.hinge, leaf.closed)).toBeCloseTo(DOUBLE_LEAF_WIDTH_MM)
      })
    },
  )

  it.each(DOUBLE_DOORS)(
    'sweeps the short arc for each leaf ($wall, hinge $hinge, $facing)',
    (door) => {
      for (const leaf of doubleDoorLeaves(door)) {
        expect(sweptAngle(leaf)).toBeLessThanOrEqual(Math.PI)
      }
    },
  )
})

describe('swingLeafGeometry for a single door', () => {
  it('keeps the leaf as wide as the opening, closing at the other jamb', () => {
    const node = openingNode({ width: SINGLE_DOOR_WIDTH_MM })
    const halfWidth = SINGLE_DOOR_WIDTH_MM / 2

    const geometry = swingLeafGeometry(node, { double: false })

    expectPoint(geometry.hinge, { x: OPENING_CENTER_X_MM - halfWidth, y: 0 })
    expectPoint(geometry.closed, { x: OPENING_CENTER_X_MM + halfWidth, y: 0 })
    expect(distanceBetween(geometry.hinge, geometry.leafEnd)).toBeCloseTo(SINGLE_DOOR_WIDTH_MM)
  })
})
