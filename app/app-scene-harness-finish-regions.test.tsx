import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'

import { finishRegionRef, surfaceKey, type FinishRegion, type SurfaceTreatment } from '../core'
import { App } from './app'
import { servePublicFiles } from './serve-public-files-test-support'

interface Handed {
  paint?: Record<string, SurfaceTreatment> | undefined
  finishRegions?: readonly FinishRegion[] | undefined
}

const handed = vi.hoisted((): { last: Handed } => ({ last: {} }))

vi.mock('../bridge', async (importOriginal) => {
  const original = await importOriginal<typeof import('../bridge')>()
  function HarnessProbe(props: Handed) {
    handed.last = props
    return null
  }
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the export name of the module
  return { ...original, SceneHarnessView: HarnessProbe }
})

function openHarness(query: string): Handed {
  window.history.replaceState(null, '', `/?fixture=scene-harness${query}`)
  render(<App />)
  return handed.last
}

const keysOf = (regions: readonly FinishRegion[] = []) =>
  regions.map((region) => surfaceKey(finishRegionRef(region)))

describe('the finish regions of the scene harness in the application', () => {
  let originalAddress = ''

  beforeEach(() => {
    originalAddress = window.location.pathname + window.location.search + window.location.hash
    handed.last = {}
    vi.stubGlobal('fetch', servePublicFiles())
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    window.history.replaceState(null, '', originalAddress)
  })

  it('hands the harness the regions of the name in the address, with their paint', () => {
    const { finishRegions, paint } = openHarness('&scene=adjacent-rooms-finishes&regions=wainscot')

    expect(finishRegions).toHaveLength(1)
    expect(Object.keys(paint ?? {})).toEqual(keysOf(finishRegions))
  })

  it('keeps the paint that the address names beside that of the regions', () => {
    const { finishRegions, paint } = openHarness('&paint=room-finishes&regions=wainscot')

    expect(Object.keys(paint ?? {})).toEqual(
      expect.arrayContaining(['room-floor:left-room', ...keysOf(finishRegions)]),
    )
    expect(finishRegions).toHaveLength(1)
  })

  it('hands the harness no region when the address names none', () => {
    expect(openHarness('&paint=room-finishes').finishRegions ?? []).toEqual([])
  })
})
