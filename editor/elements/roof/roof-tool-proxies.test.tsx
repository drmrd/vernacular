import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { armRoofTool, coverStory, lShapedWalls, mountRoofTool } from './roof-tool-test-support'

const FIRST: Point = { x: 2000, y: 1500 }
const SECOND: Point = { x: 5000, y: 4000 }

function roofLinesToggle(): HTMLElement {
  return screen.getByRole('button', { name: 'Roof lines' })
}

async function turnRoofLinesOff(): Promise<void> {
  await userEvent.click(roofLinesToggle())
  expect(roofLinesToggle()).toHaveAttribute('aria-pressed', 'false')
}

async function chooseSelectTool(): Promise<void> {
  await userEvent.click(screen.getByRole('radio', { name: 'Select' }))
}

async function mountArmed(walls?: ReturnType<typeof lShapedWalls>) {
  const mounted = mountRoofTool(walls === undefined ? {} : { walls })
  await armRoofTool()
  act(() => (document.activeElement as HTMLElement).blur())
  return mounted
}

describe('the proxy of a roof made with the Roof tool', () => {
  it('names the drawn roof and marks it selected', async () => {
    const { pressAt } = await mountArmed()

    pressAt(FIRST)
    pressAt(SECOND)

    expect(screen.getByRole('option', { name: 'Roof 1' })).toHaveAttribute('aria-selected', 'true')
  })

  it('gives each roof of a covered L-shaped story its own option', async () => {
    mountRoofTool({ walls: lShapedWalls() })
    await armRoofTool()

    await coverStory()

    expect(screen.getByRole('option', { name: 'Roof 1' })).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'Roof 2' })).toBeInTheDocument()
  })

  it('selects its roof when Enter is pressed on it', async () => {
    const { pressAt, selection } = await mountArmed()
    pressAt(FIRST)
    pressAt(SECOND)
    act(() => selection.clear())
    const proxy = screen.getByRole('option', { name: 'Roof 1' })
    expect(proxy).toHaveAttribute('aria-selected', 'false')

    proxy.focus()
    fireEvent.keyDown(proxy, { key: 'Enter' })

    expect(proxy).toHaveAttribute('aria-selected', 'true')
  })
})

describe('the Roof lines view toggle with the Roof tool', () => {
  it('is turned on by choosing the Roof tool, and a roof drawn then has its proxy', async () => {
    const { pressAt } = mountRoofTool()
    await turnRoofLinesOff()

    await armRoofTool()
    act(() => (document.activeElement as HTMLElement).blur())

    expect(roofLinesToggle()).toHaveAttribute('aria-pressed', 'true')
    pressAt(FIRST)
    pressAt(SECOND)
    expect(screen.getByRole('option', { name: 'Roof 1' })).toBeInTheDocument()
  })

  it('stays on after Select is chosen again', async () => {
    mountRoofTool()
    await turnRoofLinesOff()
    await armRoofTool()

    await chooseSelectTool()

    expect(roofLinesToggle()).toHaveAttribute('aria-pressed', 'true')
  })

  it('stays on when the Roof tool is chosen with it already on', async () => {
    mountRoofTool()

    await armRoofTool()

    expect(roofLinesToggle()).toHaveAttribute('aria-pressed', 'true')
  })

  it('is turned on by choosing the Roof tool under strict mode', async () => {
    mountRoofTool({ strictMode: true })
    await turnRoofLinesOff()

    await armRoofTool()

    expect(roofLinesToggle()).toHaveAttribute('aria-pressed', 'true')
  })
})
