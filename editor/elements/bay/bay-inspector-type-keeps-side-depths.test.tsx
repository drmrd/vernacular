import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { sampleBoxBay } from '../../../core/bay/bay-test-support'
import { renderBayInspector, resetBayMeasureFace, textOf } from './bay-inspector-test-support'

afterEach(cleanup)
afterEach(resetBayMeasureFace)

describe('the side depths of a box bay with thick walls that becomes a canted bay', () => {
  it.each(['Outer face', 'Inner face'])('read as before at the chosen %s', async (face) => {
    renderBayInspector(
      sampleBoxBay({ side: 'negative', depth: 600, endDepth: 700, wallThickness: 300 }),
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: face }))
    const left = textOf('Left side')
    const right = textOf('Right side')

    await user.selectOptions(screen.getByLabelText('Type'), 'Canted bay')

    expect(textOf('Left side depth')).toBe(left)
    expect(textOf('Right side depth')).toBe(right)
  })
})
