import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  createDimension,
  createWall,
  DIMENSION_NODE_PREFIX,
  WALL_NODE_PREFIX,
  type Point,
} from '../../core'
import { renderInspector } from './inspector-test-support'
import { elementRefOf } from '../../core/elements/element-ref-test-support'

afterEach(cleanup)

// Both ends lie 1000 mm from the middle at (2000, 0), so a quarter turn about
// that middle stands the line upright through it.
const START: Point = { x: 1000, y: 0 }
const END: Point = { x: 3000, y: 0 }
const ABOVE_MIDDLE: Point = { x: 2000, y: 1000 }
const BELOW_MIDDLE: Point = { x: 2000, y: -1000 }

type Line = { start: Point; end: Point } | undefined

function expectBetween(line: Line, start: Point, end: Point): void {
  expect(line?.start.x).toBeCloseTo(start.x)
  expect(line?.start.y).toBeCloseTo(start.y)
  expect(line?.end.x).toBeCloseTo(end.x)
  expect(line?.end.y).toBeCloseTo(end.y)
}

function renderWithAWallOverAWall() {
  const ground = createWall(START, END)
  const upper = createWall(START, END)
  const rendered = renderInspector({ walls: [ground], upperFloor: { walls: [upper] } })
  act(() => {
    rendered.selection.setSelection(
      [ground, upper].map((wall) => elementRefOf(`${WALL_NODE_PREFIX}${wall.id}`)),
    )
  })
  const walls = () => rendered.session.getProject().floors.map((floor) => floor.walls[0])
  return { walls }
}

describe('Inspector rotation of a selection that is not only on the active floor', () => {
  it('turns a selected wall of another floor about its own center', async () => {
    const upper = createWall(START, END)
    const { selection, session } = renderInspector({ upperFloor: { walls: [upper] } })
    act(() => {
      selection.select(elementRefOf(`${WALL_NODE_PREFIX}${upper.id}`))
    })

    await userEvent.setup().click(screen.getByRole('button', { name: 'Rotate clockwise' }))

    expectBetween(session.getProject().floors[1]?.walls[0], ABOVE_MIDDLE, BELOW_MIDDLE)
  })

  it('keeps a wall and the wall above it over each other through a quarter turn', async () => {
    const { walls } = renderWithAWallOverAWall()

    await userEvent.setup().click(screen.getByRole('button', { name: 'Rotate clockwise' }))

    const [ground, upper] = walls()
    expectBetween(ground, ABOVE_MIDDLE, BELOW_MIDDLE)
    expectBetween(upper, ABOVE_MIDDLE, BELOW_MIDDLE)
  })

  it('turns the walls of both floors by the typed angle', async () => {
    const user = userEvent.setup()
    const { walls } = renderWithAWallOverAWall()

    await user.type(screen.getByRole('spinbutton', { name: /angle/i }), '90')
    await user.click(screen.getByRole('button', { name: /apply|rotate by|^rotate$/i }))

    const [ground, upper] = walls()
    expectBetween(ground, BELOW_MIDDLE, ABOVE_MIDDLE)
    expectBetween(upper, BELOW_MIDDLE, ABOVE_MIDDLE)
  })

  it('turns a wall and a dimension of another floor about the center of them both', async () => {
    const wall = createWall(START, END)
    const dimension = createDimension({
      id: 'dim-upper',
      start: { x: 1000, y: 2000 },
      end: { x: 3000, y: 2000 },
    })
    const { selection, session } = renderInspector({
      walls: [wall],
      upperFloor: { dimensions: [dimension] },
    })
    act(() => {
      selection.setSelection(
        [`${WALL_NODE_PREFIX}${wall.id}`, `${DIMENSION_NODE_PREFIX}${dimension.id}`].map(
          elementRefOf,
        ),
      )
    })

    await userEvent.setup().click(screen.getByRole('button', { name: 'Rotate clockwise' }))

    const [ground, upper] = session.getProject().floors
    expectBetween(ground?.walls[0], { x: 1000, y: 2000 }, { x: 1000, y: 0 })
    expectBetween(upper?.dimensions[0], { x: 3000, y: 2000 }, { x: 3000, y: 0 })
  })
})
