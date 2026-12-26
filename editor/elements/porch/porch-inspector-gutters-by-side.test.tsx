import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, within } from '@testing-library/react'
import {
  PORCH_GUTTER,
  withPorchGutters,
} from '../../../core/porch/porch-gutter-samples-test-support'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { gutterGroup } from './porch-gutter-inspector-test-support'
import { renderPorch } from './porch-inspector-test-support'

afterEach(cleanup)

const HALF_TURN_RADIANS = Math.PI

const sideBox = (name: string): HTMLElement => within(gutterGroup()).getByRole('checkbox', { name })

describe('Porch inspector gutters "By side"', () => {
  it('names each row by the compass side it faces, turned by the north bearing', () => {
    renderPorch(withPorchGutters(samplePorch(), { south: PORCH_GUTTER }), {
      northBearing: HALF_TURN_RADIANS,
    })

    expect(sideBox('North edge')).toBeChecked()
    expect(sideBox('West edge')).not.toBeChecked()
    expect(sideBox('East edge')).not.toBeChecked()
  })
})
