import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { lockButton, renderBayInspector, resetBayMeasureFace } from './bay-inspector-test-support'

afterEach(cleanup)

describe('the lock of a canted bay whose type is changed', () => {
  it('keeps both sides equal again after the released bay was a box for a while', async () => {
    const user = userEvent.setup()
    renderBayInspector()
    await user.click(lockButton())
    expect(lockButton()).toHaveAttribute('aria-pressed', 'false')

    await user.selectOptions(screen.getByLabelText('Type'), 'Box bay')
    await user.selectOptions(screen.getByLabelText('Type'), 'Canted bay')

    expect(lockButton()).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Right side')).toHaveAttribute('readonly')
  })
})

describe('the status line of the lock when "Measure at" changes', () => {
  afterEach(resetBayMeasureFace)

  // With facet walls of 100 mm on a 150 mm host, a side at 60 degrees reads 0.664 at the outer face
  // and 0.722 at the inner face.
  it('empties, and leaves no length from the outer face above a field at the inner face', async () => {
    const user = userEvent.setup()
    renderBayInspector(southBay({ endSideAngle: 60, wallThickness: 100 }))
    await user.click(lockButton())
    expect(screen.getByRole('status').textContent).toBe(
      'Right side set to 0.664 m to match the left side.',
    )

    await user.click(screen.getByRole('button', { name: 'Inner face' }))

    expect(screen.getByLabelText('Right side')).toHaveValue('0.722')
    expect(screen.getByRole('status').textContent).toBe('')
  })
})
