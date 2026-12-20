import { afterEach, describe, expect, it } from 'vitest'
import { cleanup } from '@testing-library/react'
import {
  BAY_CORNERS,
  pressedForms,
  projectWithRoof,
  renderWallSides,
  roofOfKinds,
} from './roof-wall-sides-test-support'

afterEach(cleanup)

describe('the roof inspector for a hip roof with one side against a wall', () => {
  it('reads three eaves and one abutting side as a hip, as the form buttons do', () => {
    const roof = roofOfKinds(BAY_CORNERS, ['eave', 'eave', 'eave', 'abutting'])

    renderWallSides(projectWithRoof(roof))

    expect(pressedForms()).toEqual(['Hip'])
  })
})
