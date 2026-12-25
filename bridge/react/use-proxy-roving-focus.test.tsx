import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SceneProxyOverlay } from './scene-proxy-overlay'

afterEach(cleanup)

const ONE_PROXY = [{ id: 'wall:w1', label: 'Wall 1', x: 10, y: 20 }]

describe('an arrow key in the list of the 3D pane', () => {
  it.each(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])(
    'is claimed for %s in a list with one entry, where the focus has nowhere to go',
    (key) => {
      render(<SceneProxyOverlay proxies={ONE_PROXY} selectedIds={new Set()} onSelect={vi.fn()} />)
      const entry = screen.getByRole('option', { name: 'Wall 1' })
      entry.focus()

      const leftStanding = fireEvent.keyDown(entry, { key })

      expect(leftStanding).toBe(false)
      expect(entry).toHaveFocus()
    },
  )
})
