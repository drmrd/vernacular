import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../../index'
import type { Project, RegistryMigration } from '../../index'
import { encodeDocument } from './encode-document'

const OLDER_BUILD = 'an-older-build'
const RUNNING_BUILD = 'the-running-build'
const STORED_ABOVE_THE_BUILD = 5

/** Two steps, so the current version of the registry `finishes` is 2. */
const FINISHES_STEPS: RegistryMigration[] = [0, 1].map((from) => ({
  registry: 'finishes',
  from,
  migrate: (project) => project,
}))

const WITH_FINISHES_STEPS = { migration: { registryMigrations: FINISHES_STEPS } }

function projectOfAnOlderBuild(registryVersions: Record<string, number> = {}): Project {
  const project = createEmptyProject({
    name: 'Invented Cottage',
    units: 'metric',
    period: 'victorian',
    appVersion: OLDER_BUILD,
  })
  return { ...project, meta: { ...project.meta, registryVersions } }
}

function writtenMeta(bytes: Uint8Array): Project['meta'] {
  return (JSON.parse(new TextDecoder().decode(bytes)) as Project).meta
}

describe('the build that encode names', () => {
  it.each([
    ['with no previous file', undefined],
    ['over a file of the older build', encodeDocument(projectOfAnOlderBuild(), undefined).bytes],
  ])('writes the version it is given, %s, and leaves the project as it was', (_case, previous) => {
    const project = projectOfAnOlderBuild()
    const before = structuredClone(project)

    const { bytes } = encodeDocument(project, previous, { appVersion: RUNNING_BUILD })

    expect(writtenMeta(bytes).appVersion).toBe(RUNNING_BUILD)
    expect(project).toEqual(before)
  })

  it('writes the version of the project when it is given none', () => {
    const { bytes } = encodeDocument(projectOfAnOlderBuild(), undefined)

    expect(writtenMeta(bytes).appVersion).toBe(OLDER_BUILD)
  })
})

describe('the registry versions that encode records', () => {
  it.each([
    ['is not named', {}, { finishes: 2 }],
    ['is behind', { finishes: 1 }, { finishes: 2 }],
    [
      'is stored above the build',
      { finishes: STORED_ABOVE_THE_BUILD },
      { finishes: STORED_ABOVE_THE_BUILD },
    ],
    [
      'is named beside a registry without steps',
      { exampleRegistry: 3 },
      { exampleRegistry: 3, finishes: 2 },
    ],
  ])(
    'writes the higher of the stored version and the current one for a registry that %s',
    (_case, stored, written) => {
      const project = projectOfAnOlderBuild(stored)
      const before = structuredClone(project)

      const { bytes } = encodeDocument(project, undefined, WITH_FINISHES_STEPS)

      expect(writtenMeta(bytes).registryVersions).toEqual(written)
      expect(project).toEqual(before)
    },
  )

  it('writes the map as it was, and adds no registry, when no registry has a step', () => {
    const stored = { exampleRegistry: 3 }

    const { bytes } = encodeDocument(projectOfAnOlderBuild(stored), undefined)

    expect(writtenMeta(bytes).registryVersions).toEqual(stored)
  })
})
