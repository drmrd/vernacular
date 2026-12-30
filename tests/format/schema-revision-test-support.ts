// Helpers shared by the tests that pin one revision of the published document schema.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { bytesOf } from '../fixtures/projects/versions/fixture-documents'
import type { Json } from '../fixtures/projects/versions/fixture-documents'
import { decodeDocument, encodeDocument } from '../../core'
import type { DecodedDocument, DecodeResult, Project } from '../../core'
import { schemaPath } from '../../scripts/schema/build-schema.mjs'

export function valueOf(result: DecodeResult): DecodedDocument {
  if (!result.ok) {
    throw new Error(`Expected the decode to succeed: ${JSON.stringify(result.failure)}`)
  }
  return result.value
}

export function writtenDocument(project: Project): Json {
  const { bytes } = encodeDocument(project, undefined)
  return JSON.parse(new TextDecoder().decode(bytes))
}

/** The version whose published revisions the revision tests pin; a later version starts again at 0. */
const VERSION_OF_THE_PINNED_REVISIONS = 17

export function schemaAt(revision: number): Json {
  return publishedSchema(VERSION_OF_THE_PINNED_REVISIONS, revision)
}

/** The published schema of any version and revision. */
export function publishedSchema(version: number, revision: number): Json {
  const text = readFileSync(resolve(schemaPath(version, revision)), 'utf8')
  return JSON.parse(text)
}

export function definitionsOf(schema: Json): Record<string, Json> {
  return schema.definitions as Record<string, Json>
}

export function withSortedRequired(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withSortedRequired)
  if (typeof value !== 'object' || value === null) return value
  const entries = Object.entries(value).map(([key, entry]) => {
    const sorted = key === 'required' && Array.isArray(entry) ? [...entry].sort() : entry
    return [key, withSortedRequired(sorted)]
  })
  return Object.fromEntries(entries)
}

/** The schema without its `$id`, so two revisions compare by content alone. */
export function withoutTheAddress(schema: Json): Json {
  const copy = structuredClone(schema)
  delete copy.$id
  return withSortedRequired(copy) as Json
}

/** The definitions that revision 5 of version 19 adds for the bays of a floor. */
export const BAY_DEFINITIONS = ['Bay', 'BayFacet', 'BayFacetWindow', 'BayGlazing']

/**
 * A schema of version 19 without its address and without the two fields that revision 5 adds: the
 * optional bays of a floor, with their definitions, and the optional projection of an opening.
 */
export function withoutTheFieldsOfRevision5(schema: Json): Json {
  const copy = structuredClone(schema)
  const definitions = definitionsOf(copy)
  for (const name of BAY_DEFINITIONS) delete definitions[name]
  delete (definitions.Floor!.properties as Json).bays
  delete (definitions.Opening!.properties as Json).projection
  return withoutTheAddress(copy)
}

const DEFINITION_REFERENCE = /"#\/definitions\/([^"]+)"/g

function definitionsReachedFrom(
  node: unknown,
  definitions: Record<string, Json>,
  reached = new Set<string>(),
): Set<string> {
  for (const match of JSON.stringify(node ?? {}).matchAll(DEFINITION_REFERENCE)) {
    const name = decodeURIComponent(match[1]!)
    if (reached.has(name)) continue
    reached.add(name)
    definitionsReachedFrom(definitions[name], definitions, reached)
  }
  return reached
}

/**
 * A schema of version 19 without its address, its description of paint, and its finish regions with
 * the definitions that they reach and `before` lacks.
 */
export function withoutTheFinishRegions(schema: Json, before: Json): Json {
  const copy = structuredClone(schema)
  const properties = copy.properties as Record<string, Json>
  const definitions = definitionsOf(copy)
  for (const name of definitionsReachedFrom(properties.finishRegions, definitions)) {
    if (!(name in definitionsOf(before))) delete definitions[name]
  }
  delete properties.finishRegions
  return withoutThePaintDescription(copy)
}

/** The kind of failure the decoder reports for a document, or undefined when it loads. */
export function failureKindOf(document: Json): string | undefined {
  const result = decodeDocument(bytesOf(document))
  return result.ok ? undefined : result.failure.kind
}

export function decodedProjectOf(document: Json): Project {
  return valueOf(decodeDocument(bytesOf(document))).project
}

export function paintOf(document: Json): Json {
  return document.paint as Json
}

export function paintDescriptionOf(schema: Json): unknown {
  return (schema.properties as Record<string, Json>).paint?.description
}

export function withoutThePaintDescription(schema: Json): Json {
  const copy = withoutTheAddress(schema)
  delete (copy.properties as Record<string, Json>).paint?.description
  return copy
}
