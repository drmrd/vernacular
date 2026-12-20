import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { mansardRoof } from '../../../core/roof/two-plane-roof-samples-test-support'
import { renderRoofInspector } from './roof-inspector-two-plane-test-support'

afterEach(cleanup)

const RULE_SENTENCE = 'Upper pitch must be at least 0 and below Pitch'

describe('Roof inspector rule of the pitch above the break', () => {
  it.each([
    { label: 'Pitch', text: '20' },
    { label: 'Upper pitch', text: '70' },
  ])(
    'names the two fields as they are labeled when $text in $label is refused',
    async ({ label, text }) => {
      renderRoofInspector(mansardRoof())
      const user = userEvent.setup()
      const input = screen.getByLabelText(label)

      await user.clear(input)
      await user.type(input, `${text}{Enter}`)

      expect(screen.getByText(RULE_SENTENCE)).toBeInTheDocument()
    },
  )
})
