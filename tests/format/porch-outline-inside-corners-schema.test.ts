// @vitest-environment node
// Reads the published schema files; node keeps the file reads and the codec in one realm.
import { describe, expect, it } from 'vitest'
import { definitionsOf, publishedSchema, withoutTheAddress } from './schema-revision-test-support'
import type { Json } from '../fixtures/projects/versions/fixture-documents'

const SCHEMA_VERSION = 19
const REVISION_BEFORE_INSIDE_CORNERS = 2
const REVISION_WITH_INSIDE_CORNERS = 3
const OLD_DESCRIPTION = 'Closed convex loop, counterclockwise.'
const NEW_DESCRIPTION =
  'Closed loop, counterclockwise: convex, or right-angled with inside corners.'

function outlineOf(schema: Json): Json {
  const properties = definitionsOf(schema).Porch?.properties as Record<string, Json> | undefined
  const outline = properties?.outline
  if (outline === undefined) throw new Error('The schema has no porch outline')
  return outline
}

describe('the published schema of a porch outline that may have inside corners', () => {
  it('describes the outline as convex in the revision before and as convex or right-angled after', () => {
    const before = publishedSchema(SCHEMA_VERSION, REVISION_BEFORE_INSIDE_CORNERS)
    const after = publishedSchema(SCHEMA_VERSION, REVISION_WITH_INSIDE_CORNERS)

    expect(outlineOf(before).description).toBe(OLD_DESCRIPTION)
    expect(outlineOf(after).description).toBe(NEW_DESCRIPTION)
  })

  it('differs from the revision before only by the description of the outline', () => {
    const before = withoutTheAddress(
      publishedSchema(SCHEMA_VERSION, REVISION_BEFORE_INSIDE_CORNERS),
    )
    const after = withoutTheAddress(publishedSchema(SCHEMA_VERSION, REVISION_WITH_INSIDE_CORNERS))
    outlineOf(after).description = OLD_DESCRIPTION

    expect(after).toEqual(before)
  })
})
