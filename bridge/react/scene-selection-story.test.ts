import { describe, expect, it } from 'vitest'
import { PerspectiveCamera, Raycaster } from '../../engine/testing'

import {
  colorFromHex,
  deriveSceneGraph,
  exteriorRegionRef,
  solidTreatment,
  surfaceKey,
  type Project,
  type SceneGraph,
  type SurfaceRef,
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
import { createPerceivedColorStore } from '../perceived-color/perceived-color-store'
import { createSelectionStore } from '../selection/selection-store'
import { createSurfaceSelectionStore } from '../selection/surface-selection-store'
import { centerClick, stubCanvas } from './scene-pick-test-support'
import { commitSelectionAt } from './scene-selection'

// The first cladding on a story goes to the story, so a click on an outdoor face of a bare story
// targets the story until the wall or bay under it is the one selected entity.

const house = deriveSceneGraph(houseProject(houseFloor([southBay()])))
const twoStories = deriveSceneGraph(houseWithUpperFloor())

const story = (floorId: string): SurfaceRef => ({ kind: 'story-exterior', floorId })
const STORY = story(HOUSE_FLOOR_ID)
const SOUTH_FACE = exteriorRegionRef('south', 'right')
const FACET_FACE = exteriorRegionRef('bay:bay-1:facet:1', 'right')

const clad = (surface: SurfaceRef): Project['paint'] => ({
  [surfaceKey(surface)]: solidTreatment(colorFromHex('#8a9a7b'), 'matte'),
})

interface Choice {
  readonly paint?: Project['paint']
  readonly selected?: readonly string[]
  readonly graph?: SceneGraph
  /** False leaves `readScene` out, as a host with no session does. */
  readonly read?: boolean
}

/** Commits a click that picks `surface` on the entity `key`. */
function click(key: string, surface: SurfaceRef, choice: Choice = {}) {
  const { paint, selected = [], graph = house, read = true } = choice
  const selection = createSelectionStore()
  selection.setSelection(selected.map(elementRefOf))
  const surfaceSelection = createSurfaceSelectionStore()
  const perceivedColor = createPerceivedColorStore()
  commitSelectionAt(centerClick(), {
    domElement: stubCanvas(),
    camera: new PerspectiveCamera(),
    raycaster: new Raycaster(),
    pick: () => ({ element: elementRefOf(key), surface, point: null }),
    selection,
    surfaceSelection,
    perceivedColor,
    ...(read ? { readScene: () => ({ graph, paint }) } : {}),
  })
  return { active: surfaceSelection.getActiveSurface(), sample: perceivedColor.getRequest() }
}

const CLADDINGS = [
  { by: 'the story entry', paint: clad(STORY) },
  { by: 'another wall', paint: clad(exteriorRegionRef('north', 'right')) },
]

describe('commitSelectionAt on an outdoor face of a wall that is not selected', () => {
  it.each([
    ['nothing is selected', []],
    ['another wall is selected', ['wall:east']],
    ['it is one of several selected walls', ['wall:south', 'wall:east']],
  ])('targets the story of a bare story when %s', (_, selected) => {
    expect(click('wall:south', SOUTH_FACE, { selected }).active).toEqual(STORY)
  })

  it.each(CLADDINGS)('targets the face on a story clad by $by', ({ paint }) => {
    expect(click('wall:south', SOUTH_FACE, { paint }).active).toEqual(SOUTH_FACE)
  })

  it('targets the story of the wall, on an upper story above a clad one', () => {
    const face = exteriorRegionRef('upper-south', 'right')

    const { active } = click('wall:upper-south', face, { graph: twoStories, paint: clad(STORY) })

    expect(active).toEqual(story(UPPER_FLOOR_ID))
  })

  it('targets the story of its bay for a facet', () => {
    expect(click('bay:bay-1', FACET_FACE).active).toEqual(STORY)
  })

  it('asks for a sample of the face that was hit, though the story is the target', () => {
    const { active, sample } = click('wall:south', SOUTH_FACE)

    expect(active).toEqual(STORY)
    expect(sample).toEqual({ surface: SOUTH_FACE, ndc: { x: 0, y: 0 } })
  })

  it('targets the face when no scene is read', () => {
    expect(click('wall:south', SOUTH_FACE, { read: false }).active).toEqual(SOUTH_FACE)
  })
})

describe('commitSelectionAt on an outdoor face of the one selected wall or bay', () => {
  it.each([{ by: 'nothing', paint: undefined }, ...CLADDINGS])(
    'targets the face on a story clad by $by',
    ({ paint }) => {
      const wall = click('wall:south', SOUTH_FACE, { paint, selected: ['wall:south'] })
      const bay = click('bay:bay-1', FACET_FACE, { paint, selected: ['bay:bay-1'] })

      expect(wall.active).toEqual(SOUTH_FACE)
      expect(bay.active).toEqual(FACET_FACE)
    },
  )
})

describe('commitSelectionAt on a surface that is no outdoor face, on a bare story', () => {
  it.each<[string, SurfaceRef]>([
    ['a whole side', { kind: 'wall-face', wallId: 'south', side: 'left' }],
    ['a gable', { kind: 'gable-wall', roofId: 'r1', edgeId: 'east', side: 'outside' }],
  ])('passes %s through', (_, surface) => {
    expect(click('wall:south', surface).active).toEqual(surface)
  })
})
