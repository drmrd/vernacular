import { describe, expect, it } from 'vitest'
import { CURRENT_SCHEMA_REVISION, createEmptyProject, isSavedByNewerBuild } from '../../index'
import type { Project } from '../../index'

/** A project whose `meta.schemaRevision` holds `stored`, or has no such field for `undefined`. */
function projectStoring(stored: unknown): Project {
  const project = createEmptyProject({
    name: 'Invented house',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const meta: Record<string, unknown> = { ...project.meta, schemaRevision: stored }
  if (stored === undefined) delete meta.schemaRevision
  return { ...project, meta: meta as unknown as Project['meta'] }
}

describe('whether a newer build saved a project', () => {
  it.each([
    { name: 'is above that of this build', stored: CURRENT_SCHEMA_REVISION + 1, newer: true },
    { name: 'is that of this build', stored: CURRENT_SCHEMA_REVISION, newer: false },
    { name: 'is below that of this build', stored: CURRENT_SCHEMA_REVISION - 1, newer: false },
    { name: 'is missing', stored: undefined, newer: false },
    { name: 'is a text', stored: String(CURRENT_SCHEMA_REVISION + 1), newer: false },
  ])('answers $newer when the stored revision $name', ({ stored, newer }) => {
    expect(isSavedByNewerBuild(projectStoring(stored))).toBe(newer)
  })
})
