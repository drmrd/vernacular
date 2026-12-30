// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { metaOf } from '../../../tests/fixtures/projects/versions/fixture-documents'
import type { Json } from '../../../tests/fixtures/projects/versions/fixture-documents'
import {
  decodedProjectOf,
  definitionsOf,
  failureKindOf,
  paintOf,
  publishedSchema,
  valueOf,
  withoutTheAddress,
  writtenDocument,
} from '../../../tests/format/schema-revision-test-support'
import { colorFromHex } from '../../color/color'
import {
  GROUND_FLOOR_ID,
  twoLoopsWithoutRecords,
} from '../../commands/testing/room-record-fixtures'
import {
  createChimney,
  CURRENT_SCHEMA_REVISION,
  decodeDocument,
  encodeDocument,
  exteriorRegionRef,
  patternTreatment,
  surfaceKey,
} from '../../index'
import type { Project, SurfaceTreatment } from '../../index'

const VERSION_WITH_BRICK = 19
const REVISION_WITH_BRICK = 11
const REVISION_BEFORE_BRICK = REVISION_WITH_BRICK - 1
const BRICK_SIDES = ['joint', 'length', 'width']
const MODULAR_COURSE_MM = 67.7
const NORMAN_COURSE_MM = 67.7
const METRIC_COURSE_MM = 75
const SLATE_EXPOSURE_MM = 200

const CHIMNEY_ID = 'chimney-1'
const STORY_KEY = surfaceKey({ kind: 'story-exterior', floorId: GROUND_FLOOR_ID })
const WALL_KEY = surfaceKey(exteriorRegionRef(`${GROUND_FLOOR_ID}-south`, 'right'))
const CHIMNEY_KEY = surfaceKey({ kind: 'chimney', chimneyId: CHIMNEY_ID })

const BRICK_RED = colorFromHex('#9c4a35')
const LIME_MORTAR = colorFromHex('#d8d2c4')

const STORY_BOND: SurfaceTreatment = {
  kind: 'pattern',
  patternId: 'brick-common-bond',
  scale: MODULAR_COURSE_MM,
  colors: [BRICK_RED, LIME_MORTAR],
  brick: { length: 193.7, width: 92.1, joint: 9.5 },
}
const WALL_BOND: SurfaceTreatment = {
  kind: 'pattern',
  patternId: 'brick-flemish-bond',
  scale: NORMAN_COURSE_MM,
  colors: [BRICK_RED, LIME_MORTAR],
  brick: { length: 295.3, width: 92.1, joint: 9.5 },
}
const CHIMNEY_BOND: SurfaceTreatment = {
  kind: 'pattern',
  patternId: 'brick-english-bond',
  scale: METRIC_COURSE_MM,
  colors: [BRICK_RED, LIME_MORTAR],
  brick: { length: 215, width: 102.5, joint: 10 },
}

/** A project with a chimney stack and the given paint on its story, a wall, and the stack. */
function paintedProject(paint: Record<string, SurfaceTreatment>): Project {
  const chimney = createChimney({
    id: CHIMNEY_ID,
    baseFloorId: GROUND_FLOOR_ID,
    position: { x: 0, y: 0 },
  })
  return { ...twoLoopsWithoutRecords(), chimneys: [chimney], paint }
}

function brickProject(): Project {
  return paintedProject({
    [STORY_KEY]: STORY_BOND,
    [WALL_KEY]: WALL_BOND,
    [CHIMNEY_KEY]: CHIMNEY_BOND,
  })
}

/** The variant of a surface treatment that names a pattern, as a published schema states it. */
function patternVariantOf(schema: Json) {
  const variants = definitionsOf(schema).SurfaceTreatment!.anyOf as Json[]
  return variants.find(
    (variant) => (variant.properties as Record<string, Json>).kind!.const === 'pattern',
  ) as { properties: Record<string, Json>; required: string[] }
}

/** The brick of the pattern variant, followed to its definition when it is a reference. */
function brickSchemaOf(schema: Json) {
  const brick = patternVariantOf(schema).properties.brick!
  const name = (brick.$ref as string | undefined)?.replace('#/definitions/', '')
  return (name === undefined ? brick : definitionsOf(schema)[name]!) as {
    properties: Record<string, Json>
    required: string[]
  }
}

/** The schema without the brick and without the description that its revision rewrites. */
function withoutTheBrick(schema: Json): Json {
  const copy = withoutTheAddress(schema)
  delete definitionsOf(copy).BrickSize
  delete definitionsOf(copy).SurfaceTreatment!.description
  delete patternVariantOf(copy).properties.brick
  return copy
}

describe('the schema revision with the size of a brick', () => {
  it('is one that this build writes or has passed', () => {
    expect(CURRENT_SCHEMA_REVISION).toBeGreaterThanOrEqual(REVISION_WITH_BRICK)
  })

  it('gives a pattern an optional brick of three lengths above 0 and no other key', () => {
    const schema = publishedSchema(VERSION_WITH_BRICK, REVISION_WITH_BRICK)
    const brick = brickSchemaOf(schema)

    expect(patternVariantOf(schema).required).not.toContain('brick')
    expect(brick).toMatchObject({ type: 'object', additionalProperties: false })
    expect([...brick.required].sort()).toEqual(BRICK_SIDES)
    expect(Object.keys(brick.properties).sort()).toEqual(BRICK_SIDES)
    for (const side of BRICK_SIDES) {
      expect(brick.properties[side]).toMatchObject({ type: 'number', exclusiveMinimum: 0 })
    }
  })

  it('says what a brick means and what the scale of a bond measures', () => {
    const schema = publishedSchema(VERSION_WITH_BRICK, REVISION_WITH_BRICK)
    const published = definitionsOf(schema).SurfaceTreatment?.description as string | undefined
    const description = published?.replace(/\s+/g, ' ')

    expect(description).toContain('stone or brick course height')
    expect(description).toContain('`brick` belongs to a brick bond')
    expect(description).toContain('does not scale the lengths of `brick`')
  })

  it('changes nothing but the brick and the description of a surface treatment', () => {
    const before = publishedSchema(VERSION_WITH_BRICK, REVISION_BEFORE_BRICK)
    const after = publishedSchema(VERSION_WITH_BRICK, REVISION_WITH_BRICK)

    expect(withoutTheBrick(after)).toEqual(withoutTheBrick(before))
  })
})

describe('the size of a brick in a document', () => {
  it('comes back from an encode and a decode on a story, a wall, and a chimney', () => {
    const project = brickProject()

    const decoded = valueOf(decodeDocument(encodeDocument(project, undefined).bytes)).project

    expect(decoded.paint).toEqual({
      [STORY_KEY]: STORY_BOND,
      [WALL_KEY]: WALL_BOND,
      [CHIMNEY_KEY]: CHIMNEY_BOND,
    })
  })

  it('is not made up for a document of the revision before with a bond', () => {
    const bare = patternTreatment('brick-flemish-bond', NORMAN_COURSE_MM, [BRICK_RED, LIME_MORTAR])
    const document = writtenDocument(paintedProject({ [WALL_KEY]: bare }))
    metaOf(document).schemaRevision = REVISION_BEFORE_BRICK

    const rewritten = writtenDocument(decodedProjectOf(document))

    expect(paintOf(rewritten)[WALL_KEY]).toEqual(bare)
    expect(paintOf(rewritten)[WALL_KEY]).not.toHaveProperty('brick')
  })

  it('leaves the file of a surface that changes from a bond to slate', () => {
    const slate = patternTreatment('slate', SLATE_EXPOSURE_MM, [colorFromHex('#4a5058')])
    const project = brickProject()
    const previous = encodeDocument(project, undefined).bytes

    const repainted = { ...project, paint: { ...project.paint, [WALL_KEY]: slate } }
    const saved = encodeDocument(repainted, previous).bytes
    const paint = paintOf(JSON.parse(new TextDecoder().decode(saved)) as Json)

    expect(paint[WALL_KEY]).toEqual(slate)
    expect(paint[STORY_KEY]).toEqual(STORY_BOND)
  })

  it.each([
    { name: 'a brick with no joint', damage: (brick: Json) => delete brick.joint },
    { name: 'a length of 0', damage: (brick: Json) => (brick.length = 0) },
    { name: 'a key of its own invention', damage: (brick: Json) => (brick.frog = 1) },
  ])('loads as written and is refused with $name', ({ damage }) => {
    const document = writtenDocument(brickProject())

    expect(failureKindOf(document)).toBeUndefined()
    damage((paintOf(document)[WALL_KEY] as Json).brick as Json)
    expect(failureKindOf(document)).toBe('format-rules')
  })
})
