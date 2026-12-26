import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { NotificationProvider, ToastRegion } from '../design-system'
import { useSaveFailureToast } from './use-save-failure-toast'
import type { AutosaveStatus } from '../../bridge'
import type { SaveStatus } from '../../session'

function SaveStatusProbe({ status, onRetry }: { status: SaveStatus; onRetry?: () => void }) {
  useSaveFailureToast(status, onRetry)
  return null
}

describe('useSaveFailureToast', () => {
  it('raises an error toast when the autosave status transitions into error', () => {
    let setStatus: (status: AutosaveStatus) => void = () => {}

    function Harness() {
      const [status, set] = useState<AutosaveStatus>('pending')
      setStatus = set
      return (
        <NotificationProvider>
          <SaveStatusProbe status={status} />
          <ToastRegion />
        </NotificationProvider>
      )
    }

    render(<Harness />)
    expect(screen.queryByRole('alert')).toBeNull()

    act(() => {
      setStatus('error')
    })

    expect(screen.getByRole('alert')).toHaveTextContent(/save failed/i)
  })

  it('offers a Retry action that invokes the callback when one is provided', async () => {
    const onRetry = vi.fn()
    let setStatus: (status: AutosaveStatus) => void = () => {}

    function Harness() {
      const [status, set] = useState<AutosaveStatus>('pending')
      setStatus = set
      return (
        <NotificationProvider>
          <SaveStatusProbe status={status} onRetry={onRetry} />
          <ToastRegion />
        </NotificationProvider>
      )
    }

    render(<Harness />)

    act(() => {
      setStatus('error')
    })

    const retry = screen.getByRole('button', { name: 'Retry' })
    await userEvent.click(retry)

    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('raises a bare error toast with no Retry action when no callback is provided', () => {
    let setStatus: (status: AutosaveStatus) => void = () => {}

    function Harness() {
      const [status, set] = useState<AutosaveStatus>('pending')
      setStatus = set
      return (
        <NotificationProvider>
          <SaveStatusProbe status={status} />
          <ToastRegion />
        </NotificationProvider>
      )
    }

    render(<Harness />)

    act(() => {
      setStatus('error')
    })

    expect(screen.getByRole('alert')).toHaveTextContent(/save failed/i)
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
  })
})

/** Renders the hook beside the toasts, and gives the way to move the save status through steps. */
function renderTheToasts(): (...steps: SaveStatus[]) => void {
  let setStatus: (status: SaveStatus) => void = () => {}

  function Harness() {
    const [status, set] = useState<SaveStatus>('pending')
    setStatus = set
    return (
      <NotificationProvider>
        <SaveStatusProbe status={status} />
        <ToastRegion />
      </NotificationProvider>
    )
  }

  render(<Harness />)
  return (...steps) => {
    for (const step of steps) act(() => setStatus(step))
  }
}

describe('the notice of a failed save', () => {
  it.each(['saved', 'tab-only', 'second-file'] as const)(
    'goes away when a save works and the status turns to %s',
    (worked) => {
      const moveStatus = renderTheToasts()
      moveStatus('error')

      moveStatus('pending', worked)

      expect(screen.queryByRole('alert')).toBeNull()
    },
  )

  it('stays while the next save has not worked yet', () => {
    const moveStatus = renderTheToasts()

    moveStatus('error', 'pending')

    expect(screen.getByRole('alert')).toHaveTextContent(/save failed/i)
  })

  it('leaves none behind after two failed saves and then one that works', () => {
    const moveStatus = renderTheToasts()

    moveStatus('error', 'pending', 'error', 'pending', 'saved')

    expect(screen.queryByRole('alert')).toBeNull()
  })
})
