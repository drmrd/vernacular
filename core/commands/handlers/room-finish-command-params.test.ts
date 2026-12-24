import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import {
  roomSurfaceKey,
  roomSurfaceRef,
  solidTreatment,
  surfaceKey,
  type SurfaceRef,
} from '../../model/paint'
import { assignSurfacePaint, assignSurfaceTreatment, clearSurfacePaint } from './paint-commands'

const SAGE = colorFromHex('#9aa583')
const SATIN_SAGE = solidTreatment(SAGE, 'satin')

const recordedFloor = roomSurfaceRef('room-floor', {
  id: 'room:record:r1',
  floorId: 'f1',
  recordId: 'r1',
})
const unrecordedFloor = roomSurfaceRef('room-floor', { id: 'room:faces:x', floorId: 'f1' })
const RECORDED_ROOM = { roomId: 'room:record:r1', recordId: 'r1' }
const plainSurfaces: SurfaceRef[] = [
  { kind: 'wall-face', wallId: 'w1', side: 'left' },
  { kind: 'floor', floorId: 'f1' },
  { kind: 'ceiling', floorId: 'f1' },
]

describe('the command that gives a recorded room its own finish', () => {
  it('names the room and its record beside the key of the room', () => {
    const command = assignSurfaceTreatment(recordedFloor, SATIN_SAGE)

    expect(command.type).toBe('paint/assign')
    expect(command.params).toEqual({
      key: 'room-floor:r1',
      treatment: SATIN_SAGE,
      room: RECORDED_ROOM,
    })
  })

  it('names them for a plain color too, in a matte finish', () => {
    expect(assignSurfacePaint(recordedFloor, SAGE).params).toEqual({
      key: 'room-floor:r1',
      treatment: solidTreatment(SAGE, 'matte'),
      room: RECORDED_ROOM,
    })
  })
})

describe('the command that gives a room without a record its own finish', () => {
  it('carries a new record id and keys the finish by it', () => {
    const { params } = assignSurfaceTreatment(unrecordedFloor, SATIN_SAGE)

    expect(params.room).toEqual({
      roomId: 'room:faces:x',
      recordId: expect.stringMatching(/.+/),
    })
    expect(params.key).toBe(roomSurfaceKey('room-floor', params.room?.recordId ?? ''))
  })

  it('gets another record id each time it is created', () => {
    const first = assignSurfaceTreatment(unrecordedFloor, SATIN_SAGE)
    const second = assignSurfaceTreatment(unrecordedFloor, SATIN_SAGE)

    expect(second.params.room?.recordId).not.toBe(first.params.room?.recordId)
  })
})

describe('the command that paints any other surface', () => {
  it.each(plainSurfaces)('names no room for a $kind', (ref) => {
    expect(assignSurfaceTreatment(ref, SATIN_SAGE).params).not.toHaveProperty('room')
  })
})

describe('the command that removes a finish', () => {
  it('names the record of a room beside the key of the room', () => {
    expect(clearSurfacePaint(recordedFloor).params).toEqual({
      key: 'room-floor:r1',
      roomRecordId: 'r1',
    })
  })

  it('names no record for a room that has none', () => {
    expect(clearSurfacePaint(unrecordedFloor).params).not.toHaveProperty('roomRecordId')
  })

  it.each(plainSurfaces)('names no record for a $kind', (ref) => {
    expect(clearSurfacePaint(ref).params).toEqual({ key: surfaceKey(ref) })
  })
})
