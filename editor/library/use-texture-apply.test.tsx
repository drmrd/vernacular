import { afterEach, describe, expect, it } from 'vitest'
import type { ReactNode } from 'react'
import { act, cleanup, renderHook, type RenderHookResult } from '@testing-library/react'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
  type EditorSession,
  type SurfaceSelectionStore,
} from '../../bridge'
import {
  colorFromHex,
  createEmptyProject,
  solidTreatment,
  surfaceKey,
  surfaceTint,
  tiledImageTreatment,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { createEditorSession } from '../../session/testing'
import { BRICK, GRASS } from '../paint/texture-picker-test-support'
import { useTextureApply, type TextureApply } from './use-texture-apply'

afterEach(cleanup)

const WALL_FACE: SurfaceRef = { kind: 'wall-face', wallId: 'w1', side: 'left' }
const FLOOR: SurfaceRef = { kind: 'floor', floorId: 'g' }
const CEILING: SurfaceRef = { kind: 'ceiling', floorId: 'g' }
const MAROON = colorFromHex('#6e2b2b')

interface Harness {
  session: EditorSession
  selection: SurfaceSelectionStore
  hook: RenderHookResult<TextureApply, unknown>
}

/** A session whose surfaces already carry `painted`, with `selected` as the active surface. */
function mountHook(
  painted: [SurfaceRef, SurfaceTreatment][] = [],
  selected: SurfaceRef | null = null,
): Harness {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  project.paint = Object.fromEntries(
    painted.map(([ref, treatment]) => [surfaceKey(ref), treatment]),
  )
  const session = createEditorSession(project)
  const selection = createSurfaceSelectionStore()
  if (selected !== null) {
    selection.select(selected)
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <EditorSessionProvider session={session}>
      <SurfaceSelectionProvider store={selection}>{children}</SurfaceSelectionProvider>
    </EditorSessionProvider>
  )
  return { session, selection, hook: renderHook(() => useTextureApply(), { wrapper }) }
}

function treatmentOf(session: EditorSession, surface: SurfaceRef): SurfaceTreatment | undefined {
  return session.getProject().paint?.[surfaceKey(surface)]
}

describe('useTextureApply', () => {
  it('with no surface selected it cannot apply, and apply dispatches nothing', () => {
    const { session, hook } = mountHook()

    act(() => hook.result.current.apply(GRASS))

    expect(hook.result.current.canApply).toBe(false)
    expect(session.canUndo()).toBe(false)
    expect(treatmentOf(session, WALL_FACE)).toBeUndefined()
  })

  it.each<{ name: string; surface: SurfaceRef }>([
    { name: 'wall face', surface: WALL_FACE },
    { name: 'floor', surface: FLOOR },
    { name: 'ceiling', surface: CEILING },
  ])(
    'applies a tiled-image finish with the chosen texture to the selected $name',
    ({ surface }) => {
      const { session, hook } = mountHook([], surface)

      act(() => hook.result.current.apply(GRASS))

      expect(hook.result.current.canApply).toBe(true)
      expect(treatmentOf(session, surface)).toMatchObject({
        kind: 'tiled-image',
        texture: GRASS.reference,
      })
    },
  )

  it('one choice is exactly one undo step', () => {
    const before = solidTreatment(MAROON, 'matte')
    const { session, hook } = mountHook([[WALL_FACE, before]], WALL_FACE)

    act(() => hook.result.current.apply(GRASS))
    act(() => {
      session.undo()
    })

    expect(treatmentOf(session, WALL_FACE)).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })

  it('keeps the present color of the surface as the tint', () => {
    const { session, hook } = mountHook([[FLOOR, solidTreatment(MAROON, 'matte')]], FLOOR)

    act(() => hook.result.current.apply(GRASS))

    expect(treatmentOf(session, FLOOR)).toEqual(
      tiledImageTreatment(GRASS.reference, { tint: MAROON, rotation: 0 }),
    )
  })

  it('keeps the rotation of a surface that already has an image', () => {
    const present = tiledImageTreatment(GRASS.reference, { tint: MAROON, rotation: 90 })
    const { session, hook } = mountHook([[CEILING, present]], CEILING)

    act(() => hook.result.current.apply(BRICK))

    expect(treatmentOf(session, CEILING)).toEqual(
      tiledImageTreatment(BRICK.reference, { tint: MAROON, rotation: 90 }),
    )
  })

  it('reports the texture of the selected surface as active, and none after undo', () => {
    const { session, hook } = mountHook([], WALL_FACE)
    expect(hook.result.current.activeTexture).toBeNull()

    act(() => hook.result.current.apply(GRASS))
    expect(hook.result.current.activeTexture).toEqual(GRASS.reference)

    act(() => {
      session.undo()
    })
    expect(hook.result.current.activeTexture).toBeNull()

    act(() => hook.result.current.apply(GRASS))
    expect(hook.result.current.activeTexture).toEqual(GRASS.reference)
  })

  it('choosing the texture the surface already has dispatches nothing', () => {
    const present = tiledImageTreatment(GRASS.reference, { tint: MAROON, rotation: 90 })
    const { session, hook } = mountHook([[WALL_FACE, present]], WALL_FACE)

    act(() => hook.result.current.apply({ ...GRASS, reference: { ...GRASS.reference } }))

    expect(session.canUndo()).toBe(false)
    expect(treatmentOf(session, WALL_FACE)).toEqual(present)
  })

  it('choosing the same texture twice in one batch leaves one undo step', () => {
    const { session, hook } = mountHook([], WALL_FACE)

    act(() => {
      hook.result.current.apply(GRASS)
      hook.result.current.apply(GRASS)
    })

    expect(treatmentOf(session, WALL_FACE)).toMatchObject({ texture: GRASS.reference })
    act(() => {
      session.undo()
    })
    expect(session.canUndo()).toBe(false)
  })

  it('follows the selection when it moves to another surface', () => {
    const present = tiledImageTreatment(GRASS.reference, { tint: MAROON, rotation: 0 })
    const { session, selection, hook } = mountHook([[WALL_FACE, present]], WALL_FACE)
    expect(hook.result.current.activeTexture).toEqual(GRASS.reference)

    act(() => selection.select(FLOOR))
    expect(hook.result.current.activeTexture).toBeNull()

    act(() => hook.result.current.apply(BRICK))
    expect(treatmentOf(session, FLOOR)).toEqual(
      tiledImageTreatment(BRICK.reference, { tint: surfaceTint(undefined), rotation: 0 }),
    )
    expect(treatmentOf(session, WALL_FACE)).toEqual(present)
  })
})
