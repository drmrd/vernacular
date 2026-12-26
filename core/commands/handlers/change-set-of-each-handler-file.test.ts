import { describe, expect, it } from 'vitest'
import type { ProjectCommandType } from '../project-command-map'
import { listed, listing, type ListedChanges } from '../testing/listed-changes'
import { projectDispatcher, sampleOf } from '../testing/sample-results'
import { schemaFixture } from '../testing/schema-fixture'

/**
 * A command about an element lists the element, and says nothing certain about `parts`: a wall that
 * moves may also move the room records that are anchored to it. A command about a part of the
 * project lists that part and nothing else.
 */
interface Row {
  readonly file: string
  readonly type: ProjectCommandType
  readonly expected: Partial<ListedChanges>
}

const ELEMENT_ROWS: readonly Row[] = [
  { file: 'chimney', type: 'project/set-chimney', expected: { changed: ['chimney:chimney-main'] } },
  {
    file: 'dimension',
    type: 'floor/remove-dimension',
    expected: { removed: ['dimension:dimension-spare'] },
  },
  {
    file: 'element',
    type: 'elements/translate',
    expected: {
      changed: [
        'wall:wall-main',
        'furniture:furniture-main',
        'chimney:chimney-main',
        'roof:roof-main',
      ],
    },
  },
  {
    file: 'entrance',
    type: 'project/mark-main-entrance',
    expected: { changed: ['opening:opening-main', 'opening:opening-side'] },
  },
  {
    file: 'furniture',
    type: 'floor/move-furniture',
    expected: { changed: ['furniture:furniture-main'] },
  },
  {
    file: 'furniture elevation and fit',
    type: 'floor/set-furniture-fit',
    expected: { changed: ['furniture:furniture-main'] },
  },
  { file: 'opening', type: 'floor/move-opening', expected: { changed: ['opening:opening-main'] } },
  {
    file: 'porch',
    type: 'floor/set-porch-parameters',
    expected: { changed: ['porch:porch-main'] },
  },
  { file: 'roof', type: 'floor/remove-roof', expected: { removed: ['roof:roof-spare'] } },
  { file: 'stair', type: 'project/move-stair', expected: { changed: ['stair:stair-main'] } },
  {
    file: 'transform',
    type: 'floor/rotate-entities',
    expected: { changed: ['wall:wall-main', 'dimension:dimension-main'] },
  },
  {
    file: 'underlay',
    type: 'floor/calibrate-underlay',
    expected: { changed: ['underlay:underlay-main'] },
  },
  { file: 'wall', type: 'floor/set-wall-thickness', expected: { changed: ['wall:wall-main'] } },
]

const PART_ROWS: readonly Row[] = [
  {
    file: 'environment scene',
    type: 'environment-scene/add',
    expected: { parts: ['environmentScenes'] },
  },
  {
    file: 'opening light',
    type: 'opening-light/set',
    expected: { parts: ['openingLight'] },
  },
  {
    file: 'finish region',
    type: 'finish-region/update',
    expected: { parts: ['finishRegions'] },
  },
  {
    file: 'finish region add',
    type: 'finish-region/add',
    expected: { parts: ['finishRegions', 'paint'] },
  },
  {
    file: 'finish region removal',
    type: 'finish-region/remove',
    expected: { parts: ['finishRegions'] },
  },
  {
    file: 'finish region order',
    type: 'finish-region/reorder',
    expected: { parts: ['finishRegions'] },
  },
  { file: 'paint', type: 'paint/clear', expected: { parts: ['paint'] } },
  { file: 'palette', type: 'palette/remove', expected: { parts: ['palettes'] } },
  { file: 'room', type: 'room/set-name', expected: { parts: ['roomRecords'] } },
  { file: 'site', type: 'site/set-north-bearing', expected: { parts: ['site'] } },
  { file: 'project', type: 'project/rename', expected: { parts: ['meta'] } },
]

const FLOOR_ROWS: readonly Row[] = [
  {
    file: 'floor order',
    type: 'project/reorder-floor',
    expected: { floorsChanged: ['floor-ground', 'floor-upper'] },
  },
  {
    file: 'floor name',
    type: 'project/rename-floor',
    expected: { floorsChanged: ['floor-ground'] },
  },
  {
    file: 'floor removal',
    type: 'project/remove-floor',
    expected: { floorsRemoved: ['floor-upper'], parts: ['finishRegions'] },
  },
]

function changesOfSample(type: ProjectCommandType): ListedChanges {
  const project = schemaFixture()
  const outcome = projectDispatcher(project).dispatch(sampleOf(type, project))
  if (outcome.status !== 'applied') throw new Error(`The sample of ${type} changes the document`)
  return listed(outcome.changes)
}

describe('the change set of a command of each handler file', () => {
  it.each(ELEMENT_ROWS)('lists the elements that the $file commands change', (row) => {
    expect({ ...changesOfSample(row.type), parts: [] }).toEqual(listing(row.expected))
  })

  it.each([...PART_ROWS, ...FLOOR_ROWS])(
    'lists only what the $file commands change, and nothing else',
    (row) => {
      expect(changesOfSample(row.type)).toEqual(listing(row.expected))
    },
  )
})
