import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PLAN_DOWN, qualitySettingsFor, type PlanDirection } from '../../core'
import { SceneLighting } from './scene-lighting'

// The live canvas draws a frame only when something asks for one. One shared log orders each
// change the lighting applies against the frame request, so a test reads whether the request
// came after the change without a GPU.
const collaborators = vi.hoisted(() => ({ events: [] as string[] }))

vi.mock('@react-three/fiber', () => ({
  useThree: (select: (state: { scene: object; gl: object; invalidate: () => void }) => unknown) =>
    select({ scene: {}, gl: {}, invalidate: () => collaborators.events.push('frame requested') }),
}))

vi.mock('../../engine', () => ({
  applyToneMappingOperator: () => collaborators.events.push('tone mapping applied'),
  // Class exports legitimately keep their PascalCase names in the mock.
  // eslint-disable-next-line @typescript-eslint/naming-convention
  SolarLightingProvider: class {
    apply() {
      collaborators.events.push('lighting applied')
    }
    update() {
      collaborators.events.push('lighting updated')
    }
    dispose() {}
  },
}))

const SIDE_FRONT: PlanDirection = { x: 1, y: 0 }

beforeEach(() => {
  collaborators.events.length = 0
})

afterEach(cleanup)

// One site object for every render, so only the prop a case changes reaches the provider.
const SITE = {}

function lightingFor(front: PlanDirection, colorCheck = false) {
  return (
    <SceneLighting
      bounds={null}
      site={SITE}
      front={front}
      realistic
      colorCheck={colorCheck}
      qualitySettings={qualitySettingsFor('full')}
    />
  )
}

function frameRequestedAfter(change: string): boolean {
  return (
    collaborators.events.lastIndexOf('frame requested') > collaborators.events.lastIndexOf(change)
  )
}

describe('SceneLighting asks the idle view for a frame', () => {
  it('after the lighting provider applies on mount', () => {
    render(lightingFor(PLAN_DOWN))

    expect(frameRequestedAfter('lighting applied')).toBe(true)
  })

  it('after a lighting prop update reaches the provider', () => {
    const { rerender } = render(lightingFor(PLAN_DOWN))
    collaborators.events.length = 0

    rerender(lightingFor(SIDE_FRONT))

    expect(collaborators.events).toContain('lighting updated')
    expect(frameRequestedAfter('lighting updated')).toBe(true)
  })

  it('after the tone-mapping operator changes', () => {
    const { rerender } = render(lightingFor(PLAN_DOWN))
    collaborators.events.length = 0

    rerender(lightingFor(PLAN_DOWN, true))

    const applied = collaborators.events.indexOf('tone mapping applied')
    expect(applied).toBeGreaterThanOrEqual(0)
    expect(collaborators.events[applied + 1]).toBe('frame requested')
  })
})
