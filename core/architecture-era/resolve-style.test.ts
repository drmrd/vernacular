// core/architecture-era/resolve-style.test.ts
import { describe, expect, it } from 'vitest'
import { resolveStyle } from './resolve-style'
import { createEmptyProject, createFloor } from '../model/factories'
import type { Project } from '../model/types'
import { roomIdFromRecord } from '../topology/room-ids'

const ROOM_KEY = 'wall-a|wall-b'
const RECORD_ID = 'parlor'
const RECORD_ROOM_ID = roomIdFromRecord(RECORD_ID)

function project(): Project {
  const base = createEmptyProject({
    name: 'House',
    units: 'imperial',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  base.floors = [createFloor('Ground', { id: 'floor-1' })]
  return base
}

describe('resolveStyle', () => {
  it('returns undefined when no level carries a style', () => {
    expect(resolveStyle(project(), 'floor-1')).toBeUndefined()
  })

  it('prefers a floor style over the absent project style', () => {
    const subject = project()
    subject.floors[0]!.styleOverride = { styleId: 'queen-anne' }
    expect(resolveStyle(subject, 'floor-1')).toEqual({ styleId: 'queen-anne' })
  })

  it('prefers a room style over the floor style', () => {
    const subject = project()
    subject.floors[0]!.styleOverride = { styleId: 'queen-anne' }
    subject.roomOverrides = {
      [ROOM_KEY]: { styleOverride: { styleId: 'gothic-revival', vernacular: true } },
    }
    expect(resolveStyle(subject, 'floor-1', ROOM_KEY)).toEqual({
      styleId: 'gothic-revival',
      vernacular: true,
    })
  })

  it('prefers the style of the room record named by the room id over the floor style', () => {
    const subject = project()
    subject.floors[0]!.styleOverride = { styleId: 'queen-anne' }
    subject.roomRecords = [
      {
        id: RECORD_ID,
        boundary: [],
        styleOverride: { styleId: 'gothic-revival', vernacular: true },
      },
    ]
    expect(resolveStyle(subject, 'floor-1', RECORD_ROOM_ID)).toEqual({
      styleId: 'gothic-revival',
      vernacular: true,
    })
  })

  it('falls back to the floor style when the room record sets no style', () => {
    const subject = project()
    subject.floors[0]!.styleOverride = { styleId: 'queen-anne' }
    subject.roomRecords = [{ id: RECORD_ID, boundary: [], name: 'Parlor' }]
    expect(resolveStyle(subject, 'floor-1', RECORD_ROOM_ID)).toEqual({ styleId: 'queen-anne' })
  })

  it('falls back to the floor style when no room record has the room id', () => {
    const subject = project()
    subject.floors[0]!.styleOverride = { styleId: 'queen-anne' }
    expect(resolveStyle(subject, 'floor-1', RECORD_ROOM_ID)).toEqual({ styleId: 'queen-anne' })
  })

  it('resolves the style of the targeted record when another record sets a different one', () => {
    const subject = project()
    subject.roomRecords = [
      { id: 'kitchen', boundary: [], styleOverride: { styleId: 'queen-anne' } },
      { id: RECORD_ID, boundary: [], styleOverride: { styleId: 'gothic-revival' } },
    ]
    expect(resolveStyle(subject, 'floor-1', RECORD_ROOM_ID)).toEqual({ styleId: 'gothic-revival' })
  })
})
