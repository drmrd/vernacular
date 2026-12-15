// core/architecture-era/resolve-period.test.ts
import { describe, expect, it } from 'vitest'
import { resolvePeriod } from './resolve-period'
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

describe('resolvePeriod', () => {
  it('falls back to the project period when nothing is overridden', () => {
    expect(resolvePeriod(project(), 'floor-1')).toBe('victorian')
  })

  it('prefers a floor override over the project period', () => {
    const subject = project()
    subject.floors[0]!.periodOverride = 'edwardian'
    expect(resolvePeriod(subject, 'floor-1')).toBe('edwardian')
  })

  it('prefers a room override over the floor and project period', () => {
    const subject = project()
    subject.floors[0]!.periodOverride = 'edwardian'
    subject.roomOverrides = { [ROOM_KEY]: { periodOverride: 'interwar' } }
    expect(resolvePeriod(subject, 'floor-1', ROOM_KEY)).toBe('interwar')
  })

  it('prefers the period of the room record named by the room id over the floor period', () => {
    const subject = project()
    subject.floors[0]!.periodOverride = 'edwardian'
    subject.roomRecords = [{ id: RECORD_ID, boundary: [], periodOverride: 'interwar' }]
    expect(resolvePeriod(subject, 'floor-1', RECORD_ROOM_ID)).toBe('interwar')
  })

  it('falls back to the floor period when the room record sets no period', () => {
    const subject = project()
    subject.floors[0]!.periodOverride = 'edwardian'
    subject.roomRecords = [{ id: RECORD_ID, boundary: [], name: 'Parlor' }]
    expect(resolvePeriod(subject, 'floor-1', RECORD_ROOM_ID)).toBe('edwardian')
  })

  it('falls back to the project period for an unknown floor', () => {
    expect(resolvePeriod(project(), 'no-such-floor')).toBe('victorian')
  })

  it('falls back to the floor period when no room record has the room id', () => {
    const subject = project()
    subject.floors[0]!.periodOverride = 'edwardian'
    expect(resolvePeriod(subject, 'floor-1', RECORD_ROOM_ID)).toBe('edwardian')
  })

  it('resolves the period of the targeted record when another record sets a different one', () => {
    const subject = project()
    subject.roomRecords = [
      { id: 'kitchen', boundary: [], periodOverride: 'edwardian' },
      { id: RECORD_ID, boundary: [], periodOverride: 'interwar' },
    ]
    expect(resolvePeriod(subject, 'floor-1', RECORD_ROOM_ID)).toBe('interwar')
  })
})
