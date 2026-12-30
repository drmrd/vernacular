import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { LibraryItem } from '../../core'
import { useActiveTool } from '../tools/active-tool-context'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { FURNITURE_ROTATION_STEP_DEGREES } from './place-furniture'
import { FurniturePlacementProvider, useFurniturePlacement } from './furniture-placement-context'

afterEach(cleanup)

const chair: LibraryItem = {
  reference: { scope: 'user', contentHash: 'hash-1' },
  name: 'Chair',
  kind: 'furniture',
  categories: [],
  eras: [],
  footprint: { width: 600, depth: 600 },
  height: 750,
}

const table: LibraryItem = {
  ...chair,
  reference: { scope: 'user', contentHash: 'hash-2' },
  name: 'Table',
}

/** The chair as a second listing of the library gives it: equal, and a new object. */
const chairListedAgain: LibraryItem = { ...chair, reference: { ...chair.reference } }

function Probe() {
  const { armed, rotation, armItem, disarm, rotateArmed } = useFurniturePlacement()
  return (
    <div>
      <span data-testid="armed">{armed?.name ?? 'none'}</span>
      <span data-testid="rotation">{rotation}</span>
      <button type="button" onClick={() => armItem(chair)}>
        Arm
      </button>
      <button type="button" onClick={() => armItem(chairListedAgain)}>
        Arm the chair as listed again
      </button>
      <button type="button" onClick={() => armItem(table)}>
        Arm the table
      </button>
      <button type="button" onClick={() => rotateArmed()}>
        Rotate
      </button>
      <button type="button" onClick={() => disarm()}>
        Disarm
      </button>
    </div>
  )
}

function ToolSwitcher() {
  const { setTool } = useActiveTool()
  return (
    <button type="button" onClick={() => setTool('draw-wall')}>
      Use the wall tool
    </button>
  )
}

async function armTheChairAndTurnIt() {
  const user = userEvent.setup()
  render(
    <FurniturePlacementProvider>
      <Probe />
    </FurniturePlacementProvider>,
  )
  await user.click(screen.getByRole('button', { name: 'Arm' }))
  await user.click(screen.getByRole('button', { name: 'Rotate' }))
  return user
}

describe('furniture-placement-context', () => {
  it('arms nothing and applies no rotation by default', () => {
    render(
      <FurniturePlacementProvider>
        <Probe />
      </FurniturePlacementProvider>,
    )

    expect(screen.getByTestId('armed')).toHaveTextContent('none')
    expect(screen.getByTestId('rotation')).toHaveTextContent('0')
  })

  it('arms the picked item with a fresh rotation', async () => {
    const user = userEvent.setup()
    render(
      <FurniturePlacementProvider>
        <Probe />
      </FurniturePlacementProvider>,
    )

    await user.click(screen.getByRole('button', { name: 'Arm' }))

    expect(screen.getByTestId('armed')).toHaveTextContent('Chair')
    expect(screen.getByTestId('rotation')).toHaveTextContent('0')
  })

  it('advances the ghost rotation by one coarse step each rotate', async () => {
    const user = userEvent.setup()
    render(
      <FurniturePlacementProvider>
        <Probe />
      </FurniturePlacementProvider>,
    )

    await user.click(screen.getByRole('button', { name: 'Arm' }))
    await user.click(screen.getByRole('button', { name: 'Rotate' }))

    expect(screen.getByTestId('rotation')).toHaveTextContent(
      String(FURNITURE_ROTATION_STEP_DEGREES),
    )

    await user.click(screen.getByRole('button', { name: 'Rotate' }))

    expect(screen.getByTestId('rotation')).toHaveTextContent(
      String(2 * FURNITURE_ROTATION_STEP_DEGREES),
    )
  })

  it.each(['Arm', 'Arm the chair as listed again'])(
    'keeps the turn when the armed item is chosen again with "%s"',
    async (choice) => {
      const user = await armTheChairAndTurnIt()

      await user.click(screen.getByRole('button', { name: choice }))

      expect(screen.getByTestId('rotation')).toHaveTextContent(
        String(FURNITURE_ROTATION_STEP_DEGREES),
      )
    },
  )

  it('sets the turn to zero when another item is chosen', async () => {
    const user = await armTheChairAndTurnIt()

    await user.click(screen.getByRole('button', { name: 'Arm the table' }))

    expect(screen.getByTestId('armed')).toHaveTextContent('Table')
    expect(screen.getByTestId('rotation')).toHaveTextContent('0')
  })

  it('sets the turn to zero when an item is armed again after a disarm', async () => {
    const user = await armTheChairAndTurnIt()
    await user.click(screen.getByRole('button', { name: 'Disarm' }))

    await user.click(screen.getByRole('button', { name: 'Arm' }))

    expect(screen.getByTestId('rotation')).toHaveTextContent('0')
  })

  it('clears the armed item on disarm', async () => {
    const user = userEvent.setup()
    render(
      <FurniturePlacementProvider>
        <Probe />
      </FurniturePlacementProvider>,
    )

    await user.click(screen.getByRole('button', { name: 'Arm' }))
    await user.click(screen.getByRole('button', { name: 'Disarm' }))

    expect(screen.getByTestId('armed')).toHaveTextContent('none')
  })

  it('disarms when the editor leaves the place-furniture tool', async () => {
    const user = userEvent.setup()
    render(
      <ActiveToolProvider initialTool="place-furniture">
        <FurniturePlacementProvider>
          <Probe />
          <ToolSwitcher />
        </FurniturePlacementProvider>
      </ActiveToolProvider>,
    )

    await user.click(screen.getByRole('button', { name: 'Arm' }))
    expect(screen.getByTestId('armed')).toHaveTextContent('Chair')

    await user.click(screen.getByRole('button', { name: 'Use the wall tool' }))

    expect(screen.getByTestId('armed')).toHaveTextContent('none')
  })

  it('keeps the armed item while the place-furniture tool is still active', async () => {
    const user = userEvent.setup()
    render(
      <ActiveToolProvider initialTool="place-furniture">
        <FurniturePlacementProvider>
          <Probe />
        </FurniturePlacementProvider>
      </ActiveToolProvider>,
    )

    await user.click(screen.getByRole('button', { name: 'Arm' }))

    expect(screen.getByTestId('armed')).toHaveTextContent('Chair')
  })

  it('falls back to an unarmed value outside a provider rather than throwing', () => {
    expect(() => render(<Probe />)).not.toThrow()
    expect(screen.getByTestId('armed')).toHaveTextContent('none')
  })
})
