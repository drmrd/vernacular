import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  ASSIGN_SURFACE_TREATMENT,
  builtinCladdingPatterns,
  colorFromHex,
  getEntry,
  solidTreatment,
  treatmentForPattern,
  type CladdingPattern,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { PatternPicker } from './pattern-picker'
import {
  differingSwatchBytes,
  recordSwatchPaints,
  swatchPixelsIn,
} from './pattern-swatch-test-support'

const CHIMNEY_REF: SurfaceRef = { kind: 'chimney', chimneyId: 'chimney-1' }
const MASONRY_NAMES = [
  'Stucco',
  'Coursed stone',
  'Running bond',
  'One-third running bond',
  'Common bond',
  'English bond',
  'Flemish bond',
  'Stack bond',
]
const CHOICE_NAMES = ['Plain color', ...MASONRY_NAMES]

function claddingNamed(name: string): CladdingPattern {
  return Object.values(builtinCladdingPatterns.entries).find((entry) => entry.name === name)!
}

function renderStackPicker(
  treatment?: SurfaceTreatment,
  dispatch: (command: ProjectCommand) => void = vi.fn(),
) {
  render(<PatternPicker surface={CHIMNEY_REF} treatment={treatment} dispatch={dispatch} />)
}

function masonryRadios(): HTMLInputElement[] {
  const group = screen.getByRole('group', { name: 'Masonry' })
  return within(group).getAllByRole<HTMLInputElement>('radio')
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('PatternPicker for a chimney stack', () => {
  it('lists plain color and the masonry claddings, and no wood siding, under Masonry', () => {
    renderStackPicker()

    const radios = masonryRadios()

    expect(radios.map((radio) => radio.labels?.[0]?.textContent)).toEqual(CHOICE_NAMES)
    CHOICE_NAMES.forEach((name, index) => {
      expect(radios[index]).toHaveAccessibleName(name)
    })
    for (const siding of ['Clapboard siding', 'Shingle siding', 'Board and batten']) {
      expect(screen.queryByRole('radio', { name: siding })).not.toBeInTheDocument()
    }
  })

  it('puts all nine choices in one radio group for the keyboard', () => {
    renderStackPicker()

    const groupNames = masonryRadios().map((radio) => radio.name)

    expect(groupNames).toHaveLength(CHOICE_NAMES.length)
    expect(groupNames[0]).not.toBe('')
    expect(new Set(groupNames).size).toBe(1)
  })

  it('assigns a cladding chosen for the stack to that stack', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    renderStackPicker(undefined, dispatch)

    await user.click(screen.getByRole('radio', { name: 'Common bond' }))

    const sent = dispatch.mock.calls[0]?.[0] as ProjectCommand<typeof ASSIGN_SURFACE_TREATMENT>
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(sent.type).toBe('paint/assign')
    expect(sent.params.key).toBe('chimney:chimney-1')
    expect(sent.params.treatment).toEqual(
      treatmentForPattern(getEntry(builtinCladdingPatterns, 'brick-common-bond')!),
    )
  })

  it.each([
    ['no finish', undefined, 'Plain color'],
    ['a solid color', solidTreatment(colorFromHex('#8a3b2e'), 'matte'), 'Plain color'],
    ['a Flemish bond', treatmentForPattern(claddingNamed('Flemish bond')), 'Flemish bond'],
  ])('checks the choice that shows a stack with %s', (_, treatment, checked) => {
    renderStackPicker(treatment)

    expect(screen.getByRole('radio', { checked: true })).toHaveAccessibleName(checked)
  })

  it('shows above each masonry choice a swatch of its pattern in the registry colors', () => {
    const paints = recordSwatchPaints()

    renderStackPicker()

    for (const name of MASONRY_NAMES) {
      const entry = claddingNamed(name)
      const radio = screen.getByRole<HTMLInputElement>('radio', { name })
      const swatches = Array.from(radio.labels?.[0]?.querySelectorAll('canvas') ?? [])
      expect(swatches).toHaveLength(1)
      expect(swatches[0]?.compareDocumentPosition(radio)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
      expect(differingSwatchBytes(paints, radio, swatchPixelsIn(entry, entry.colors))).toBe(0)
    }
  })
})
