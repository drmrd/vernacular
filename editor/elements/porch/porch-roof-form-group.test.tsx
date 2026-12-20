import { afterEach, describe, expect, it } from 'vitest'
import { cleanup } from '@testing-library/react'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { expectFormButtonsInOneNamedGroup } from '../roof/form-button-group-test-support'
import { renderPorch } from './porch-inspector-test-support'
import { roofFormButtonLabels } from './porch-roof-controls-test-support'

afterEach(cleanup)

describe('the roof form buttons of the porch inspector', () => {
  it('lie in one group named "Roof form", with no group without a name around or inside it', () => {
    renderPorch(samplePorch())

    expect(roofFormButtonLabels().length).toBeGreaterThan(1)
    expectFormButtonsInOneNamedGroup('Roof form')
  })
})
