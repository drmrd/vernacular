import { afterEach, describe, expect, it } from 'vitest'
import { cleanup } from '@testing-library/react'
import { porchFlightSurface, type SurfaceRef } from '../../../core'
import {
  PORCH_GUTTER,
  withPorchGutters,
} from '../../../core/porch/porch-gutter-samples-test-support'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { activeStore, pressedParts, renderSection } from './porch-finish-section-test-support'

afterEach(cleanup)

const porch = withPorchGutters(samplePorch(), { south: PORCH_GUTTER })
const LINING: SurfaceRef = { kind: 'porch-gutter', porchId: porch.id }

describe('the part that the Finish section of a porch chooses for a surface picked in 3D', () => {
  it.each<[string, SurfaceRef, string]>([
    ['the steps for one flight', porchFlightSurface(porch.id, porch.steps[0]!.id), 'Steps'],
    ['the lining itself for the lining of its gutters', LINING, 'Gutter lining'],
  ])('is %s', (_, picked, part) => {
    renderSection({ porch, store: activeStore(picked) })

    expect(pressedParts()).toEqual([part])
  })
})
