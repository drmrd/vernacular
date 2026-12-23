import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { lockButton, renderBayInspector } from './bay-inspector-test-support'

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
