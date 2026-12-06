import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { useRef, type ReactElement } from 'react'
import { installIntersectionObserver } from './intersection-observer-test-support'
import { useInView } from './use-in-view'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function Probe(): ReactElement {
  const ref = useRef<HTMLDivElement>(null)
  const inView = useInView(ref)
  return (
    <div ref={ref} data-testid="probe">
      {inView ? 'in view' : 'not in view'}
    </div>
  )
}

describe('useInView', () => {
  it('is false until the element comes into view', () => {
    const viewport = installIntersectionObserver()
    render(<Probe />)

    expect(screen.getByText('not in view')).toBeInTheDocument()

    viewport.reveal(screen.getByTestId('probe'))

    expect(screen.getByText('in view')).toBeInTheDocument()
  })

  it('stays true after the element leaves the view', () => {
    const viewport = installIntersectionObserver()
    render(<Probe />)
    const probe = screen.getByTestId('probe')

    viewport.reveal(probe)
    viewport.hide(probe)

    expect(screen.getByText('in view')).toBeInTheDocument()
  })

  it('is true at once where IntersectionObserver is absent', () => {
    render(<Probe />)

    expect(screen.getByText('in view')).toBeInTheDocument()
  })

  it('stops observing the element when it unmounts', () => {
    const viewport = installIntersectionObserver()
    const { unmount } = render(<Probe />)

    unmount()

    expect(viewport.observedCount()).toBe(0)
  })
})
