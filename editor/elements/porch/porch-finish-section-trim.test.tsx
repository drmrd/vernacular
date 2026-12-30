import { afterEach, describe, expect, it } from 'vitest'
import { cleanup } from '@testing-library/react'
import { solidTreatment, type Porch, type SurfaceRef } from '../../../core'
import { stoop } from '../../../core/porch/porch-samples-test-support'
import { distinctSwatches } from '../chimney/chimney-inspector-test-support'
import { exactTreatments } from '../roof/roof-finish-section-two-plane-test-support'
import { partLabels, renderSection } from './porch-finish-section-test-support'

afterEach(cleanup)

const [OWN_COLOR] = distinctSwatches()
const BASE: SurfaceRef = { kind: 'porch-part', porchId: 'porch-sample', part: 'base' }
const paintedBase = exactTreatments([[BASE, solidTreatment(OWN_COLOR.color, 'matte')]])
const masonryStoop: Porch = { ...stoop(), deckMaterial: 'masonry' }

describe('the trim in the Finish section of a porch stoop', () => {
  it('is not offered on a masonry stoop', () => {
    renderSection({ porch: masonryStoop })

    expect(partLabels()).toEqual(['Deck', 'Base', 'Steps'])
  })

  it('is not offered on a wood stoop whose base has a finish of its own', () => {
    renderSection({ porch: stoop(), treatmentFor: paintedBase })

    expect(partLabels()).toEqual(['Deck', 'Base', 'Steps'])
  })

  it('is offered on a wood stoop whose base has none, since the base draws it', () => {
    renderSection({ porch: stoop() })

    expect(partLabels()).toEqual(['Deck', 'Base', 'Steps', 'Trim'])
  })
})
