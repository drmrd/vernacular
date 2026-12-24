import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { createScenePlacementStore } from '../scene-placement/scene-placement-store'
import { ScenePlacementProvider, useScenePlacementStore } from './scene-placement-context'

afterEach(cleanup)

function StoreReadout({ expected }: { expected: unknown }) {
  const store = useScenePlacementStore()
  return <span>{store === expected ? 'same-store' : 'other-store'}</span>
}

describe('useScenePlacementStore', () => {
  it('gives null with no provider, as in the scene harness, so the pane works without one', () => {
    render(<StoreReadout expected={null} />)

    expect(screen.getByText('same-store')).toBeInTheDocument()
  })

  it("gives the provider's store", () => {
    const store = createScenePlacementStore()

    render(
      <ScenePlacementProvider store={store}>
        <StoreReadout expected={store} />
      </ScenePlacementProvider>,
    )

    expect(screen.getByText('same-store')).toBeInTheDocument()
  })
})
