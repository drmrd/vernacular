import { describe, expect, it } from 'vitest'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import type { Project } from '../model/types'
import type { ProjectPart } from './change-set'
import { changesBetween } from './changes-between'
import { listed, listing } from './testing/listed-changes'
import { schemaFixture } from './testing/schema-fixture'

function between(before: Partial<Project>, after: Partial<Project>) {
  return listed(changesBetween(before, after, BUILTIN_ELEMENT_KINDS))
}

function required<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('the fixture lacks a part that the test needs')
  return value
}

/** A value for each part that differs from the one of the fixture. */
const CHANGED_VALUES: Record<ProjectPart, (project: Project) => Partial<Project>> = {
  meta: (project) => ({ meta: { ...project.meta, name: 'Renamed house' } }),
  roomRecords: (project) => ({ roomRecords: required(project.roomRecords).slice(1) }),
  finishRegions: () => ({ finishRegions: [] }),
  palettes: (project) => ({ palettes: required(project.palettes).slice(1) }),
  paint: () => ({ paint: {} }),
  site: (project) => ({ site: { ...required(project.site), northBearing: 90 } }),
  environmentScenes: (project) => ({
    environmentScenes: required(project.environmentScenes).slice(1),
  }),
  openingLight: (project) => ({
    openingLight: { ...required(project.openingLight), observedAt: '2026-02-02T10:00' },
  }),
  extensions: () => ({ extensions: { otherProbe: { value: 1 } } }),
}

const PARTS = Object.keys(CHANGED_VALUES) as ProjectPart[]

/** The parts that hold a list of items with an order. */
const REORDERED: Partial<Record<ProjectPart, (project: Project) => Partial<Project>>> = {
  roomRecords: (project) => ({ roomRecords: [...required(project.roomRecords)].reverse() }),
  palettes: (project) => ({ palettes: [...required(project.palettes)].reverse() }),
  environmentScenes: (project) => ({
    environmentScenes: [...required(project.environmentScenes)].reverse(),
  }),
}

/** A part with one nested object replaced by a copy that holds the same values. */
const NESTED_COPIES: Partial<Record<ProjectPart, (project: Project) => Partial<Project>>> = {
  meta: (project) => ({
    meta: { ...project.meta, registryVersions: { ...project.meta.registryVersions } },
  }),
  roomRecords: (project) => ({ roomRecords: required(project.roomRecords).map((r) => ({ ...r })) }),
  finishRegions: (project) => ({
    finishRegions: required(project.finishRegions).map((region) => ({
      ...region,
      parts: region.parts.map((part) => ({ ...part })),
    })),
  }),
  paint: (project) => ({
    paint: Object.fromEntries(
      Object.entries(required(project.paint)).map(([key, value]) => [key, { ...value }]),
    ),
  }),
  site: (project) => {
    const site = required(project.site)
    return { site: { ...site, latLong: { ...required(site.latLong) } } }
  },
}

/** A part with one value inside a nested object changed and the object count and list length kept. */
const NESTED_CHANGES: Partial<Record<ProjectPart, (project: Project) => Partial<Project>>> = {
  meta: (project) => ({
    meta: { ...project.meta, registryVersions: { ...project.meta.registryVersions, walls: 2 } },
  }),
  roomRecords: (project) => ({
    roomRecords: required(project.roomRecords).map((record, index) =>
      index === 0 ? { ...record, name: 'Pantry' } : { ...record },
    ),
  }),
  finishRegions: (project) => ({
    finishRegions: required(project.finishRegions).map((region) => ({
      ...region,
      parts: region.parts.map((part) =>
        part.kind === 'band' ? { ...part, top: { ...part.top, mm: part.top.mm + 100 } } : part,
      ),
    })),
  }),
  paint: (project) => ({
    paint: Object.fromEntries(
      Object.entries(required(project.paint)).map(([key, value]) => [
        key,
        { ...value, finishId: 'another-finish' },
      ]),
    ),
  }),
  site: (project) => {
    const site = required(project.site)
    return { site: { ...site, latLong: { ...required(site.latLong), latitude: 12.5 } } }
  },
}

describe('changesBetween on the parts of a project', () => {
  it.each(PARTS)('lists %s when its value changes', (part) => {
    const project = schemaFixture()

    expect(between(project, { ...project, ...CHANGED_VALUES[part](project) })).toEqual(
      listing({ parts: [part] }),
    )
  })

  it.each(Object.keys(REORDERED))(
    'lists %s when it holds the same items in another order',
    (part) => {
      const project = schemaFixture()
      const reordered = required(REORDERED[part as ProjectPart])

      expect(between(project, { ...project, ...reordered(project) })).toEqual(
        listing({ parts: [part] }),
      )
    },
  )

  it('lists finishRegions when two regions change places, because the later one covers the earlier', () => {
    const project = schemaFixture()
    const first = required(required(project.finishRegions)[0])
    const second = { ...first, id: 'finish-region-second' }
    const before = { ...project, finishRegions: [first, second] }
    const after = { ...project, finishRegions: [second, first] }

    expect(between(before, after)).toEqual(listing({ parts: ['finishRegions'] }))
  })

  it.each(Object.keys(NESTED_COPIES))(
    'lists nothing for %s when one nested object is replaced by an equal copy',
    (part) => {
      const project = schemaFixture()
      const copied = required(NESTED_COPIES[part as ProjectPart])

      expect(between(project, { ...project, ...copied(project) })).toEqual(listing())
    },
  )

  it.each(Object.keys(NESTED_CHANGES))(
    'lists %s when a value inside one nested object changes',
    (part) => {
      const project = schemaFixture()
      const changed = required(NESTED_CHANGES[part as ProjectPart])

      expect(between(project, { ...project, ...changed(project) })).toEqual(
        listing({ parts: [part] }),
      )
    },
  )

  it('lists a part that only the later document has', () => {
    const project = schemaFixture()

    expect(between({}, { site: project.site })).toEqual(listing({ parts: ['site'] }))
    expect(between({}, { roomRecords: [] })).toEqual(listing({ parts: ['roomRecords'] }))
  })

  it('lists nothing for a part with no value in one document that the other does not have', () => {
    const withoutPalettes = { palettes: undefined } as Partial<Project>

    expect(between({}, withoutPalettes)).toEqual(listing())
    expect(between(withoutPalettes, {})).toEqual(listing())
  })

  it('lists a part that only the earlier document has', () => {
    const project = schemaFixture()

    expect(between({ openingLight: required(project.openingLight) }, {})).toEqual(
      listing({ parts: ['openingLight'] }),
    )
    expect(between({ paint: {} }, {})).toEqual(listing({ parts: ['paint'] }))
  })

  it('lists a top-level key that is no part and that no kind names, by its key', () => {
    const withBays = { bays: [1] } as Partial<Project>

    expect(between({}, withBays)).toEqual(listing({ parts: ['bays'] }))
    expect(between(withBays, {})).toEqual(listing({ parts: ['bays'] }))
  })
})
