// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Json } from '../../../tests/fixtures/projects/versions/fixture-documents'
import {
  failureKindOf,
  valueOf,
  writtenDocument,
} from '../../../tests/format/schema-revision-test-support'
import {
  CURRENT_SCHEMA_REVISION,
  createEmptyProject,
  createFloor,
  createRoof,
  decodeDocument,
  encodeDocument,
} from '../../index'
import type { Project, Roof, RoofGutter } from '../../index'

const REVISION_WITH_THE_GUTTER = 6
const GUTTER_WIDTH_MM = 200
const GUTTER_DEPTH_MM = 125
const ROOF_PITCH = 0.5
const ROOF_OVERHANG_MM = 400
const ROOF_SIDE_MM = 4000

const BOX_GUTTER: RoofGutter = {
  kind: 'box',
  width: GUTTER_WIDTH_MM,
  depth: GUTTER_DEPTH_MM,
  liner: 'terne',
}

const SQUARE_CORNERS = [
  { id: 'a', start: { x: 0, y: 0 } },
  { id: 'b', start: { x: ROOF_SIDE_MM, y: 0 } },
  { id: 'c', start: { x: ROOF_SIDE_MM, y: ROOF_SIDE_MM } },
  { id: 'd', start: { x: 0, y: ROOF_SIDE_MM } },
]

/** A square hip roof whose first eave holds the gutter, when one is given. */
function squareRoof(id: string, gutter?: RoofGutter): Roof {
  const [first, ...others] = SQUARE_CORNERS
  return createRoof({
    id,
    edges: [{ ...first!, ...(gutter ? { gutter } : {}) }, ...others],
    pitch: ROOF_PITCH,
    overhang: ROOF_OVERHANG_MM,
  })
}

const GUTTERED_ROOF = squareRoof('roof-guttered', BOX_GUTTER)

const PLAIN_ROOF = squareRoof('roof-plain')

function projectWith(...roofs: Roof[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const floor = createFloor('Ground', { id: 'floor-1' })
  floor.roofs = roofs
  project.floors = [floor]
  return project
}

function roofsOf(document: Json): Json[] {
  return (document.floors as { roofs?: Json[] }[])[0]?.roofs ?? []
}

function edgesOf(roof: Json | undefined): Json[] {
  return (roof?.outline ?? []) as Json[]
}

function gutteredRoofOf(document: Json): Json {
  const roof = roofsOf(document)[0]
  if (roof === undefined) throw new Error('The document has no roof')
  return roof
}

function gutterOf(document: Json): Json {
  const gutter = edgesOf(gutteredRoofOf(document))[0]?.gutter
  if (gutter === undefined) throw new Error('The edge has no gutter')
  return gutter as Json
}

describe('a box gutter in a document', () => {
  it('is kept on its eave edge when the roof is created with it', () => {
    const [guttered, ...others] = squareRoof('roof-created', BOX_GUTTER).outline

    expect(guttered?.gutter).toEqual(BOX_GUTTER)
    expect(others.map((edge) => 'gutter' in edge)).toEqual([false, false, false])
  })

  it('survives an encode and a decode, and adds no gutter key to an edge without one', () => {
    const project = projectWith(GUTTERED_ROOF, PLAIN_ROOF)

    const decoded = valueOf(decodeDocument(encodeDocument(project, undefined).bytes))
    const written = writtenDocument(project)
    const [guttered, plain] = roofsOf(written)
    const bareEdges = [...edgesOf(guttered).slice(1), ...edgesOf(plain)]

    expect(decoded.project.floors[0]?.roofs).toEqual([GUTTERED_ROOF, PLAIN_ROOF])
    expect(decoded.project.floors[0]?.roofs?.[0]?.outline[0]?.gutter).toEqual(BOX_GUTTER)
    expect(edgesOf(guttered)[0]?.gutter).toEqual(BOX_GUTTER)
    expect(bareEdges.filter((edge) => 'gutter' in edge)).toEqual([])
    expect('gutter' in guttered!).toBe(false)
    expect(CURRENT_SCHEMA_REVISION).toBeGreaterThanOrEqual(REVISION_WITH_THE_GUTTER)
    expect((written.meta as Json).schemaRevision).toBe(CURRENT_SCHEMA_REVISION)
  })

  it.each([
    { name: 'an unknown key in the gutter', damage: (gutter: Json) => (gutter.stray = 1) },
    { name: 'a kind other than box', damage: (gutter: Json) => (gutter.kind = 'hung') },
    { name: 'a gutter with no kind', damage: (gutter: Json) => delete gutter.kind },
    { name: 'a gutter with no width', damage: (gutter: Json) => delete gutter.width },
    { name: 'a gutter with no depth', damage: (gutter: Json) => delete gutter.depth },
    { name: 'a gutter with no liner', damage: (gutter: Json) => delete gutter.liner },
    { name: 'a liner that is not in the list', damage: (gutter: Json) => (gutter.liner = 'zinc') },
    { name: 'a width of 0', damage: (gutter: Json) => (gutter.width = 0) },
    { name: 'a depth of 0', damage: (gutter: Json) => (gutter.depth = 0) },
    { name: 'a negative width', damage: (gutter: Json) => (gutter.width = -1) },
  ])('loads as written and is refused with $name', ({ damage }) => {
    const document = writtenDocument(projectWith(GUTTERED_ROOF))

    expect(failureKindOf(document)).toBeUndefined()
    damage(gutterOf(document))
    expect(failureKindOf(document)).toBe('format-rules')
  })

  it('loads as written and is refused with a gutter key on the roof itself', () => {
    const document = writtenDocument(projectWith(GUTTERED_ROOF))
    const gutter = gutterOf(document)

    expect(failureKindOf(document)).toBeUndefined()
    gutteredRoofOf(document).gutter = structuredClone(gutter)
    expect(failureKindOf(document)).toBe('format-rules')
  })
})
