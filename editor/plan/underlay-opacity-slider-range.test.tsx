import { cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { UNDERLAY_OPACITY_RANGE, createUnderlay } from '../../core'
import { UnderlayRow } from './underlay-panel'
import { renderWithSession } from './underlay-test-support'

afterEach(cleanup)

describe('the opacity slider of an underlay', () => {
  it('runs over the range of opacities that the project takes', () => {
    const underlay = createUnderlay({
      image: { scope: 'project', contentHash: 'deadbeef' },
      width: 1024,
      height: 768,
    })
    renderWithSession(
      <UnderlayRow
        floorId="ground"
        underlay={underlay}
        label="Plan scan"
        dispatch={vi.fn()}
        onCalibrate={vi.fn()}
      />,
    )

    const slider = screen.getByRole('slider', { name: /opacity/i })

    expect(slider).toHaveAttribute('min', String(UNDERLAY_OPACITY_RANGE.min))
    expect(slider).toHaveAttribute('max', String(UNDERLAY_OPACITY_RANGE.max))
  })
})
