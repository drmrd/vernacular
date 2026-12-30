import { afterEach, describe, expect, it } from 'vitest'
import type { ReactNode } from 'react'
import { act, cleanup, renderHook } from '@testing-library/react'
import {
  EditorSessionProvider,
  SelectionProvider,
  SurfaceSelectionProvider,
  createSelectionStore,
  createSurfaceSelectionStore,
} from '../../bridge'
import {
  colorFromHex,
  exteriorRegionRef,
  solidTreatment,
  surfaceKey,
  tiledImageTreatment,
  type Project,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import {
  HOUSE_FLOOR_ID,
  UPPER_FLOOR_ID,
  houseFloor,
  houseProject,
  houseWithUpperFloor,
  southBay,
} from '../../core/bay/bay-house-test-support'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { createEditorSession } from '../../session/testing'
import { paintOf } from '../paint/cladding-values-fixtures-test-support'
import { BRICK, GRASS } from '../paint/texture-picker-test-support'
import { useTextureApply } from './use-texture-apply'

afterEach(cleanup)

const MAROON = colorFromHex('#6e2b2b')
const UMBER = colorFromHex('#635147')
const FACE = exteriorRegionRef('south', 'right')
const WHOLE: SurfaceRef = { kind: 'wall-face', wallId: 'south', side: 'right' }
const story = (floorId: string): SurfaceRef => ({ kind: 'story-exterior', floorId })
const STORY = story(HOUSE_FLOOR_ID)
const STORY_GRASS = tiledImageTreatment(GRASS.reference, { tint: MAROON, rotation: 90 })

interface Choice {
  readonly project?: Project
  readonly surface?: SurfaceRef
  /** The selected entity that owns the surface. */
  readonly selected?: string
}

/** A house over a live session, with an outdoor face as the active surface. */
function mountFace(paint: Project['paint'], choice: Choice = {}) {
  const { project = houseProject(houseFloor()), surface = FACE, selected = 'wall:south' } = choice
  const session = createEditorSession({ ...project, paint })
  const entities = createSelectionStore()
  const surfaces = createSurfaceSelectionStore()
  entities.select(elementRefOf(selected))
  surfaces.select(surface)
  const wrapper = ({ children }: { children: ReactNode }) => (
    <EditorSessionProvider session={session}>
      <SelectionProvider store={entities}>
        <SurfaceSelectionProvider store={surfaces}>{children}</SurfaceSelectionProvider>
      </SelectionProvider>
    </EditorSessionProvider>
  )
  const hook = renderHook(() => useTextureApply(), { wrapper })
  const entry = (ref: SurfaceRef) => session.getProject().paint?.[surfaceKey(ref)]
  return { session, hook, entry }
}

describe('useTextureApply with an outdoor face active', () => {
  it.each<[string, SurfaceRef, SurfaceTreatment]>([
    ['the image of its story', STORY, STORY_GRASS],
    ['the image of its whole side', WHOLE, STORY_GRASS],
    ['its own image', FACE, STORY_GRASS],
  ])('marks %s as the active texture', (_, painted, treatment) => {
    const { hook } = mountFace(paintOf([painted, treatment]))

    expect(hook.result.current.canApply).toBe(true)
    expect(hook.result.current.activeTexture).toEqual(GRASS.reference)
  })

  it('stores another image on the wall alone, over the tint and turn of the story', () => {
    const { session, hook, entry } = mountFace(paintOf([STORY, STORY_GRASS]))

    act(() => hook.result.current.apply(BRICK))

    expect(entry(FACE)).toEqual(
      tiledImageTreatment(BRICK.reference, { tint: MAROON, rotation: 90 }),
    )
    expect(entry(STORY)).toEqual(STORY_GRASS)
    expect(hook.result.current.activeTexture).toEqual(BRICK.reference)

    act(() => {
      session.undo()
    })

    expect(entry(FACE)).toBeUndefined()
    expect(session.canUndo()).toBe(false)
  })

  it('tints a chosen image with the old color of the whole side', () => {
    const { hook, entry } = mountFace(paintOf([WHOLE, solidTreatment(UMBER, 'matte')]))

    act(() => hook.result.current.apply(GRASS))

    expect(entry(FACE)).toEqual(tiledImageTreatment(GRASS.reference, { tint: UMBER, rotation: 0 }))
  })

  it('reads the story of an upper wall', () => {
    const paint = paintOf(
      [STORY, STORY_GRASS],
      [story(UPPER_FLOOR_ID), tiledImageTreatment(BRICK.reference, { tint: UMBER })],
    )
    const { hook } = mountFace(paint, {
      project: houseWithUpperFloor(),
      surface: exteriorRegionRef('upper-south', 'right'),
      selected: 'wall:upper-south',
    })

    expect(hook.result.current.activeTexture).toEqual(BRICK.reference)
  })

  it('reads the story of the host wall for a facet of a bay', () => {
    const { hook } = mountFace(paintOf([STORY, STORY_GRASS]), {
      project: houseProject(houseFloor([southBay()])),
      surface: exteriorRegionRef('bay:bay-1:facet:0', 'right'),
      selected: 'bay:bay-1',
    })

    expect(hook.result.current.canApply).toBe(true)
    expect(hook.result.current.activeTexture).toEqual(GRASS.reference)
  })
})

describe('useTextureApply with the story of the selected wall or bay active', () => {
  it.each([
    ['a wall', 'wall:south', houseFloor()],
    ['a bay', 'bay:bay-1', houseFloor([southBay()])],
  ])('stores the image on the story, for %s', (_, selected, floor) => {
    const choice = { project: houseProject(floor), surface: STORY, selected }
    const { session, hook } = mountFace(paintOf([STORY, STORY_GRASS]), choice)

    expect(hook.result.current.canApply).toBe(true)
    expect(hook.result.current.activeTexture).toEqual(GRASS.reference)

    act(() => hook.result.current.apply(BRICK))

    const image = tiledImageTreatment(BRICK.reference, { tint: MAROON, rotation: 90 })
    expect(session.getProject().paint).toEqual(paintOf([STORY, image]))
  })

  it('stores the first image of a bare story on the story', () => {
    const { session, hook } = mountFace(undefined, { surface: STORY })

    expect(hook.result.current.canApply).toBe(true)

    act(() => hook.result.current.apply(BRICK))

    expect(Object.keys(session.getProject().paint ?? {})).toEqual([surfaceKey(STORY)])
    expect(hook.result.current.activeTexture).toEqual(BRICK.reference)
  })
})
