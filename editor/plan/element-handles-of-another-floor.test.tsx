import { act, cleanup, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addRoofs, addWall, ROOF_KIND_ID, WALL_KIND_ID, type Point, type Roof } from '../../core'
import { sampleRoof } from '../../core/roof/roof-samples-test-support'
import { GROUND_FLOOR_ID, UPPER_FLOOR_ID } from '../elements/roof/roof-tool-test-support'
import { useViewOverlay } from '../viewport/view-overlay-context'
import {
  FIRST_ROOF_ID,
  mountRoofsWithTestHandles,
  SOUTH_CORNER,
} from './element-handles-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/** The corner of the first roof after a drag of its handle 1000 mm to the west. */
const DRAGGED_TO: Point = { x: SOUTH_CORNER.x - 1000, y: SOUTH_CORNER.y }
/** A wall of the upper floor whose middle lies under the handle at the south corner. */
const WALL_UNDER_THE_HANDLE = {
  start: { x: SOUTH_CORNER.x - 2000, y: SOUTH_CORNER.y },
  end: { x: SOUTH_CORNER.x + 2000, y: SOUTH_CORNER.y },
}

const UPPER_ROOF_SHIFT_MM = 20000

/** A roof for the upper floor, well clear of the south corner of the first roof. */
function roofOfTheUpperFloor(): Roof {
  const roof = sampleRoof({}, { id: 'roof-upper' })
  const outline = roof.outline.map((edge) => ({
    ...edge,
    start: { x: edge.start.x, y: edge.start.y + UPPER_ROOF_SHIFT_MM },
  }))
  return { ...roof, outline }
}

type Mounted = ReturnType<typeof mountRoofsWithTestHandles>

/** The plan on the upper floor, with the first roof, which is on the ground floor, selected. */
function mountWithTheRoofOfTheFloorBelow(): Mounted {
  const mounted = mountRoofsWithTestHandles({ upperFloor: true })
  mounted.changeActiveFloor(UPPER_FLOOR_ID)
  mounted.select(FIRST_ROOF_ID)
  return mounted
}

function dragFromTheSouthCorner({ pressDown, dragTo, release }: Mounted): void {
  pressDown(SOUTH_CORNER)
  dragTo(DRAGGED_TO)
  release(DRAGGED_TO)
}

function southCornerOf({ roofOutline }: Mounted): Point | undefined {
  return roofOutline().find((edge) => edge.id === 'south')?.start
}

describe('the handles of a selected roof on another floor than the plan shows', () => {
  it('are not painted', async () => {
    const { paintedDots } = mountWithTheRoofOfTheFloorBelow()

    await waitFor(() => expect(paintedDots()).toEqual([]))
  })

  it('are neither painted nor grabbed when the plan draws a roof of its own floor', async () => {
    const mounted = mountRoofsWithTestHandles({ upperFloor: true })
    act(() => void mounted.session.dispatch(addRoofs(UPPER_FLOOR_ID, [roofOfTheUpperFloor()])))
    mounted.changeActiveFloor(UPPER_FLOOR_ID)
    mounted.select(FIRST_ROOF_ID)
    const sentBeforeTheDrag = mounted.dispatched().length

    await waitFor(() => expect(mounted.paintedDots()).toEqual([]))
    dragFromTheSouthCorner(mounted)

    expect(mounted.dispatched()).toHaveLength(sentBeforeTheDrag)
  })

  it('are not offered to the keyboard', () => {
    mountWithTheRoofOfTheFloorBelow()

    expect(screen.queryByRole('button', { name: /^south corner of / })).toBeNull()
  })

  it('are not grabbed by a drag at the place of one', () => {
    const mounted = mountWithTheRoofOfTheFloorBelow()
    const before = mounted.roofOutline()

    dragFromTheSouthCorner(mounted)

    expect(mounted.dispatched()).toEqual([])
    expect(mounted.roofOutline()).toEqual(before)
  })

  it('leave a press at the place of one to the wall that the plan shows there', () => {
    const { session, selection, select, pressAt } = mountWithTheRoofOfTheFloorBelow()
    const { start, end } = WALL_UNDER_THE_HANDLE
    act(() => void session.dispatch(addWall(UPPER_FLOOR_ID, start, end)))
    const wall = session.getProject().floors.find((floor) => floor.id === UPPER_FLOOR_ID)!.walls[0]!
    select(FIRST_ROOF_ID)

    pressAt(SOUTH_CORNER)

    expect(selection.getSelectedElements()).toEqual([{ kind: WALL_KIND_ID, id: wall.id }])
  })

  it('come back, and move the corner, with the floor of the roof and a new selection', async () => {
    const mounted = mountWithTheRoofOfTheFloorBelow()

    mounted.changeActiveFloor(GROUND_FLOOR_ID)
    mounted.select(FIRST_ROOF_ID)

    await waitFor(() => expect(mounted.paintedDots()).toContainEqual(SOUTH_CORNER))
    dragFromTheSouthCorner(mounted)
    expect(southCornerOf(mounted)).toEqual(DRAGGED_TO)
  })
})

function RoofLinesProbe({ report }: { report: (show: (lines: boolean) => void) => void }): null {
  report(useViewOverlay().setShowRoofLines)
  return null
}

/** The plan with the first roof selected, and the switch that the "Roof lines" toggle flips. */
function mountWithARoofLinesSwitch() {
  const toggle: { show?: (lines: boolean) => void } = {}
  const probe = <RoofLinesProbe report={(show) => (toggle.show = show)} />
  const mounted = mountRoofsWithTestHandles({ beside: probe })
  return { ...mounted, showRoofLines: (lines: boolean) => act(() => toggle.show!(lines)) }
}

describe('the handles of a selected roof that the plan hides', () => {
  it('are neither painted nor grabbed while the roof lines are off', async () => {
    const mounted = mountWithARoofLinesSwitch()
    await waitFor(() => expect(mounted.paintedDots()).toContainEqual(SOUTH_CORNER))

    mounted.showRoofLines(false)

    await waitFor(() => expect(mounted.paintedDots()).toEqual([]))
    dragFromTheSouthCorner(mounted)
    expect(mounted.dispatched()).toEqual([])

    mounted.showRoofLines(true)

    await waitFor(() => expect(mounted.paintedDots()).toContainEqual(SOUTH_CORNER))
    expect(mounted.selection.getSelectedElements()).toEqual([
      { kind: ROOF_KIND_ID, id: FIRST_ROOF_ID },
    ])
  })
})
