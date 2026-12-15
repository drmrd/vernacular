import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  computeEnvironmentLighting,
  DEFAULT_CLOUD_COVER,
  daylightSiteFor,
  draftingLighting,
  NEUTRAL_REFERENCE_WHITE,
  PLAN_DOWN,
  qualitySettingsFor,
  referenceLightingInput,
  type EnvironmentLighting,
  type ObservationInstant,
  type PlanDirection,
  type Vector3,
} from '../../core'
import { SceneLighting } from './scene-lighting'

type SceneLightingProps = Parameters<typeof SceneLighting>[0]

// The engine's lighting providers and the 3D library's hooks are the collaborators of
// SceneLighting. A recording stand-in provider shows what the component hands the solar
// provider, so the test reads the lighting the view would render without a GPU.
const collaborators = vi.hoisted(() => ({
  solarUpdates: [] as unknown[],
  solarOptions: [] as unknown[],
  // Each provider's apply and dispose in order, named by the style its options select.
  lifecycle: [] as string[],
}))

vi.mock('@react-three/fiber', () => ({
  useThree: (select: (state: { scene: object; gl: object; invalidate: () => void }) => unknown) =>
    select({ scene: {}, gl: {}, invalidate: () => {} }),
}))

vi.mock('../../engine', () => ({
  applyToneMappingOperator: () => {},
  // Class exports legitimately keep their PascalCase names in the mock.
  // eslint-disable-next-line @typescript-eslint/naming-convention
  SolarLightingProvider: class {
    private readonly style: string
    constructor(options: { sky: boolean }) {
      collaborators.solarOptions.push(options)
      this.style = options.sky ? 'daylight' : 'drafting'
    }
    apply() {
      collaborators.lifecycle.push(`apply ${this.style}`)
    }
    update(_scene: unknown, lighting: unknown) {
      collaborators.solarUpdates.push(lighting)
    }
    dispose() {
      collaborators.lifecycle.push(`dispose ${this.style}`)
    }
  },
}))

const FULL_QUALITY = qualitySettingsFor('full')
const PLAIN_QUALITY = qualitySettingsFor('plain')

const OBSERVED_AT: ObservationInstant = { date: '2026-03-20', minutesSinceMidnight: 630 }

beforeEach(() => {
  collaborators.solarUpdates.length = 0
  collaborators.solarOptions.length = 0
  collaborators.lifecycle.length = 0
})

afterEach(cleanup)

function sampleSiteLighting(): EnvironmentLighting {
  const daylight = daylightSiteFor(undefined, PLAN_DOWN, OBSERVED_AT.date)
  return computeEnvironmentLighting({
    latLong: daylight.latLong,
    northBearing: daylight.northBearing,
    utcOffsetMinutes: daylight.utcOffsetMinutes,
    observedAt: OBSERVED_AT,
    cloudCover: DEFAULT_CLOUD_COVER,
  })
}

function renderRealistic(
  front: PlanDirection,
  observedAt?: ObservationInstant,
  qualitySettings = FULL_QUALITY,
): void {
  render(
    <SceneLighting
      bounds={null}
      realistic
      site={{}}
      front={front}
      observedAt={observedAt}
      qualitySettings={qualitySettings}
    />,
  )
}

function renderDrafting(front: PlanDirection, extra: Partial<SceneLightingProps> = {}) {
  return render(
    <SceneLighting
      bounds={null}
      site={{}}
      front={front}
      qualitySettings={FULL_QUALITY}
      {...extra}
    />,
  )
}

function latestSunDirection(): Vector3 | undefined {
  const latest = collaborators.solarUpdates[collaborators.solarUpdates.length - 1] as
    | EnvironmentLighting
    | undefined
  return latest?.sunDirection
}

const SIDE_FRONT: PlanDirection = { x: 1, y: 0 }

describe('SceneLighting', () => {
  it.each([
    ['no site', undefined],
    ['a site with no location', {}],
  ])('drives the realistic sun at the sample site for %s', (_name, site) => {
    render(
      <SceneLighting
        bounds={null}
        realistic
        site={site}
        front={PLAN_DOWN}
        observedAt={OBSERVED_AT}
        qualitySettings={FULL_QUALITY}
      />,
    )

    const latest = collaborators.solarUpdates[collaborators.solarUpdates.length - 1] as
      | EnvironmentLighting
      | undefined
    expect(latest?.sunDirection).toEqual(sampleSiteLighting().sunDirection)
  })

  it('turns the sample sun with a side front, whose implied north bearing is a quarter turn', () => {
    renderRealistic(SIDE_FRONT, OBSERVED_AT)
    const sideFrontSun = latestSunDirection()
    cleanup()
    collaborators.solarUpdates.length = 0
    renderRealistic(PLAN_DOWN, OBSERVED_AT)
    const planDownSun = latestSunDirection()

    const expected = computeEnvironmentLighting({
      ...referenceLightingInput(),
      northBearing: Math.PI / 2,
    }).sunDirection
    expect(sideFrontSun).toEqual(expected)
    expect(sideFrontSun).not.toEqual(planDownSun)
  })

  it('uses the opening instant when no observation instant is given', () => {
    renderRealistic(PLAN_DOWN)

    expect(latestSunDirection()).toEqual(
      computeEnvironmentLighting(referenceLightingInput()).sunDirection,
    )
  })

  it('runs the daylight provider with its sky and shadows on a 2048 shadow map', () => {
    renderRealistic(PLAN_DOWN, OBSERVED_AT)

    expect(collaborators.solarOptions).toEqual([
      { sky: true, castShadow: true, shadowMapSize: 2048 },
    ])
  })

  it('builds the daylight provider with the shadow map size of the quality level', () => {
    renderRealistic(PLAN_DOWN, OBSERVED_AT, PLAIN_QUALITY)

    expect(collaborators.solarOptions).toEqual([
      { sky: true, castShadow: true, shadowMapSize: 1024 },
    ])
  })

  it('runs the same provider without its sky or shadows for the drafting style', () => {
    renderDrafting(PLAN_DOWN)

    expect(collaborators.solarOptions).toEqual([{ sky: false, castShadow: false }])
  })

  it('hands the drafting provider the paper backdrop it is given', () => {
    renderDrafting(PLAN_DOWN, { backdrop: '#fbf7ef' })

    expect(collaborators.solarOptions).toEqual([
      { sky: false, castShadow: false, backdrop: '#fbf7ef' },
    ])
  })

  it('lights the drafting style with the neutral white key light and dome from the front', () => {
    renderDrafting(SIDE_FRONT)

    const latest = collaborators.solarUpdates[collaborators.solarUpdates.length - 1] as
      | EnvironmentLighting
      | undefined
    expect(latest).toEqual(draftingLighting(SIDE_FRONT))
    expect(latest?.sunColor).toEqual(NEUTRAL_REFERENCE_WHITE)
  })

  it('keeps the drafting light fixed when the observation instant or the cloud cover changes', () => {
    const { rerender } = renderDrafting(SIDE_FRONT, { observedAt: OBSERVED_AT, cloudCover: 0 })

    rerender(
      <SceneLighting
        bounds={null}
        site={{}}
        front={SIDE_FRONT}
        observedAt={{ date: '2026-12-21', minutesSinceMidnight: 1020 }}
        cloudCover={1}
        qualitySettings={FULL_QUALITY}
      />,
    )

    expect(collaborators.solarUpdates.length).toBeGreaterThan(0)
    for (const lighting of collaborators.solarUpdates) {
      expect(lighting).toEqual(draftingLighting(SIDE_FRONT))
    }
  })

  it('still lights drafting with its own lighting when the color check is on', () => {
    renderDrafting(SIDE_FRONT, { colorCheck: true })

    const latest = collaborators.solarUpdates[collaborators.solarUpdates.length - 1]
    expect(latest).toEqual(draftingLighting(SIDE_FRONT))
  })

  it('disposes the drafting provider and applies the daylight provider once when the style switches', () => {
    const { rerender } = renderDrafting(PLAN_DOWN)

    rerender(
      <SceneLighting
        bounds={null}
        site={{}}
        front={PLAN_DOWN}
        realistic
        qualitySettings={FULL_QUALITY}
      />,
    )

    expect(collaborators.lifecycle).toEqual([
      'apply drafting',
      'dispose drafting',
      'apply daylight',
    ])
  })
})
