import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { finishRegionRef } from '../../model/finish-regions'
import { solidTreatment, surfaceKey, type SurfaceRef } from '../../model/paint'
import type { Project } from '../../model/types'
import { exteriorScope, regionKey, storedRegion } from '../testing/finish-region-fixture'
import { twoRoomProject } from '../testing/room-finish-fixtures'
import { dispatcherFor, GROUND_FLOOR_ID } from '../testing/room-record-fixtures'
import { setSurfaceEntries } from './paint-commands'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')
const CREAM = solidTreatment(colorFromHex('#f3ead3'), 'matte')

const STORY: SurfaceRef = { kind: 'story-exterior', floorId: GROUND_FLOOR_ID }
const BASE = storedRegion('base', exteriorScope(GROUND_FLOOR_ID))
const PRESENT = finishRegionRef(BASE)
const MISSING = finishRegionRef(storedRegion('removed', exteriorScope(GROUND_FLOOR_ID)))

/** A project that holds the region `base` and not the region `removed`. */
function projectWithBase(paint: Project['paint']): Project {
  return { ...twoRoomProject(), finishRegions: [BASE], paint }
}

describe('setSurfaceEntries on a finish region that does not exist', () => {
  it('stores the other entries and not this one, and one undo restores the paint', () => {
    const before = { [surfaceKey(STORY)]: CREAM }
    const project = projectWithBase(before)
    const dispatcher = dispatcherFor(project)
    const changes = [MISSING, STORY, PRESENT].map((surface) => ({ surface, treatment: SAGE }))

    dispatcher.dispatch(setSurfaceEntries(changes, 'Paint surfaces'))

    expect(project.paint).toEqual({ [surfaceKey(STORY)]: SAGE, [regionKey('base')]: SAGE })

    dispatcher.undo()

    expect(project.paint).toEqual(before)
    expect(dispatcher.canUndo()).toBe(false)
  })

  it('is unchanged when no other surface is named', () => {
    const paint = { [surfaceKey(STORY)]: CREAM }
    const project = projectWithBase(paint)
    const dispatcher = dispatcherFor(project)

    const outcome = dispatcher.dispatch(
      setSurfaceEntries([{ surface: MISSING, treatment: SAGE }], 'Paint surfaces'),
    )

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(project.paint).toBe(paint)
    expect(dispatcher.canUndo()).toBe(false)
  })

  it('still removes an entry that an older file holds for it', () => {
    const project = projectWithBase({ [surfaceKey(STORY)]: CREAM, [regionKey('removed')]: SAGE })

    dispatcherFor(project).dispatch(setSurfaceEntries([{ surface: MISSING }], 'Clear surfaces'))

    expect(project.paint).toEqual({ [surfaceKey(STORY)]: CREAM })
  })
})
