// @vitest-environment node
// Pure byte/zip logic; node aligns Uint8Array realms with the fflate-backed codec.
import { describe, expect, it } from 'vitest'
import {
  CURRENT_SCHEMA_VERSION,
  assignSurfaceTreatment,
  clearSurfacePaint,
  colorFromHex,
  createChimney,
  createTolerantValidator,
  decodeDocument,
  encodeDocument,
  exteriorRegionRef,
  facetWallId,
  patternFamilyFor,
  porchFlightSurface,
  removeFloor,
  removePorch,
  setBay,
  setPorchRoofGutters,
  solidTreatment,
  storyExteriorRef,
  surfaceKey,
  treatmentForPattern,
  type Floor,
  type Porch,
  type Project,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import {
  HOUSE_FLOOR_ID,
  UPPER_FLOOR_ID,
  houseFloor,
  houseProject,
  upperWalls,
} from '../../core/bay/bay-house-test-support'
import { SKEWED_BOX } from '../../core/bay/bay-two-depths-face-test-support'
import { runningBond } from '../../core/commands/testing/brick-bond-fixture'
import {
  exteriorScope,
  regionKey,
  roomScope,
  storedRegion,
} from '../../core/commands/testing/finish-region-fixture'
import { projectDispatcher } from '../../core/commands/testing/sample-results'
import { checkCurrentSchema } from '../../core/format/current-schema'
import { walled } from '../../core/porch/porch-cheek-walls-test-support'
import { PORCH_GUTTER, withPorchGutters } from '../../core/porch/porch-gutter-samples-test-support'
import { windowWith } from '../../core/scene/opening-stones-test-support'
import { houseRoof } from '../../core/scene/walls-beside-porches-test-support'
import { bytesOf, metaOf } from '../fixtures/projects/versions/fixture-documents'
import { publishedSchema, valueOf, writtenDocument } from './schema-revision-test-support'

const REVISION_WITH_THE_FINISHES = 12
const PARLOR = 'parlor'
const PAINT = solidTreatment(colorFromHex('#9aa583'), 'satin')

/** The first pattern that the pickers list for the surface. */
function firstPatternOf(ref: SurfaceRef): SurfaceTreatment {
  const [pattern] = Object.values(patternFamilyFor(ref)?.entries ?? {})
  if (pattern === undefined) throw new Error(`no patterns for ${ref.kind}`)
  return treatmentForPattern(pattern)
}

/** A porch with a stone deck, a stone flight between cheek walls, and a gutter on its front. */
function stonePorch(id: string): Porch {
  const porch = withPorchGutters(walled({}, { deckMaterial: 'stone' }), { south: PORCH_GUTTER })
  return { ...porch, id }
}

const PORCH = stonePorch('porch')
const UPPER_PORCH = stonePorch('upper-porch')
const FLIGHT_ID = PORCH.steps[0]!.id

const PATTERNED: SurfaceRef[] = [
  storyExteriorRef(HOUSE_FLOOR_ID),
  { kind: 'story-walls', floorId: HOUSE_FLOOR_ID },
  { kind: 'floor', floorId: HOUSE_FLOOR_ID },
  { kind: 'porch-floor', porchId: PORCH.id },
  { kind: 'porch-roof', porchId: PORCH.id },
  { kind: 'chimney', chimneyId: 'stack' },
]
const PAINTED: SurfaceRef[] = [
  { kind: 'porch-gutter', porchId: PORCH.id },
  { kind: 'porch-part', porchId: PORCH.id, part: 'columns' },
  porchFlightSurface(PORCH.id, FLIGHT_ID),
  { kind: 'porch-floor', porchId: UPPER_PORCH.id },
  storyExteriorRef(UPPER_FLOOR_ID),
]
const FRONT_OF_THE_BAY = exteriorRegionRef(facetWallId(SKEWED_BOX.bay.id, 1), 'right')

const paint = {
  ...Object.fromEntries(PATTERNED.map((ref) => [surfaceKey(ref), firstPatternOf(ref)])),
  ...Object.fromEntries(PAINTED.map((ref) => [surfaceKey(ref), PAINT])),
  [surfaceKey(FRONT_OF_THE_BAY)]: runningBond(),
  [`room-walls:${PARLOR}`]: PAINT,
  [regionKey('dado')]: PAINT,
  [regionKey('upper-band')]: PAINT,
}

const GROUND: Floor = houseFloor([SKEWED_BOX.bay], {
  porches: [PORCH],
  roofs: [houseRoof(2300)],
  openings: [windowWith({ position: 6500, sill: { kind: 'none' }, lintel: { kind: 'stone' } })],
})
const UPPER: Floor = houseFloor([], {
  id: UPPER_FLOOR_ID,
  elevation: 3000,
  walls: upperWalls(),
  porches: [UPPER_PORCH],
})

/** A house of two stories that stores every field of the finishes, the porches, and the bays. */
function house(): Project {
  return structuredClone({
    ...houseProject(GROUND, UPPER),
    chimneys: [createChimney({ id: 'stack', position: { x: 1, y: 1 }, baseFloorId: 'ground' })],
    roomRecords: [
      {
        id: PARLOR,
        floorId: HOUSE_FLOOR_ID,
        boundary: ['south', 'east', 'north', 'west'].map((wallId) => ({ wallId })),
        anchor: { x: 4000, y: 3000 },
      },
    ],
    finishRegions: [
      storedRegion('dado', roomScope(PARLOR)),
      storedRegion('upper-band', exteriorScope(UPPER_FLOOR_ID)),
    ],
    paint,
  })
}

const savedAndRead = (project: Project): Project =>
  valueOf(decodeDocument(encodeDocument(project, undefined).bytes)).project

describe('one file with every field of the finishes, the porches, and the bays', () => {
  it('is what the format allows, and reads back as it was written', () => {
    const { bytes } = encodeDocument(house(), undefined)

    const decoded = valueOf(decodeDocument(bytes))

    expect(checkCurrentSchema(writtenDocument(house()), 'strict')).toEqual([])
    expect(decoded.savedByNewerBuild).toBe(false)
    expect(decoded.project).toMatchObject({ ...house(), meta: {} })
    expect(encodeDocument(decoded.project, bytes).bytes).toEqual(bytes)
  })

  it('is read by the validators of the revision that has the finishes alone', () => {
    const before = publishedSchema(CURRENT_SCHEMA_VERSION, REVISION_WITH_THE_FINISHES)

    const result = createTolerantValidator(before)(writtenDocument(house()))

    expect(result).toMatchObject({ valid: true, errors: [] })
  })

  it('still opens when the build before the porch fields saved it with the finishes', () => {
    const project = { ...house(), floors: [houseFloor()] }
    const document = writtenDocument(project)
    metaOf(document).schemaRevision = REVISION_WITH_THE_FINISHES

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    expect(decoded.migratedFrom).toBeUndefined()
    expect(decoded.savedByNewerBuild).toBe(false)
    expect(decoded.project).toMatchObject({ ...project, meta: {} })
  })
})

describe('commands on the finishes, the porches, and the bays of one project', () => {
  it('undo one by one, back to the project before them, and redo to the project after', () => {
    const project = house()
    const dispatcher = projectDispatcher(project)
    const states = [structuredClone(project)]

    for (const command of [
      setPorchRoofGutters(HOUSE_FLOOR_ID, PORCH.id, { south: null, east: PORCH_GUTTER }),
      clearSurfacePaint({ kind: 'porch-gutter', porchId: PORCH.id }),
      setBay(HOUSE_FLOOR_ID, SKEWED_BOX.bay.id, { endDepth: null }),
      assignSurfaceTreatment(FRONT_OF_THE_BAY, PAINT),
      removePorch(HOUSE_FLOOR_ID, PORCH.id),
      removeFloor(UPPER_FLOOR_ID),
    ]) {
      dispatcher.dispatch(command)
      states.push(structuredClone(project))
    }

    for (const state of states.slice(0, -1).reverse()) {
      dispatcher.undo()
      expect(project).toStrictEqual(state)
    }
    states.slice(1).forEach(() => dispatcher.redo())
    expect(project).toStrictEqual(states.at(-1))
    expect(savedAndRead(project)).toMatchObject({ ...project, meta: {} })
  })

  it('take only the paint of a removed porch, and leave that of the bay, the walls, and the stack', () => {
    const project = house()

    projectDispatcher(project).dispatch(removePorch(HOUSE_FLOOR_ID, PORCH.id))

    const removed = Object.keys(paint).filter((key) => !(key in (project.paint ?? {})))
    expect(removed.sort()).toEqual([
      'porch-floor:porch',
      'porch-gutter:porch',
      'porch-part:porch:columns',
      `porch-part:porch:steps:${FLIGHT_ID}`,
      'porch-roof:porch',
    ])
  })

  it('take the cladding and the regions of a removed story, and leave the porch and bay below it', () => {
    const project = house()

    projectDispatcher(project).dispatch(removeFloor(UPPER_FLOOR_ID))

    expect(project.floors).toEqual([GROUND])
    expect(project.finishRegions?.map(({ id }) => id)).toEqual(['dado'])
    const removed = Object.keys(paint).filter((key) => !(key in (project.paint ?? {})))
    expect(removed.sort()).toEqual([regionKey('upper-band'), `story-exterior:${UPPER_FLOOR_ID}`])
    expect(savedAndRead(project)).toMatchObject({ ...project, meta: {} })
  })
})
