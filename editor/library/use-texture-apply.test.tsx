import { afterEach, describe, expect, it } from 'vitest'
import type { ReactNode } from 'react'
import { act, cleanup, renderHook, type RenderHookResult } from '@testing-library/react'
import {
  EditorSessionProvider,
  SelectionProvider,
  SurfaceSelectionProvider,
  createSelectionStore,
  createSurfaceSelectionStore,
  type EditorSession,
  type SelectionStore,
  type SurfaceSelectionStore,
} from '../../bridge'
import {
  WALL_NODE_PREFIX,
  addWall,
  colorFromHex,
  createEmptyProject,
  createFloor,
  createWall,
  removeElements,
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
import { elementRefOf } from '../../core/elements/element-ref-test-support'

afterEach(cleanup)

const WALL_FACE: SurfaceRef = { kind: 'wall-face', wallId: 'w1', side: 'left' }
const WALL_FACE_RIGHT: SurfaceRef = { kind: 'wall-face', wallId: 'w1', side: 'right' }
const FLOOR: SurfaceRef = { kind: 'floor', floorId: 'g' }
const CEILING: SurfaceRef = { kind: 'ceiling', floorId: 'g' }
const MAROON = colorFromHex('#6e2b2b')

const wallEntityId = (wallId: string): string => `${WALL_NODE_PREFIX}${wallId}`

interface Harness {
  session: EditorSession
  selection: SurfaceSelectionStore
  entities: SelectionStore
  hook: RenderHookResult<TextureApply, unknown>
}

/**
 * A session over floor `g`, a closed square of walls `w1` to `w4` that derives one room, whose
 * surfaces already carry `painted`. `selected` is the active surface, and the wall or room
 * that owns it is the one selected entity.
 */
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
  const corners = [
    { x: 0, y: 0 },
    { x: 4000, y: 0 },
    { x: 4000, y: 3000 },
    { x: 0, y: 3000 },
  ]
  const walls = corners.map((start, index) =>
    createWall(start, corners[(index + 1) % corners.length] ?? start, { id: `w${index + 1}` }),
  )
  project.floors = [createFloor('G', { id: 'g', walls })]
  project.paint = Object.fromEntries(
    painted.map(([ref, treatment]) => [surfaceKey(ref), treatment]),
  )
  const session = createEditorSession(project)
  const selection = createSurfaceSelectionStore()
  const entities = createSelectionStore()
  if (selected !== null) {
    selection.select(selected)
    entities.select(elementRefOf(entityOwning(selected, session)))
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <EditorSessionProvider session={session}>
      <SelectionProvider store={entities}>
        <SurfaceSelectionProvider store={selection}>{children}</SurfaceSelectionProvider>
      </SelectionProvider>
    </EditorSessionProvider>
  )
  return { session, selection, entities, hook: renderHook(() => useTextureApply(), { wrapper }) }
}

function entityOwning(surface: SurfaceRef, session: EditorSession): string {
  if (surface.kind === 'wall-face') return wallEntityId(surface.wallId)
  const [room] = session.getSceneGraph().rooms
  if (room === undefined) throw new Error('expected the closed square of walls to derive a room')
  return room.id
}

/** Takes the wall out within an open transaction, so that the selection keeps what it holds. */
function removeWallWhileEditing({ session }: Harness, wallId: string): void {
  act(() => {
    session
      .beginTransaction('Remove a wall')
      .dispatch(removeElements([{ kind: 'wall', id: wallId }]))
  })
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
    const { session, selection, entities, hook } = mountHook([[WALL_FACE, present]], WALL_FACE)
    expect(hook.result.current.activeTexture).toEqual(GRASS.reference)

    act(() => {
      selection.select(FLOOR)
      entities.select(elementRefOf(entityOwning(FLOOR, session)))
    })
    expect(hook.result.current.activeTexture).toBeNull()

    act(() => hook.result.current.apply(BRICK))
    expect(treatmentOf(session, FLOOR)).toEqual(
      tiledImageTreatment(BRICK.reference, { tint: surfaceTint(undefined), rotation: 0 }),
    )
    expect(treatmentOf(session, WALL_FACE)).toEqual(present)
  })

  it('applies to the right face of the one selected wall', () => {
    const { session, hook } = mountHook([], WALL_FACE_RIGHT)

    act(() => hook.result.current.apply(GRASS))

    expect(hook.result.current.canApply).toBe(true)
    expect(treatmentOf(session, WALL_FACE_RIGHT)).toMatchObject({ texture: GRASS.reference })
  })
})

describe('useTextureApply once the wall or room that owns the active surface is not the one selected, existing entity', () => {
  const present = tiledImageTreatment(GRASS.reference, { tint: MAROON, rotation: 0 })

  function expectInert({ session, hook }: Harness): void {
    expect(hook.result.current.canApply).toBe(false)
    expect(hook.result.current.activeTexture).toBeNull()

    const paintBefore = session.getProject().paint
    const canUndoBefore = session.canUndo()

    act(() => hook.result.current.apply(BRICK))

    expect(session.canUndo()).toBe(canUndoBefore)
    expect(session.getProject().paint).toBe(paintBefore)
    expect(Object.values(session.getProject().paint ?? {})).not.toContainEqual(
      expect.objectContaining({ texture: BRICK.reference }),
    )
  }

  it('cannot apply after the selection empties', () => {
    const harness = mountHook([[WALL_FACE, present]], WALL_FACE)

    act(() => harness.entities.clear())

    expectInert(harness)
  })

  it('cannot apply after the selected wall is deleted while it stays selected', () => {
    const harness = mountHook([[WALL_FACE, present]], WALL_FACE)

    removeWallWhileEditing(harness, 'w1')

    expect(harness.entities.getSelectedElements()).toContainEqual(elementRefOf(wallEntityId('w1')))
    expectInert(harness)
  })

  it('cannot apply to a wall that an undo removed', () => {
    const harness = mountHook()
    act(() => {
      harness.session.dispatch(addWall('g', { x: 5000, y: 0 }, { x: 9000, y: 0 }))
    })
    const wallId = harness.session.getProject().floors[0]?.walls.at(-1)?.id ?? ''
    act(() => {
      harness.selection.select({ kind: 'wall-face', wallId, side: 'left' })
      harness.entities.select(elementRefOf(wallEntityId(wallId)))
    })
    expect(harness.hook.result.current.canApply).toBe(true)

    act(() => {
      harness.session.undo()
    })

    expectInert(harness)
  })

  it('cannot apply to the floor of a selected room once a wall removes it', () => {
    const harness = mountHook([[FLOOR, present]], FLOOR)
    const room = elementRefOf(entityOwning(FLOOR, harness.session))

    removeWallWhileEditing(harness, 'w1')

    expect(harness.entities.getSelectedElements()).toContainEqual(room)
    expectInert(harness)
  })

  it('cannot apply while several entities are selected', () => {
    const harness = mountHook([[WALL_FACE, present]], WALL_FACE)

    act(() =>
      harness.entities.setSelection([wallEntityId('w1'), wallEntityId('w2')].map(elementRefOf)),
    )

    expectInert(harness)
  })

  it('cannot apply to a wall face while a room is the one selected entity', () => {
    const harness = mountHook([[WALL_FACE, present]], WALL_FACE)

    act(() => harness.entities.select(elementRefOf(entityOwning(FLOOR, harness.session))))

    expectInert(harness)
  })

  it('cannot apply to the floor of another floor while a room is selected', () => {
    const harness = mountHook([], { kind: 'floor', floorId: 'upstairs' })

    expectInert(harness)
  })
})
