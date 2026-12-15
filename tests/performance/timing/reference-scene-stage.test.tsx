import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import {
  createEnvironmentSessionStore,
  createSceneSessionStore,
  useActiveFloorId,
  useEditorSession,
  useEnvironmentSessionStore,
  usePerceivedColorStore,
  useSceneSessionStore,
  useSelection,
  useSetting,
  useSurfaceSelection,
  QUALITY_SETTING,
  type EditorSession,
  type EnvironmentSessionStore,
  type PerceivedColorStore,
  type SceneSessionStore,
  type SelectionStore,
  type SurfaceSelectionStore,
} from '../../../bridge'
import { useSceneSessionStoreOrLocal } from '../../../bridge/react/scene-session-context'
import { createReferenceSession } from './reference-session'
import { ReferenceSceneProviders } from './reference-scene-stage'
import { RENDER_VARIANTS } from './render-variants'
import { RENDER_VARIANT_NAMES } from './timing-run-fixture'

afterEach(cleanup)

interface Seen {
  session: EditorSession
  selection: SelectionStore
  activeFloorId: string | null
  environment: EnvironmentSessionStore
  sceneSession: SceneSessionStore
  perceivedColor: PerceivedColorStore | null
}

/** Renders the providers around a child that reads every hook the live view needs. */
function renderProbe() {
  const stores = {
    session: createReferenceSession(),
    environment: createEnvironmentSessionStore(),
    sceneSession: createSceneSessionStore(),
  }
  const seen: Seen[] = []
  function Probe() {
    seen.push({
      session: useEditorSession(),
      selection: useSelection(),
      activeFloorId: useActiveFloorId(),
      environment: useEnvironmentSessionStore(),
      sceneSession: useSceneSessionStoreOrLocal(),
      perceivedColor: usePerceivedColorStore(),
    })
    return null
  }
  render(
    <ReferenceSceneProviders quality="full" stores={stores}>
      <Probe />
    </ReferenceSceneProviders>,
  )
  const last = seen.at(-1)
  if (last === undefined) throw new Error('the probe child never rendered')
  return { stores, seen: last }
}

describe('ReferenceSceneProviders', () => {
  it('supplies every provider the live view needs, so that nothing throws', () => {
    expect(() => renderProbe()).not.toThrow()
  })

  it('hands the child the given session, the given stores and the first floor as the active floor', () => {
    const { stores, seen } = renderProbe()

    expect(seen.session).toBe(stores.session)
    expect(seen.activeFloorId).toBe('floor-1')
    expect(seen.environment).toBe(stores.environment)
    expect(seen.sceneSession).toBe(stores.sceneSession)
  })

  it('starts with nothing selected and a perceived color store', () => {
    const { seen } = renderProbe()

    expect(seen.selection.getSelectedIds().size).toBe(0)
    expect(seen.perceivedColor).not.toBeNull()
  })
})

/** Renders the providers around a child that reads one hook and records what it saw. */
function renderReading<Value>(read: () => Value): Value {
  const seen: Value[] = []
  function Reader() {
    seen.push(read())
    return null
  }
  render(
    <ReferenceSceneProviders
      quality="full"
      stores={{
        session: createReferenceSession(),
        environment: createEnvironmentSessionStore(),
        sceneSession: givenSceneSession,
      }}
    >
      <Reader />
    </ReferenceSceneProviders>,
  )
  const last = seen.at(-1)
  if (last === undefined) throw new Error('the reader child never rendered')
  return last
}

const givenSceneSession = createSceneSessionStore()

describe('ReferenceSceneProviders surface selection and scene session', () => {
  it('lets a child call useSurfaceSelection without an error', () => {
    expect(() => renderReading(() => useSurfaceSelection())).not.toThrow(/SurfaceSelectionProvider/)
  })

  it('gives a surface selection with no surface selected', () => {
    const selection: SurfaceSelectionStore = renderReading(() => useSurfaceSelection())

    expect(selection.getActiveSurface()).toBeNull()
  })

  it('gives the throwing scene session hook the given scene session store', () => {
    expect(renderReading(() => useSceneSessionStore())).toBe(givenSceneSession)
  })
})

describe('ReferenceSceneProviders quality level', () => {
  function renderAtQuality(quality: 'full' | 'plain') {
    const seen: string[] = []
    function Reader() {
      seen.push(useSetting(QUALITY_SETTING)[0])
      return null
    }
    render(
      <ReferenceSceneProviders
        quality={quality}
        stores={{
          session: createReferenceSession(),
          environment: createEnvironmentSessionStore(),
          sceneSession: createSceneSessionStore(),
        }}
      >
        <Reader />
      </ReferenceSceneProviders>,
    )
    return seen.at(-1)
  }

  it('pins the 3D quality the live view reads to the given level', () => {
    expect(renderAtQuality('plain')).toBe('plain')
    cleanup()
    expect(renderAtQuality('full')).toBe('full')
  })
})

describe('RENDER_VARIANTS', () => {
  it('lists the eight variants of the render time, each name once, in order', () => {
    const names = RENDER_VARIANTS.map((variant) => variant.name)

    expect(names).toEqual([
      'floor, daylight, full',
      'floor, daylight, plain',
      'floor, drafting, full',
      'floor, drafting, plain',
      'building, daylight, full',
      'building, daylight, plain',
      'building, drafting, full',
      'building, drafting, plain',
    ])
    expect(new Set(names).size).toBe(names.length)
  })

  it('carries the scope, lighting mode, and quality level that its name spells out', () => {
    for (const variant of RENDER_VARIANTS) {
      expect(variant.name).toBe(`${variant.scope}, ${variant.lighting}, ${variant.quality}`)
      expect(['floor', 'building']).toContain(variant.scope)
      expect(['drafting', 'daylight']).toContain(variant.lighting)
      expect(['full', 'plain']).toContain(variant.quality)
    }
  })

  it('names the same variants as the report fixture, so that the two cannot drift apart', () => {
    expect(RENDER_VARIANTS.map((variant) => variant.name)).toEqual([...RENDER_VARIANT_NAMES])
  })
})
