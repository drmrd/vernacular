import { describe, expect, it } from 'vitest'

import { addWall, placeOpening, type Opening, type OpeningSceneNode } from '../../core'
import { houseFloor, southBay } from '../../core/bay/bay-house-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { entityIdOf } from '../scene/entity-id'
import { updateNearWallTransparency } from '../scene/near-wall-transparency'
import { enrollNearWallTargets } from '../scene/near-wall-transparency-enrollment'
import { isFaded } from '../scene/near-wall-transparency-test-support'
import { applyOpeningPose } from '../scene/opening-motion'
import {
  expectSameBox,
  lowestPointOfSash,
  meshesOf,
  worldBoxOf,
} from '../scene/opening-motion-test-support'
import { buildOpeningFill } from '../scene/opening-fill-builder'
import { surfaceTableOf } from '../scene/wall-surface-table'
import { structureOf } from './element-builder-test-support'
import {
  CLAPBOARD_STORY,
  STONE_STORY,
  fillGroupOf,
  houseWith,
  objectOf,
  onScreen,
  partOf,
  stonesUnder,
  windowWith,
} from './scene-view-opening-stones-test-support'
import { inputOf } from './scene-view-test-support'

/** In world space plan y maps to -z, so the south of the house is positive z. */
const SOUTH_OF_THE_HOUSE = { x: 4000, z: 9000 }
const BOTH_STONES = ['lintel', 'sill']
const NONE = { kind: 'none' } as const

const fillToday = (node: OpeningSceneNode) =>
  structureOf(buildOpeningFill(node, new NeutralMaterialProvider()))

describe('a window of a stone story in the 3D view', () => {
  it('holds its sill and lintel beside its fill group, which is as it was', () => {
    const { view, graph } = onScreen(houseWith(windowWith()), STONE_STORY)

    const object = objectOf(view.root)
    const fill = fillGroupOf(view.root)

    expect(fill.parent).toBe(object)
    const beside = object.children.filter((child) => child !== fill)
    expect(beside.map(partOf).sort()).toEqual(BOTH_STONES)
    expect(structureOf(fill)).toEqual(fillToday(graph.openings[0]!))
    expect(stonesUnder(fill)).toEqual([])
  })

  it('is selected by a click on a stone as by a click on its fill', () => {
    const { view } = onScreen(houseWith(windowWith()), STONE_STORY)

    const object = objectOf(view.root)

    expect(stonesUnder(object)).toHaveLength(2)
    for (const mesh of meshesOf(object)) {
      expect(entityIdOf(mesh)).toBe('opening:w')
    }
  })

  it('has stones that cannot be painted', () => {
    const { view } = onScreen(houseWith(windowWith()), STONE_STORY)

    const stones = stonesUnder(objectOf(view.root))

    expect(stones).toHaveLength(2)
    for (const stone of stones) {
      expect((surfaceTableOf(stone) ?? []).filter((surface) => surface !== null)).toEqual([])
    }
  })
})

describe('a window with no stones in the 3D view', () => {
  it.each([
    ['under a clapboard story', windowWith(), CLAPBOARD_STORY],
    ['with no paint', windowWith(), undefined],
    ['with both parts stored as none', windowWith({ sill: NONE, lintel: NONE }), STONE_STORY],
  ])('is its fill group alone %s', (_, window, paint) => {
    const { view, graph } = onScreen(houseWith(window), paint)

    const object = objectOf(view.root)

    expect(object).toBe(fillGroupOf(view.root))
    expect(structureOf(object)).toEqual(fillToday(graph.openings[0]!))
    expect(stonesUnder(view.root)).toEqual([])
  })

  it('is its fill group alone in a scene graph with no plan geometry', () => {
    const { view, graph } = onScreen(houseWith(windowWith()), CLAPBOARD_STORY)
    const bare = { ...graph }
    delete bare.planGeometry

    view.update(inputOf(bare, { paint: STONE_STORY }))

    expect(objectOf(view.root)).toBe(fillGroupOf(view.root))
    expect(stonesUnder(view.root)).toEqual([])
  })
})

const DOOR = { width: 900, height: 2032, sillHeight: 0 }

describe('the stones beside a leaf or sash that moves', () => {
  it.each<[Opening['type'], Partial<Opening>, number]>([
    ['single-swing-door', DOOR, 1],
    ['pocket-door', DOOR, 1],
    ['casement-window', {}, 2],
  ])('stay where they are when a %s opens', (type, sizes, stoneCount) => {
    const opening = windowWith({ type, ...sizes })
    const { view, graph } = onScreen(houseWith(opening), STONE_STORY)
    const boxes = () => stonesUnder(view.root).map(worldBoxOf)
    const shut = boxes()
    const shutFill = worldBoxOf(fillGroupOf(view.root))

    applyOpeningPose(view.root, graph.openings[0]!, { primary: 1 })

    expect(worldBoxOf(fillGroupOf(view.root)).equals(shutFill), 'the fill moved').toBe(false)
    expect(shut).toHaveLength(stoneCount)
    boxes().forEach((box, index) => expectSameBox(box, shut[index]!))
  })

  it('stay where they are when the lower sash of a double-hung window rises', () => {
    const { view, graph } = onScreen(houseWith(windowWith()), STONE_STORY)
    const boxes = () => stonesUnder(view.root).map(worldBoxOf)
    const sashBottom = () => lowestPointOfSash(fillGroupOf(view.root), 'lower')
    const shut = boxes()
    const shutBottom = sashBottom()

    applyOpeningPose(view.root, graph.openings[0]!, { lower: 1 })

    expect(sashBottom()).toBeGreaterThan(shutBottom)
    expect(shut).toHaveLength(2)
    boxes().forEach((box, index) => expectSameBox(box, shut[index]!))
  })
})

describe('the stones under the near-wall fade', () => {
  it('fade with the fill of the window when their wall fades', () => {
    const { view, graph } = onScreen(houseWith(windowWith()), STONE_STORY)

    updateNearWallTransparency(enrollNearWallTargets(view.root, graph), SOUTH_OF_THE_HOUSE)

    expect(isFaded(fillGroupOf(view.root))).toBe(true)
    expect(stonesUnder(objectOf(view.root)).map(isFaded)).toEqual([true, true])
  })

  it('fade with the fill of a facet window of a bay, and answer for that window', () => {
    const { view, graph } = onScreen(houseFloor([southBay()]), STONE_STORY)

    updateNearWallTransparency(enrollNearWallTargets(view.root, graph), SOUTH_OF_THE_HOUSE)

    expect(graph.openings).toHaveLength(3)
    for (const node of graph.openings) {
      const fill = view.root.getObjectByName(node.id)!
      const stones = stonesUnder(fill.parent!)
      expect(isFaded(fill), node.id).toBe(true)
      expect(stones.map(isFaded), node.id).toEqual([true, true])
      expect(stones.map(entityIdOf), node.id).toEqual([node.id, node.id])
    }
  })
})

/** A room of 2000 by 2000 mm against the outside of the east wall, from 1500 to 3500 along it. */
const ROOM_CORNERS = [
  { x: 8000, y: 1500 },
  { x: 10_000, y: 1500 },
  { x: 10_000, y: 3500 },
  { x: 8000, y: 3500 },
]

describe('the stones after a change of the face or of its neighbors', () => {
  it('appear when the story changes from clapboard to stone', () => {
    const { view, show } = onScreen(houseWith(windowWith()), CLAPBOARD_STORY)
    expect(stonesUnder(view.root)).toEqual([])

    show(STONE_STORY)

    expect(stonesUnder(objectOf(view.root)).map(partOf).sort()).toEqual(BOTH_STONES)
  })

  it('go when a room is drawn against the window, and no other window is built again', () => {
    const covered = windowWith({ hostWallId: 'east', position: 2500 })
    const open = windowWith({ id: 'open' })
    const { view, show, dispatcher } = onScreen(houseWith(covered, open), STONE_STORY)
    expect(stonesUnder(objectOf(view.root))).toHaveLength(2)
    const untouched = objectOf(view.root, 'open')

    for (const [index, start] of ROOM_CORNERS.slice(0, -1).entries()) {
      dispatcher.dispatch(addWall('ground', start, ROOM_CORNERS[index + 1]!))
    }
    show()

    expect(stonesUnder(objectOf(view.root))).toEqual([])
    expect(objectOf(view.root)).toBe(fillGroupOf(view.root))
    expect(objectOf(view.root, 'open')).toBe(untouched)
    expect(stonesUnder(untouched)).toHaveLength(2)
  })

  it('are built shorter when a second window is placed 60 mm beside the first', () => {
    const { view, show, dispatcher } = onScreen(houseWith(windowWith()), STONE_STORY)
    const eastEnds = () => stonesUnder(objectOf(view.root)).map((mesh) => worldBoxOf(mesh).max.x)
    const alone = objectOf(view.root)
    expect(eastEnds()).toEqual([expect.closeTo(4550, 2), expect.closeTo(4600, 2)])

    dispatcher.dispatch(placeOpening('ground', windowWith({ id: 'second', position: 5060 })))
    show()

    expect(objectOf(view.root)).not.toBe(alone)
    expect(eastEnds()).toEqual([expect.closeTo(4530, 2), expect.closeTo(4530, 2)])
  })
})
