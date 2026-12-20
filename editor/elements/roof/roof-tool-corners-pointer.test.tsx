import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { elementKey, ROOF_KIND_ID, type Point } from '../../../core'
import { inMillimeters, liveRegionText, roofCorners } from './roof-tool-plan-test-support'
import { armRoofTool, cantedBayWalls, mountRoofTool } from './roof-tool-test-support'

// The outer faces of the bay of `cantedBayWalls`, whose walls are 200 mm thick: the back corners
// sit on the south face of the house and the front corners on the face of the bay front.
const BAY_BACK_WEST: Point = { x: 2958.58, y: -100 }
const BAY_FRONT_WEST: Point = { x: 3958.58, y: -1100 }
const BAY_FRONT_EAST: Point = { x: 6041.42, y: -1100 }
const BAY_BACK_EAST: Point = { x: 7041.42, y: -100 }
const BAY_CORNERS: readonly Point[] = [BAY_BACK_WEST, BAY_FRONT_WEST, BAY_FRONT_EAST, BAY_BACK_EAST]
const OPEN_GROUND: Point = { x: 5000, y: -3000 }
const ROOF_PLACED = 'Roof placed'

async function mountInCorners() {
  const mounted = mountRoofTool({ walls: cantedBayWalls() })
  await armRoofTool()
  await chooseShape('Corners')
  return mounted
}

async function chooseShape(name: 'Rectangle' | 'Corners'): Promise<void> {
  const group = screen.getByRole('radiogroup', { name: 'Shape' })
  await userEvent.click(within(group).getByRole('radio', { name }))
}

type Mounted = Awaited<ReturnType<typeof mountInCorners>>

function pressAll({ pressAt }: Mounted, points: readonly Point[]): void {
  for (const point of points) pressAt(point)
}

function expectBayRoofOnly({ roofs, selection, outlineCorners }: Mounted): void {
  expect(roofs()).toHaveLength(1)
  const roof = roofs()[0]!
  expect(roofCorners(roof)).toEqual(inMillimeters(BAY_CORNERS))
  expect(roof.outline.map((edge) => edge.kind)).toEqual(['eave', 'eave', 'eave', 'eave'])
  expect([...selection.getSelectedIds()]).toEqual([elementKey({ kind: ROOF_KIND_ID, id: roof.id })])
  expect(liveRegionText()).toBe(ROOF_PLACED)
  expect(screen.getByRole('radio', { name: 'Roof' })).toBeChecked()
  expect(outlineCorners()).toBeNull()
}

describe('presses with the Roof tool in Corners', () => {
  it('show an outline through the corners set to the pointer', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, BAY_CORNERS)

    mounted.moveTo(OPEN_GROUND)

    expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
      inMillimeters([...BAY_CORNERS, OPEN_GROUND]),
    )
  })

  it('place nothing while the outline is still open', async () => {
    const mounted = await mountInCorners()

    pressAll(mounted, BAY_CORNERS)

    expect(mounted.roofs()).toEqual([])
    expect(mounted.session.canUndo()).toBe(false)
  })

  it('place one hip roof on the outline when the first corner is pressed again', async () => {
    const mounted = await mountInCorners()

    pressAll(mounted, [...BAY_CORNERS, BAY_BACK_WEST])

    expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/add-roofs'])
    expectBayRoofOnly(mounted)
  })

  it('place one hip roof on the outline when the last corner is pressed again', async () => {
    const mounted = await mountInCorners()

    pressAll(mounted, [...BAY_CORNERS, BAY_BACK_EAST])

    expectBayRoofOnly(mounted)
  })

  it('close the outline within the snap radius of the first corner with snapping off', async () => {
    const mounted = await mountInCorners()
    mounted.turnSnappingOff()
    const nearFirst = { x: BAY_BACK_WEST.x + mounted.snapRadiusMm() / 2, y: BAY_BACK_WEST.y }

    pressAll(mounted, [...BAY_CORNERS, nearFirst])

    expectBayRoofOnly(mounted)
  })

  it('close the outline at three quarters of the snap radius from the first corner', async () => {
    const mounted = await mountInCorners()
    mounted.turnSnappingOff()
    const nearFirst = { x: BAY_BACK_WEST.x + mounted.snapRadiusMm() * 0.75, y: BAY_BACK_WEST.y }

    pressAll(mounted, [...BAY_CORNERS, nearFirst])

    expectBayRoofOnly(mounted)
  })

  it('add a corner instead when pressed beyond the snap radius of the first corner', async () => {
    const mounted = await mountInCorners()
    mounted.turnSnappingOff()
    const beyondFirst = { x: BAY_BACK_WEST.x + mounted.snapRadiusMm() * 1.25, y: BAY_BACK_WEST.y }

    pressAll(mounted, [...BAY_CORNERS, beyondFirst])
    mounted.moveTo(OPEN_GROUND)

    expect(mounted.roofs()).toEqual([])
    expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
      inMillimeters([...BAY_CORNERS, beyondFirst, OPEN_GROUND]),
    )
  })

  it('start a new outline after a roof is placed', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, [...BAY_CORNERS, BAY_BACK_WEST])

    mounted.pressAt(OPEN_GROUND)
    mounted.moveTo(BAY_FRONT_WEST)

    expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
      inMillimeters([OPEN_GROUND, BAY_FRONT_WEST]),
    )
  })
})

describe('the corners set in Corners', () => {
  it('are cleared by choosing Rectangle', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, [BAY_BACK_WEST, BAY_FRONT_WEST])

    await chooseShape('Rectangle')
    await chooseShape('Corners')
    mounted.moveTo(OPEN_GROUND)

    expect(mounted.outlineCorners()).toBeNull()
  })
})

describe('presses with the Roof tool in Rectangle', () => {
  it('show a corner on the first press and place one rectangular roof on the second', async () => {
    const mounted = mountRoofTool({ walls: cantedBayWalls() })
    await armRoofTool()
    const opposite = { x: OPEN_GROUND.x + 2000, y: OPEN_GROUND.y + 1500 }

    mounted.pressAt(OPEN_GROUND)
    mounted.moveTo(opposite)
    expect(mounted.roofs()).toEqual([])
    expect(mounted.outlineCorners()).not.toBeNull()

    mounted.pressAt(opposite)

    expect(mounted.roofs()).toHaveLength(1)
    expect(mounted.roofs()[0]!.outline.map((edge) => edge.kind)).toEqual([
      'eave',
      'eave',
      'eave',
      'eave',
    ])
  })
})
