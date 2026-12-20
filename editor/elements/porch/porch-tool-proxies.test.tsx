import { act, fireEvent, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { armPorchTool, EAST_OUT, mountPorchTool, WEST_ON_FACE } from './porch-tool-test-support'

async function mountArmed() {
  const mounted = mountPorchTool()
  await armPorchTool()
  return mounted
}

describe('the proxy of a porch made with the Porch tool', () => {
  it('names the drawn porch and marks it selected', async () => {
    const { pressAt } = await mountArmed()

    pressAt(WEST_ON_FACE)
    pressAt(EAST_OUT)

    expect(screen.getByRole('option', { name: 'Porch 1' })).toHaveAttribute('aria-selected', 'true')
  })

  it('selects its porch when Enter is pressed on it', async () => {
    const { pressAt, selection, dispatched } = await mountArmed()
    pressAt(WEST_ON_FACE)
    pressAt(EAST_OUT)
    act(() => selection.clear())
    const proxy = screen.getByRole('option', { name: 'Porch 1' })
    expect(proxy).toHaveAttribute('aria-selected', 'false')

    proxy.focus()
    fireEvent.keyDown(proxy, { key: 'Enter' })

    expect(proxy).toHaveAttribute('aria-selected', 'true')
    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch'])
  })

  it('keeps its porch selected when Enter is pressed on it', async () => {
    const { pressAt } = await mountArmed()
    pressAt(WEST_ON_FACE)
    pressAt(EAST_OUT)
    const proxy = screen.getByRole('option', { name: 'Porch 1' })

    proxy.focus()
    fireEvent.keyDown(proxy, { key: 'Enter' })

    expect(proxy).toHaveAttribute('aria-selected', 'true')
  })
})
