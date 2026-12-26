import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { openPartsWith } from '../../bridge/open-parts-test-support'
import { frameSubscribers } from '../../bridge/react/fiber-frame-test-support'
import { twoFloorEnvironment } from '../../bridge/react/use-opening-motion-floors-test-support'
import { WalkCameraControls } from '../../bridge/react/walk-camera-controls'
import type { LibraryItem, Point, WalkState } from '../../core'
import { useFocusTrap } from '../../editor/design-system/use-focus-trap'
import {
  mountArmed,
  stackAround,
  stackTurnedAt,
} from '../../editor/elements/chimney/chimney-tool-test-support'
import { cantedBayWalls } from '../../editor/elements/roof/roof-tool-test-support'
import {
  useFurniturePlacement,
  type FurniturePlacementValue,
} from '../../editor/plan/furniture-placement-context'
import { FURNITURE_ROTATION_STEP_DEGREES } from '../../editor/plan/place-furniture'
import { mountDragPlan } from '../../editor/plan/plan-drag-test-support'

vi.mock('@react-three/fiber', async () =>
  (await import('../../bridge/react/fiber-frame-test-support')).fiberStandIn(),
)

// A meter in front of the door of the active floor, looking straight at it.
const FACING_THE_DOOR: WalkState = { position: { x: 2000, y: 1700, z: 1000 }, yaw: 0, pitch: 0 }

const OPEN_FLOOR: Point = { x: 2000, y: 3000 }
// One stop of the Chimney tool in a room with slanted walls, where a turned stack looks turned.
const EIGHTH_TURN = Math.PI / 4

const STOOL: LibraryItem = {
  reference: { scope: 'user', contentHash: 'hash-stool' },
  name: 'Stool',
  kind: 'furniture',
  categories: [],
  eras: [],
  footprint: { width: 400, depth: 400 },
  height: 450,
}

const onOpenDoors = vi.fn()

beforeEach(() => onOpenDoors.mockClear())

afterEach(() => {
  cleanup()
  frameSubscribers.clear()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

function mountWalk(): void {
  const env = twoFloorEnvironment('floor')
  render(
    <WalkCameraControls
      enabled
      aimGuide={false}
      root={env.buildRoot()}
      savedWalkPose={FACING_THE_DOOR}
      storedOpenDoorIds={openPartsWith({ [env.doorAId]: ['primary'] })}
      onUserControl={vi.fn()}
      onWalkPose={vi.fn()}
      onOpenDoors={onOpenDoors}
    />,
    { wrapper: env.wrapper },
  )
}

/** Sends one key, R unless told otherwise, and returns whether it was claimed. */
function send(init: KeyboardEventInit = {}, from: HTMLElement = document.body): boolean {
  const event = new KeyboardEvent('keydown', {
    key: 'r',
    code: 'KeyR',
    ...init,
    bubbles: true,
    cancelable: true,
  })
  act(() => {
    from.dispatchEvent(event)
  })
  return event.defaultPrevented
}

function focused(tag: 'input' | 'button'): HTMLElement {
  const element = document.createElement(tag)
  document.body.append(element)
  act(() => element.focus())
  return element
}

interface Shell {
  furniture?: FurniturePlacementValue
}

function ShellProbe({ shell }: { shell: Shell }): null {
  shell.furniture = useFurniturePlacement()
  return null
}

function mountFurnitureTool() {
  const shell: Shell = {}
  const plan = mountDragPlan('furniture', { beside: <ShellProbe shell={shell} /> })
  plan.changeTool('place-furniture')
  return {
    choose: () => act(() => shell.furniture!.armItem(STOOL)),
    rotation: () => shell.furniture!.rotation,
    leave: () => plan.changeTool('select'),
  }
}

/** A tool with a ghost that R turns. */
interface GhostTool {
  expectUnturned: () => void
  expectTurnedOnce: () => void
  putAway: () => Promise<void>
}

async function mountChosenFurniture(): Promise<GhostTool> {
  const tool = mountFurnitureTool()
  tool.choose()
  return {
    expectUnturned: () => expect(tool.rotation()).toBe(0),
    expectTurnedOnce: () => expect(tool.rotation()).toBe(FURNITURE_ROTATION_STEP_DEGREES),
    putAway: async () => tool.leave(),
  }
}

async function mountChimney() {
  const chimney = await mountArmed({ walls: cantedBayWalls() })
  chimney.moveTo(OPEN_FLOOR)
  return chimney
}

async function mountChimneyGhost(): Promise<GhostTool> {
  const { ghostCorners } = await mountChimney()
  return {
    expectUnturned: () => expect(ghostCorners()).toEqual(stackAround(OPEN_FLOOR)),
    expectTurnedOnce: () => expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, EIGHTH_TURN)),
    putAway: () => userEvent.click(screen.getByRole('radio', { name: 'Select' })),
  }
}

// The listeners of the window run in the order in which they were added, so both orders count.
const MOUNT_ORDERS = [
  {
    order: 'before the walk',
    beside: async <T,>(mountTool: () => Promise<T>): Promise<T> => {
      const tool = await mountTool()
      mountWalk()
      return tool
    },
  },
  {
    order: 'after the walk',
    beside: async <T,>(mountTool: () => Promise<T>): Promise<T> => {
      mountWalk()
      return mountTool()
    },
  },
]

const GHOST_TOOLS = [
  { name: 'a chosen piece of furniture', mount: mountChosenFurniture },
  { name: 'the Chimney tool', mount: mountChimneyGhost },
]

function TrappedDialog() {
  const ref = useFocusTrap<HTMLDivElement>()
  return (
    <div ref={ref} role="dialog" aria-label="Trapped">
      <button type="button">Close</button>
    </div>
  )
}

describe.each(GHOST_TOOLS)('R with $name beside a walk', ({ mount }) => {
  it.each(MOUNT_ORDERS)(
    'turns the ghost once and leaves the doors, with the tool mounted $order',
    async ({ beside }) => {
      const tool = await beside(mount)

      send()

      tool.expectTurnedOnce()
      expect(onOpenDoors).not.toHaveBeenCalled()
    },
  )

  it('does neither while it is typed in a text field', async () => {
    mountWalk()
    const tool = await mount()

    expect(send({}, focused('input'))).toBe(false)

    tool.expectUnturned()
    expect(onOpenDoors).not.toHaveBeenCalled()
  })

  it.each([
    { modifier: 'Control', init: { ctrlKey: true } },
    { modifier: 'Command', init: { metaKey: true } },
  ])('does neither with $modifier, which stays with the browser', async ({ init }) => {
    mountWalk()
    const tool = await mount()

    expect(send(init)).toBe(false)

    tool.expectUnturned()
    expect(onOpenDoors).not.toHaveBeenCalled()
  })

  it('shuts the doors again once the tool is put away', async () => {
    mountWalk()
    const tool = await mount()
    send()
    expect(onOpenDoors).not.toHaveBeenCalled()

    await tool.putAway()
    send()

    expect(onOpenDoors).toHaveBeenCalledExactlyOnceWith(new Map())
  })

  it('does neither from inside an open dialog', async () => {
    mountWalk()
    const tool = await mount()
    render(<TrappedDialog />)

    send({}, screen.getByRole('button', { name: 'Close' }))

    tool.expectUnturned()
    expect(onOpenDoors).not.toHaveBeenCalled()
  })
})

describe('Shift+R with the Chimney tool beside a walk', () => {
  it.each(MOUNT_ORDERS)(
    'turns the ghost back once and leaves the doors, with the tool mounted $order',
    async ({ beside }) => {
      const { ghostCorners } = await beside(mountChimney)

      send({ key: 'R', shiftKey: true })

      expect(ghostCorners()).toEqual(stackTurnedAt(OPEN_FLOOR, 7 * EIGHTH_TURN))
      expect(onOpenDoors).not.toHaveBeenCalled()
    },
  )
})

describe('R beside a walk with no ghost to turn', () => {
  it('shuts the doors and turns nothing with the furniture tool and no piece chosen', () => {
    mountWalk()
    const tool = mountFurnitureTool()

    send()

    expect(onOpenDoors).toHaveBeenCalledExactlyOnceWith(new Map())
    expect(tool.rotation()).toBe(0)
  })

  it('shuts the doors with no tool', () => {
    mountWalk()

    send()

    expect(onOpenDoors).toHaveBeenCalledExactlyOnceWith(new Map())
  })
})

describe('Enter with the Chimney tool beside a walk', () => {
  const ENTER = { key: 'Enter', code: 'Enter' }

  it('places one stack', async () => {
    mountWalk()
    const { chimneys } = await mountChimney()

    send(ENTER)

    expect(chimneys()).toHaveLength(1)
  })

  it('places nothing on a focused ordinary button', async () => {
    mountWalk()
    const { chimneys } = await mountChimney()

    send(ENTER, focused('button'))

    expect(chimneys()).toEqual([])
  })
})
