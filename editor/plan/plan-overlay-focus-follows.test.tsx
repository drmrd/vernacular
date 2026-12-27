import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  linePath,
  DEFAULT_METRIC_PREFERENCES,
  type SceneGraph,
  type WallSceneNode,
} from '../../core'
import { createSelectionStore } from '../../bridge'
import { OpeningToolProvider } from './opening-tool-context'
import { PlanOverlay } from './plan-overlay'
import type { Viewport } from './viewport'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

afterEach(cleanup)

const VIEWPORT: Viewport = { scale: 1, offset: { x: 0, y: 0 } }

// A wall is told apart by its length, which its label keeps while its number changes.
const FOUR_WALLS = [1000, 2000, 3000, 4000]
const FIVE_WALLS = [...FOUR_WALLS, 5000]

function wall(length: number): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: `wall:w${length}`,
    kind: 'wall',
    floorId: 'g',
    path: linePath({ x: 0, y: length }, { x: length, y: length }),
    thickness: 114,
  })
}

function graphOf(lengths: readonly number[]): SceneGraph {
  return sceneGraph({
    nodes: [],
    walls: lengths.map(wall),
    rooms: [],
    underlays: [],
    openings: [],
    dimensions: [],
    stairs: [],
    furniture: [],
  })
}

function planOf(lengths: readonly number[]) {
  const graph = graphOf(lengths)
  return (
    <OpeningToolProvider>
      <PlanOverlay
        viewport={VIEWPORT}
        graph={graph}
        buildingGraph={graph}
        hiddenNodeIds={new Set()}
        selectedIds={new Set()}
        selection={createSelectionStore()}
        preferences={DEFAULT_METRIC_PREFERENCES}
        snap={null}
        tool="select"
        layer="all"
      />
    </OpeningToolProvider>
  )
}

function entry(length: number): HTMLElement {
  return screen.getByRole('option', { name: new RegExp(`, ${(length / 1000).toFixed(2)} m$`) })
}

function expectTheOnlyTabStop(length: number): void {
  const stops = screen.getAllByRole('option').filter((option) => option.tabIndex === 0)
  expect(stops).toEqual([entry(length)])
}

/** Tabs into the list of the plan and goes to the wall of this length with the arrows. */
async function focusWall(length: number, lengths: readonly number[] = FOUR_WALLS) {
  const user = userEvent.setup()
  const view = render(planOf(lengths))
  await user.tab()
  for (let step = 0; step < lengths.indexOf(length); step += 1) {
    await user.keyboard('{ArrowRight}')
  }
  const focused = entry(length)
  expect(focused).toHaveFocus()
  const show = (next: readonly number[]) => view.rerender(planOf(next))
  return { user, show, focused }
}

function expectStillOn(focused: HTMLElement, length: number): void {
  expect(entry(length)).toBe(focused)
  expect(focused).toHaveFocus()
  expectTheOnlyTabStop(length)
  expect(screen.getByText(focused.getAttribute('aria-label')!)).toBeInTheDocument()
}

describe('the focused wall of the plan list, when another wall goes or comes', () => {
  it('keeps the focus, the tab stop and the focus label while a wall before it goes and comes back', async () => {
    const { show, focused } = await focusWall(3000)

    show([2000, 3000, 4000])
    expectStillOn(focused, 3000)

    show(FOUR_WALLS)
    expectStillOn(focused, 3000)
  })

  it('keeps all three when a wall is added in front of it', async () => {
    const { show, focused } = await focusWall(3000, [2000, 3000, 4000])

    show(FOUR_WALLS)

    expectStillOn(focused, 3000)
  })

  it('is where the arrows start from after a wall before it goes', async () => {
    const { user, show } = await focusWall(3000)

    show([2000, 3000, 4000])

    await user.keyboard('{ArrowRight}')
    expect(entry(4000)).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(entry(3000)).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(entry(2000)).toHaveFocus()
  })
})

interface LostStop {
  stop: number
  /** The walls at the start, when not the usual four. */
  before?: number[]
  after: number[]
  next: number
}

describe('the tab stop of the plan list after the focus has left it', () => {
  it.each<[string, LostStop]>([
    ['on the next wall when its wall goes', { stop: 3000, after: [1000, 2000, 4000], next: 4000 }],
    [
      'on the wall before when the last one goes',
      { stop: 4000, after: [1000, 2000, 3000], next: 3000 },
    ],
    [
      'on the wall before when all after it go too',
      { stop: 3000, after: [1000, 2000], next: 2000 },
    ],
    [
      'on the next wall when the wall before goes too',
      { stop: 3000, before: FIVE_WALLS, after: [1000, 4000, 5000], next: 4000 },
    ],
    [
      'with its wall when the order changes',
      { stop: 3000, after: [3000, 1000, 4000, 2000], next: 3000 },
    ],
    [
      'on the first wall when all walls are replaced',
      { stop: 3000, after: [5000, 6000, 7000], next: 5000 },
    ],
  ])('is %s', async (_, { stop, before, after, next }) => {
    const { user, show } = await focusWall(stop, before)
    await user.tab()
    expect(document.body).toHaveFocus()

    show(after)

    expectTheOnlyTabStop(next)
  })
})

describe('the ends of the plan list', () => {
  it('stop the arrows, and Home and End go to them', async () => {
    const { user } = await focusWall(1000)

    for (const [key, length] of [
      ['{ArrowUp}', 1000],
      ['{ArrowLeft}', 1000],
      ['{End}', 4000],
      ['{ArrowDown}', 4000],
      ['{ArrowRight}', 4000],
      ['{Home}', 1000],
    ] as const) {
      await user.keyboard(key)
      expect(entry(length)).toHaveFocus()
      expectTheOnlyTabStop(length)
    }
  })
})
