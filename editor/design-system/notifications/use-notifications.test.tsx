import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificationProvider, useNotifications } from './use-notifications'
import { DEFAULT_TOAST_DURATION_MS } from './notification'
import { useEffect, type ReactNode } from 'react'

function wrapper({ children }: { children: ReactNode }) {
  return <NotificationProvider>{children}</NotificationProvider>
}

// Emits from a mount effect, which StrictMode runs a second time during its double mount.
function useNotificationsAnnouncingReady() {
  const api = useNotifications()
  const { info } = api
  useEffect(() => {
    info('Ready', { id: 'ready' })
  }, [info])
  return api
}

describe('useNotifications', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('adds a success toast that auto-dismisses after the default delay', () => {
    const { result } = renderHook(() => useNotifications(), { wrapper })
    act(() => {
      result.current.success('Saved')
    })
    expect(result.current.notifications.map((n) => n.message)).toEqual(['Saved'])
    act(() => {
      vi.advanceTimersByTime(DEFAULT_TOAST_DURATION_MS)
    })
    expect(result.current.notifications).toEqual([])
  })

  it('keeps an error toast until dismissed', () => {
    const { result } = renderHook(() => useNotifications(), { wrapper })
    let id = ''
    act(() => {
      id = result.current.error('Save failed')
    })
    act(() => {
      vi.advanceTimersByTime(DEFAULT_TOAST_DURATION_MS * 10)
    })
    expect(result.current.notifications).toHaveLength(1)
    act(() => {
      result.current.dismiss(id)
    })
    expect(result.current.notifications).toEqual([])
  })

  it('updates a banner in place when re-emitted with the same id', () => {
    const { result } = renderHook(() => useNotifications(), { wrapper })
    act(() => {
      result.current.banner({ id: 'storage-degraded', severity: 'warning', message: 'first' })
    })
    act(() => {
      result.current.banner({ id: 'storage-degraded', severity: 'warning', message: 'second' })
    })
    expect(result.current.notifications).toHaveLength(1)
    expect(result.current.notifications[0]?.message).toBe('second')
  })

  it('leaves no auto-dismiss timer pending after the provider unmounts', () => {
    const { result, unmount } = renderHook(() => useNotifications(), { wrapper })
    const timersBefore = vi.getTimerCount()
    act(() => {
      result.current.success('Saved')
      result.current.info('Copied')
    })

    unmount()

    expect(vi.getTimerCount()).toBe(timersBefore)
  })

  it('starts no timer for a notification emitted after the provider unmounted', () => {
    const { result, unmount } = renderHook(() => useNotifications(), { wrapper })
    const keptSuccess = result.current.success
    unmount()
    const timersBefore = vi.getTimerCount()

    keptSuccess('Saved')

    expect(vi.getTimerCount()).toBe(timersBefore)
  })

  it('still auto-dismisses after the double mount of StrictMode', () => {
    const { result } = renderHook(useNotificationsAnnouncingReady, {
      wrapper,
      reactStrictMode: true,
    })
    act(() => {
      result.current.success('Saved')
    })
    expect(result.current.notifications.map((n) => n.message)).toEqual(['Ready', 'Saved'])

    act(() => {
      vi.advanceTimersByTime(DEFAULT_TOAST_DURATION_MS)
    })

    expect(result.current.notifications).toEqual([])
  })

  it('throws when used outside a provider', () => {
    expect(() => renderHook(() => useNotifications())).toThrow(/NotificationProvider/)
  })
})
