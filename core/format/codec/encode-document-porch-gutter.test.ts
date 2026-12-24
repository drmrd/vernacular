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
  createPorch,
  decodeDocument,
  encodeDocument,
} from '../../index'
import type { Porch, Project } from '../../index'
import { PORCH_GUTTER, withPorchGutters } from '../../porch/porch-gutter-samples-test-support'
import { samplePorch } from '../../porch/porch-samples-test-support'

const REVISION_WITH_THE_PORCH_GUTTER = 13
const DECK_DROP_MM = 450
const PORCH_SIDE_MM = 2400

const GUTTERED_PORCH = withPorchGutters(samplePorch(), { south: PORCH_GUTTER })

function projectWith(porch: Porch): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const floor = createFloor('Ground', { id: 'floor-1' })
  floor.porches = [porch]
  project.floors = [floor]
  return project
}

function porchOf(document: Json): Json {
  const porch = (document.floors as { porches?: Json[] }[])[0]?.porches?.[0]
  if (porch === undefined) throw new Error('The document has no porch')
  return porch
}

function edgesOf(porch: Json): Json[] {
  return porch.outline as Json[]
}

function gutterOf(porch: Json): Json {
  const gutter = edgesOf(porch)[0]?.gutter
  if (gutter === undefined) throw new Error('The edge has no gutter')
  return gutter as Json
}

function idsOfEdgesWithAGutterKey(porch: Porch): unknown[] {
  return edgesOf(porchOf(writtenDocument(projectWith(porch))))
    .filter((edge) => 'gutter' in edge)
    .map((edge) => edge.id)
}

describe('a porch box gutter in a document', () => {
  it('survives an encode and a decode, written at the revision that adds it', () => {
    const project = projectWith(GUTTERED_PORCH)

    const decoded = valueOf(decodeDocument(encodeDocument(project, undefined).bytes))

    expect(decoded.project.floors[0]?.porches?.[0]?.outline).toStrictEqual(GUTTERED_PORCH.outline)
    expect(CURRENT_SCHEMA_REVISION).toBeGreaterThanOrEqual(REVISION_WITH_THE_PORCH_GUTTER)
    expect((writtenDocument(project).meta as Json).schemaRevision).toBe(CURRENT_SCHEMA_REVISION)
  })

  it('writes a gutter key on the edge that has one, and none for a porch without a gutter', () => {
    expect(idsOfEdgesWithAGutterKey(GUTTERED_PORCH)).toEqual(['south'])
    expect(idsOfEdgesWithAGutterKey(samplePorch())).toEqual([])
    expect('gutter' in porchOf(writtenDocument(projectWith(samplePorch())))).toBe(false)
  })

  it('is kept on its edge when the porch is created with it, and no other edge gets a key', () => {
    const porch = createPorch({
      deckDrop: DECK_DROP_MM,
      edges: [
        { id: 'south', start: { x: 0, y: 0 }, gutter: PORCH_GUTTER },
        { id: 'east', start: { x: PORCH_SIDE_MM, y: 0 } },
        { id: 'north', start: { x: PORCH_SIDE_MM, y: PORCH_SIDE_MM }, kind: 'attached' },
        { id: 'west', start: { x: 0, y: PORCH_SIDE_MM } },
      ],
    })
    const [guttered, ...others] = porch.outline

    expect(guttered?.gutter).toEqual(PORCH_GUTTER)
    expect(others.map((edge) => 'gutter' in edge)).toEqual([false, false, false])
  })

  it('is accepted by the strict schema', () => {
    expect(failureKindOf(writtenDocument(projectWith(GUTTERED_PORCH)))).toBeUndefined()
  })

  it.each([
    { name: 'an unknown key in the gutter', damage: (porch: Json) => (gutterOf(porch).stray = 1) },
    { name: 'a gutter with no width', damage: (porch: Json) => delete gutterOf(porch).width },
    { name: 'a gutter with no depth', damage: (porch: Json) => delete gutterOf(porch).depth },
    { name: 'a gutter with no liner', damage: (porch: Json) => delete gutterOf(porch).liner },
    { name: 'a gutter with no kind', damage: (porch: Json) => delete gutterOf(porch).kind },
    { name: 'a kind other than box', damage: (porch: Json) => (gutterOf(porch).kind = 'hung') },
    { name: 'a width of 0', damage: (porch: Json) => (gutterOf(porch).width = 0) },
    { name: 'a negative depth', damage: (porch: Json) => (gutterOf(porch).depth = -1) },
    {
      name: 'a liner that is not in the list',
      damage: (porch: Json) => (gutterOf(porch).liner = 'zinc'),
    },
    {
      name: 'a gutter key on the porch itself',
      damage: (porch: Json) => (porch.gutter = structuredClone(gutterOf(porch))),
    },
    {
      name: 'a gutter key on the porch roof',
      damage: (porch: Json) => ((porch.roof as Json).gutter = structuredClone(gutterOf(porch))),
    },
  ])('loads as written and is refused with $name', ({ damage }) => {
    const document = writtenDocument(projectWith(GUTTERED_PORCH))

    expect(failureKindOf(document)).toBeUndefined()
    damage(porchOf(document))
    expect(failureKindOf(document)).toBe('format-rules')
  })
})
