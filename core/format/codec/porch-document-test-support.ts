import type { Json } from '../../../tests/fixtures/projects/versions/fixture-documents'
import { valueOf } from '../../../tests/format/schema-revision-test-support'
import { createEmptyProject, createFloor, decodeDocument, encodeDocument } from '../../index'
import type { Porch, Project } from '../../index'

/** A new project whose ground floor holds this porch. */
export function projectWithPorch(porch: Porch): Project {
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

export function roundTrippedPorch(porch: Porch): Porch | undefined {
  const { bytes } = encodeDocument(projectWithPorch(porch), undefined)
  return valueOf(decodeDocument(bytes)).project.floors[0]?.porches?.[0]
}

export function porchIn(document: Json): Json {
  const porch = (document.floors as { porches?: Json[] }[])[0]?.porches?.[0]
  if (porch === undefined) throw new Error('The document has no porch')
  return porch
}

export function firstFlightIn(document: Json): Json {
  const flight = (porchIn(document).steps as Json[] | undefined)?.[0]
  if (flight === undefined) throw new Error('The document has no flight of porch steps')
  return flight
}
