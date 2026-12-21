import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, within } from '@testing-library/react'
import { sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { expectFormButtonsInOneNamedGroup } from './form-button-group-test-support'
import { formGroup, renderRoofInspector } from './roof-inspector-two-plane-test-support'

afterEach(cleanup)

describe('the form buttons of the roof inspector', () => {
  it('lie in one group named "Form", with no group without a name around or inside it', () => {
    renderRoofInspector(sampleRoof())

    expect(within(formGroup()).getAllByRole('button').length).toBeGreaterThan(1)
    expectFormButtonsInOneNamedGroup('Form')
  })
})
