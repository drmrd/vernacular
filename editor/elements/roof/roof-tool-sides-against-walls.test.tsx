import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { setCornersAt } from './roof-tool-corners-test-support'
import { liveRegionText } from './roof-tool-plan-test-support'
import {
  BAY_CORNERS,
  blockWithNeighborUpstairs,
  chooseShape,
  drawByCorners,
  drawRectangle,
  kindsAlong,
  mountRoofToolOver,
  ONE_SIDE_AGAINST_THE_WALL,
  WING_CORNERS,
  wingBesideUpperBlock,
  type MountedRoofTool,
} from './roof-tool-sides-test-support'
import { coverStory, planNotice } from './roof-tool-test-support'

function undoOnce({ session }: MountedRoofTool): void {
  act(() => session.undo())
}

function expectOneStepOnly(mounted: MountedRoofTool): void {
  expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/add-roofs'])
  undoOnce(mounted)
  expect(mounted.roofs()).toEqual([])
  expect(mounted.session.canUndo()).toBe(false)
}

describe('placing a roof beside a wall that rises above it', () => {
  it('sets the side of a rectangle along an upper wall against it, in one undo step, and says so', async () => {
    const mounted = await mountRoofToolOver()

    drawRectangle(mounted, WING_CORNERS)

    expect(mounted.roofs()).toHaveLength(1)
    expect(kindsAlong(mounted.roofs()[0]!, WING_CORNERS)).toEqual(ONE_SIDE_AGAINST_THE_WALL)
    expect(liveRegionText()).toBe('Roof placed with 1 side against a wall')
    expectOneStepOnly(mounted)
  })

  it('sets the back side of a canted bay roof drawn by its corners against the wall above it', async () => {
    const mounted = await mountRoofToolOver()
    await chooseShape('Corners')

    drawByCorners(mounted, BAY_CORNERS)

    expect(mounted.roofs()).toHaveLength(1)
    expect(kindsAlong(mounted.roofs()[0]!, BAY_CORNERS)).toEqual(ONE_SIDE_AGAINST_THE_WALL)
    expect(liveRegionText()).toBe('Roof placed with 1 side against a wall')
    expectOneStepOnly(mounted)
  })

  it('sets the same side when the corners are set from the keyboard with Enter', async () => {
    const mounted = await mountRoofToolOver()
    await chooseShape('Corners')

    await setCornersAt(mounted, [...BAY_CORNERS, BAY_CORNERS[0]!])

    expect(mounted.roofs()).toHaveLength(1)
    expect(kindsAlong(mounted.roofs()[0]!, BAY_CORNERS)).toEqual(ONE_SIDE_AGAINST_THE_WALL)
    expect(liveRegionText()).toBe('Roof placed with 1 side against a wall')
    expectOneStepOnly(mounted)
  })

  it('names the number of sides when two sides run along taller walls', async () => {
    const mounted = await mountRoofToolOver(blockWithNeighborUpstairs())

    drawRectangle(mounted, WING_CORNERS)

    expect(kindsAlong(mounted.roofs()[0]!, WING_CORNERS)).toEqual([
      'eave',
      'abutting',
      'eave',
      'abutting',
    ])
    expect(liveRegionText()).toBe('Roof placed with 2 sides against a wall')
  })

  it('sets the side of a story cover along an upper wall against it and keeps the cover sentence', async () => {
    const mounted = await mountRoofToolOver(wingBesideUpperBlock())

    await coverStory()

    expect(mounted.roofs()).toHaveLength(1)
    expect(kindsAlong(mounted.roofs()[0]!, WING_CORNERS)).toEqual(ONE_SIDE_AGAINST_THE_WALL)
    expect(liveRegionText()).toBe('Story covered with 1 roof')
    expectOneStepOnly(mounted)
  })
})

describe('placing the same roof again beside a wall that rises above it', () => {
  it('refuses a second rectangle over the wing and says a roof already covers it', async () => {
    const mounted = await mountRoofToolOver()
    drawRectangle(mounted, WING_CORNERS)

    drawRectangle(mounted, WING_CORNERS)

    expect(mounted.roofs()).toHaveLength(1)
    expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/add-roofs'])
    expect(planNotice()).toBe('A roof already covers that rectangle')
  })

  it('refuses a second canted bay drawn by its corners and says a roof already covers it', async () => {
    const mounted = await mountRoofToolOver()
    await chooseShape('Corners')
    drawByCorners(mounted, BAY_CORNERS)

    drawByCorners(mounted, BAY_CORNERS)

    expect(mounted.roofs()).toHaveLength(1)
    expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/add-roofs'])
    expect(planNotice()).toBe('A roof already covers that outline')
  })
})
