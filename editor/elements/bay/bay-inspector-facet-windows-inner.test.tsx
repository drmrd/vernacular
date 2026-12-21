import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  bayWithWindowsOfEachKind,
  facetsWithFront,
  FRONT_WINDOW,
} from './bay-facet-windows-test-support'
import {
  enter,
  renderBayInspector,
  storedBay,
  resetBayMeasureFace,
} from './bay-inspector-test-support'

afterEach(() => {
  cleanup()
  resetBayMeasureFace()
})

// The front is 1138 mm long at the inner face, so a centered window of 600 mm starts 269 mm in.
async function showFrontAtTheInnerFace() {
  const rendered = renderBayInspector(bayWithWindowsOfEachKind())
  const user = userEvent.setup()
  await user.click(screen.getByRole('button', { name: 'Inner face' }))
  await user.selectOptions(screen.getByLabelText('Facet'), 'Front')
  return rendered
}

describe('the window position of a bay inspector on the inner face', () => {
  it('shows the position from the left end of the facet at the inner face', async () => {
    await showFrontAtTheInnerFace()

    expect(screen.getByLabelText('Window position')).toHaveValue('0.269')
  })

  it('stores a position typed at the inner face as the same offset that the face gives', async () => {
    const { session } = await showFrontAtTheInnerFace()

    await enter('Window position', '300 mm')

    expect(storedBay(session)?.facets).toEqual(
      facetsWithFront({ window: { ...FRONT_WINDOW, offset: expect.closeTo(-31.07, 1) } }),
    )
  })
})
