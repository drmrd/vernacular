import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import {
  assignSurfacePaint,
  clearSurfacePaint,
  solidTreatment,
  type SurfaceRef,
} from '../../../core'
import { DISTINCT_COLORS, claddingOf } from '../../paint/cladding-values-fixtures-test-support'
import {
  ROOF,
  STORY,
  TRIM,
  choose,
  press,
  renderGables,
} from './roof-finish-section-gables-test-support'
import { pressedOptions } from './roof-finish-section-two-plane-test-support'

afterEach(cleanup)

const [FIRST, SECOND] = DISTINCT_COLORS as [
  (typeof DISTINCT_COLORS)[number],
  (typeof DISTINCT_COLORS)[number],
]
const SOLID = solidTreatment(FIRST.color, 'matte')
const PATTERN_GROUPS = ['Cladding', 'Wall covering', 'Roofing', 'Masonry', 'Mortar']
const WHOLE_ROOF: SurfaceRef = { kind: 'roof-plane', roofId: ROOF.id }

describe('the finish of the trim of a roof', () => {
  it('is a color and a sheen, with no pattern, no image, and no size', () => {
    renderGables({ active: TRIM, paint: [[TRIM, SOLID]] })

    expect(pressedOptions()).toEqual(['Trim'])
    expect(screen.getByLabelText('Search colors')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Finish' })).toBeInTheDocument()
    for (const name of [...PATTERN_GROUPS, 'Image texture']) {
      expect(screen.queryByRole('group', { name })).not.toBeInTheDocument()
    }
    expect(screen.queryByRole('textbox', { name: 'Course height' })).not.toBeInTheDocument()
  })

  it('stores a chosen color on the trim alone', async () => {
    const { dispatch } = renderGables({ active: TRIM, paint: [[STORY, claddingOf('stucco')]] })

    await press(SECOND.name)

    expect(dispatch.mock.calls).toStrictEqual([[assignSurfacePaint(TRIM, SECOND.color, 'matte')]])
  })

  it('stores a chosen sheen on the trim', async () => {
    const { dispatch } = renderGables({ active: TRIM, paint: [[TRIM, SOLID]] })

    await choose('Gloss')

    expect(dispatch.mock.calls).toStrictEqual([[assignSurfacePaint(TRIM, FIRST.color, 'gloss')]])
  })

  it('is cleared by "No finish"', async () => {
    const { dispatch } = renderGables({ active: TRIM, paint: [[TRIM, SOLID]] })

    await press('No finish')

    expect(dispatch.mock.calls).toStrictEqual([[clearSurfacePaint(TRIM)]])
  })

  it('offers no "No finish" while the trim has none, also under a finished roof', () => {
    renderGables({ active: TRIM, paint: [[WHOLE_ROOF, SOLID]] })

    expect(pressedOptions()).toEqual(['Trim'])
    expect(screen.queryByRole('button', { name: 'No finish' })).not.toBeInTheDocument()
  })
})
