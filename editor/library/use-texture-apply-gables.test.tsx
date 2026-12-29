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
  createFloor,
  createWall,
  exteriorRegionRef,
  solidTreatment,
  storyExteriorRef,
  surfaceKey,
  surfaceTint,
  tiledImageTreatment,
  type SurfaceRef,
  type SurfaceTreatment,
  type Wall,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { GABLE_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { createEditorSession } from '../../session/testing'
import { paintOf } from '../paint/cladding-values-fixtures-test-support'
import { BRICK, GRASS, newHouseProject } from '../paint/texture-picker-test-support'
import { useTextureApply } from './use-texture-apply'

afterEach(cleanup)

const UMBER = colorFromHex('#635147')
const STORY = storyExteriorRef('f1')
const STORY_GRASS = tiledImageTreatment(GRASS.reference, { tint: UMBER, rotation: 90 })
const gableSide = (side: 'outside' | 'inside'): SurfaceRef => ({
  kind: 'gable-wall',
  roofId: 'roof-sample',
  edgeId: 'east',
  side,
})
const OUTSIDE = gableSide('outside')
const INSIDE = gableSide('inside')

interface Choice {
  readonly walls?: Wall[]
  readonly paint: [SurfaceRef, SurfaceTreatment][]
}

/** A selected gable roof over a live session, with `surface` as the active surface. */
function mountRoof(surface: SurfaceRef, ...paint: [SurfaceRef, SurfaceTreatment][]) {
  return mountRoofOver(surface, { paint })
}

function mountRoofOver(surface: SurfaceRef, { walls = [], paint }: Choice) {
  const project = newHouseProject()
  const floor = createFloor('Ground', { id: 'f1', elevation: 0 })
  project.floors = [{ ...floor, walls, roofs: [sampleRoof(GABLE_KINDS)] }]
  project.paint = paintOf(...paint)
  const session = createEditorSession(project)
  const entities = createSelectionStore()
  const surfaces = createSurfaceSelectionStore()
  entities.select(elementRefOf('roof:roof-sample'))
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
  return { hook, entry }
}

describe('useTextureApply with a side of a gable wall active', () => {
  it('marks the image of its story on the outside as the active texture', () => {
    const { hook } = mountRoof(OUTSIDE, [STORY, STORY_GRASS])

    expect(hook.result.current.canApply).toBe(true)
    expect(hook.result.current.activeTexture).toEqual(GRASS.reference)
  })

  it('marks the image of the wall under it over the finish of the story', () => {
    const under = createWall(
      { x: 10000, y: 0 },
      { x: 10000, y: 6000 },
      { id: 'wall-east', thickness: 150 },
    )
    const { hook } = mountRoofOver(OUTSIDE, {
      walls: [under],
      paint: [
        [STORY, STORY_GRASS],
        [
          exteriorRegionRef('wall-east', 'right'),
          tiledImageTreatment(BRICK.reference, { tint: UMBER }),
        ],
      ],
    })

    expect(hook.result.current.activeTexture).toEqual(BRICK.reference)
  })

  it('tints an image with the color that the outside shows, and stores it on the gable', () => {
    const story = solidTreatment(UMBER, 'matte')
    const { hook, entry } = mountRoof(OUTSIDE, [STORY, story])

    act(() => hook.result.current.apply(GRASS))

    const image = tiledImageTreatment(GRASS.reference, { tint: UMBER, rotation: 0 })
    expect(entry(OUTSIDE)).toEqual(image)
    expect(entry(STORY)).toEqual(story)
    expect(hook.result.current.activeTexture).toEqual(GRASS.reference)
  })

  it('reads the entry of the inside alone', () => {
    const { hook, entry } = mountRoof(INSIDE, [STORY, STORY_GRASS])

    expect(hook.result.current.canApply).toBe(true)
    expect(hook.result.current.activeTexture).toBeNull()

    act(() => hook.result.current.apply(BRICK))

    const tint = surfaceTint(undefined)
    expect(entry(INSIDE)).toEqual(tiledImageTreatment(BRICK.reference, { tint, rotation: 0 }))
    expect(entry(OUTSIDE)).toBeUndefined()
  })

  it('applies no image while the trim is active', () => {
    const { hook } = mountRoof({ kind: 'roof-trim', roofId: 'roof-sample' })

    expect(hook.result.current.canApply).toBe(false)
  })
})
