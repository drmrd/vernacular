import { describe, expect, it } from 'vitest'
import { createElementKindRegistry } from '../elements/element-kind'
import { snapPointToDerivedGrid, snapToDerivedGrid } from '../geometry/tolerance'
import { deriveRoofGeometry, NO_GUTTER_PARTS } from '../index'
import type { RoofGutter, RoofGutterParts } from '../index'
import { createFloor } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { Project } from '../model/types'
import { wrapAroundPorch } from '../porch/porch-inside-corner-samples-test-support'
import { gutteredOnEveryEave, MAIN, WING } from '../roof/joined-roof-gutters-test-support'
import {
  crossGableRoof,
  joinedSamplePorch,
  mainRoof,
  oneStory,
} from '../roof/joined-roof-samples-test-support'
import {
  gutteredShortEaveRoof,
  HOUSE_GUTTER,
  hipRoofWithGutters,
  roofWithGutterLeftOnGable,
  roofWithNoGutterOnGable,
} from '../roof/roof-gutter-samples-test-support'
import { nodesOf } from './nodes-of'
import { projectOf } from './overlapping-roof-bodies-test-support'
import { porchKind } from './porch-kind'
import { roofHit } from './roof-hit'
import { roofKind } from './roof-kind'
import { roofSceneNode, type RoofSceneNode } from './roof-scene-node'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const OFF_GRID_PITCH = 7 / 12
const OFF_GRID_WIDTH_MM = 200 + 1 / 3

const registry = createElementKindRegistry([roofKind, porchKind])
const floor = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 3000 })

const COPPER: RoofGutter = { ...HOUSE_GUTTER, liner: 'copper' }
const EPDM: RoofGutter = { ...HOUSE_GUTTER, liner: 'epdm' }

function snappedParts({ floors, sides, ends }: RoofGutterParts) {
  return {
    floors: floors.map((part) => ({
      ...part,
      height: snapToDerivedGrid(part.height),
      corners: part.corners.map(snapPointToDerivedGrid),
    })),
    sides: sides.map((part) => ({
      ...part,
      from: snapPointToDerivedGrid(part.from),
      to: snapPointToDerivedGrid(part.to),
      bottom: snapToDerivedGrid(part.bottom),
      top: snapToDerivedGrid(part.top),
    })),
    ends: ends.map((part) => ({
      ...part,
      corners: part.corners.map(({ x, y, height }) => ({
        ...snapPointToDerivedGrid({ x, y }),
        height: snapToDerivedGrid(height),
      })),
    })),
  }
}

describe('the gutters of a roof node', () => {
  const offGrid = hipRoofWithGutters(
    { south: { ...HOUSE_GUTTER, width: OFF_GRID_WIDTH_MM } },
    { pitch: OFF_GRID_PITCH },
  )

  it('are the floors, sides, and ends of the derived geometry, snapped to the derived grid', () => {
    const derived = deriveRoofGeometry(offGrid, floor).gutters
    const expected = snappedParts(derived)

    const node = roofSceneNode(offGrid, floor)

    expect([expected.floors.length, expected.sides.length, expected.ends.length]).toEqual([1, 2, 2])
    expect(expected.floors).not.toEqual(derived.floors)
    expect(expected.sides).not.toEqual(derived.sides)
    expect(expected.ends).not.toEqual(derived.ends)
    expect(node.gutters).toEqual(expected)
  })

  it('come with the liner of each edge that has parts, by edge id', () => {
    const roof = hipRoofWithGutters({ south: COPPER, east: EPDM })

    expect(roofSceneNode(roof, floor).gutterLiners).toEqual({ south: 'copper', east: 'epdm' })
  })

  it('name no liner for an eave whose gutter has no fascia to stand behind', () => {
    const node = roofSceneNode(gutteredShortEaveRoof(), floor)

    expect(node.gutterLiners).toEqual({ south: 'terne', east: 'terne', west: 'terne' })
  })

  it.each([
    ['no gutter on any edge', hipRoofWithGutters({})],
    ['a gutter and no overhang to hold it', hipRoofWithGutters({ south: COPPER }, { overhang: 0 })],
  ])('are empty, with no liner, for a roof with %s', (_label, roof) => {
    const node = roofSceneNode(roof, floor)

    expect(node.gutters).toEqual(NO_GUTTER_PARTS)
    expect(node.gutterLiners).toEqual({})
  })

  it.each([
    ['a gutter', hipRoofWithGutters({ south: COPPER })],
    ['no gutter', hipRoofWithGutters({})],
  ])('come with the lining surface of the roof, for a roof with %s', (_label, roof) => {
    const node = roofSceneNode(roof, floor)

    expect(node.gutterSurface).toEqual({ kind: 'roof-gutter', roofId: roof.id })
  })
})

function porchRoofNodeOf(porch: Porch): RoofSceneNode {
  const project = projectOf(oneStory([mainRoof()], [porch]))
  const [node] = nodesOf(createSceneGraphDeriver(registry)(project), porchKind)
  if (node?.roof === undefined) throw new Error('no porch roof node')
  return node.roof
}

describe('the gutters of a porch roof node', () => {
  it.each([
    ['one roof body', joinedSamplePorch()],
    ['two roof bodies merged into one node', wrapAroundPorch()],
  ])('are empty, with no liner, for a porch with %s', (_label, porch) => {
    const node = porchRoofNodeOf(porch)

    expect(node.gutters).toEqual(NO_GUTTER_PARTS)
    expect(node.gutterLiners).toEqual({})
  })
})

function pairProject(main: Roof, wing: Roof): Project {
  return projectOf(oneStory([main, wing]))
}

function byRoofId(nodes: readonly RoofSceneNode[], roofId: string): RoofSceneNode {
  const node = nodes.find((candidate) => candidate.roofId === roofId)
  if (node === undefined) throw new Error(`no roof node ${roofId}`)
  return node
}

/** The nodes after an edit, from the deriver that saw the project before it, and from a new one. */
function nodesAfter(before: Project, after: Project) {
  const derive = createSceneGraphDeriver(registry)
  const first = nodesOf(derive(before), roofKind)
  const second = nodesOf(derive(after), roofKind)
  const fresh = nodesOf(createSceneGraphDeriver(registry)(after), roofKind)
  return { first, second, fresh }
}

describe('the roof nodes of two joined roofs after a gutter edit', () => {
  const bareMain = mainRoof()
  const wing = gutteredOnEveryEave(crossGableRoof())

  it('give the main roof its troughs and the wing what a fresh derivation gives', () => {
    const { first, second, fresh } = nodesAfter(
      pairProject(bareMain, wing),
      pairProject(gutteredOnEveryEave(bareMain), wing),
    )

    expect(byRoofId(second, MAIN).gutters.floors.length).toBeGreaterThan(0)
    expect(byRoofId(second, WING)).toEqual(byRoofId(fresh, WING))
    // The wing troughs end on the valleys until the main roof has troughs to carry them on.
    expect(byRoofId(second, WING).gutters.ends.length).toBe(
      byRoofId(first, WING).gutters.ends.length - 2,
    )
  })

  it('take a change of liner alone', () => {
    const { second } = nodesAfter(
      pairProject(gutteredOnEveryEave(bareMain), wing),
      pairProject(gutteredOnEveryEave(bareMain, COPPER), wing),
    )

    expect(byRoofId(second, MAIN).gutterLiners['south']).toBe('copper')
    expect(byRoofId(second, WING).gutterLiners['west']).toBe('terne')
  })
})

describe('the node of a roof whose gable stores a gutter', () => {
  const HIT_TOLERANCE_MM = 50
  const SOUTH_EAVE_MIDPOINT = { x: 5000, y: -400 }

  function roofNodesOf(roofs: Roof[]): readonly RoofSceneNode[] {
    return nodesOf(createSceneGraphDeriver(registry)(projectOf(oneStory(roofs))), roofKind)
  }

  it('is there, can be selected, and has the troughs of the eaves alone', () => {
    const [node] = roofNodesOf([roofWithGutterLeftOnGable()])
    if (node === undefined) throw new Error('no roof node')

    expect(roofHit.hitTest(node, SOUTH_EAVE_MIDPOINT, HIT_TOLERANCE_MM)).toBe(0)
    expect(node).toEqual(roofNodesOf([roofWithNoGutterOnGable()])[0])
    expect(Object.keys(node.gutterLiners).sort()).toEqual(['east', 'north', 'south'])
  })

  it('joins the roof beside it as it does with no gutter on the gable', () => {
    const wing = gutteredOnEveryEave(crossGableRoof())

    const nodes = roofNodesOf([roofWithGutterLeftOnGable(), wing])

    expect(nodes).toHaveLength(2)
    expect(nodes).toEqual(roofNodesOf([roofWithNoGutterOnGable(), wing]))
  })
})
