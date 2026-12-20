import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import { DEFAULT_METRIC_PREFERENCES } from '../../../core'
import { bayNodesOfHouse } from '../../../core/scene/bay-scene-node-test-support'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { bayEditor } from './bay-editor'
import { renderBayInspector } from './bay-inspector-test-support'

afterEach(cleanup)

describe('the "Measure at" choice of a bay inspector, before it is touched', () => {
  it('starts on the outer face for the size fields and for the spoken size', () => {
    renderBayInspector()

    const choice = screen.getByRole('group', { name: 'Measure at' })
    expect(within(choice).getByRole('button', { name: 'Outer face', pressed: true })).toBeVisible()
    expect(within(choice).getByRole('button', { name: 'Inner face', pressed: false })).toBeVisible()
    expect(screen.getByLabelText('Width')).toHaveValue('2.462')
    const [node] = bayNodesOfHouse(southBay())
    expect(bayEditor.measure?.(node!, DEFAULT_METRIC_PREFERENCES)).toBe(
      ', 2.46 m wide, 60.0 cm deep',
    )
  })
})
