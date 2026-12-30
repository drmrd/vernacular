import { describe, expect, it } from 'vitest'
import { ownSurfacePaint, resolveSurfacePaint } from './resolve-surface-paint'
import {
  roomSurfaceRef,
  solidTreatment,
  surfaceKey,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../model/paint'
import { colorFromHex } from '../color/color'
import { createEmptyProject } from '../model/factories'
import type { Project } from '../model/types'

const REF: SurfaceRef = { kind: 'floor', floorId: 'floor-1' }

function newProject(): Project {
  return createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
}

describe('resolveSurfacePaint', () => {
  it('returns undefined for an unpainted surface', () => {
    expect(resolveSurfacePaint(newProject(), REF)).toBeUndefined()
  })

  it('returns the stored treatment for a painted surface', () => {
    const project = newProject()
    const treatment = solidTreatment(colorFromHex('#9aa583'), 'satin')
    project.paint = { [surfaceKey(REF)]: treatment }
    const resolved = resolveSurfacePaint(project, REF)
    expect(resolved).toEqual(treatment)
    expect(resolved?.kind).toBe('solid')
  })
})

const A = solidTreatment(colorFromHex('#9aa583'), 'satin')
const B = solidTreatment(colorFromHex('#c8b89a'), 'matte')
const C = solidTreatment(colorFromHex('#f4f1e8'), 'matte')

const ROOM_FLOOR_KEY = 'room-floor:r1'
const ROOM_CEILING_KEY = 'room-ceiling:r1'
const OTHER_ROOM_KEY = 'room-floor:r2'
const FLOOR_KEY = 'floor:f1'
const CEILING_KEY = 'ceiling:f1'
const ROOM_WALLS_KEY = 'room-walls:r1'
const OTHER_ROOM_WALLS_KEY = 'room-walls:r2'
const STORY_WALLS_KEY = 'story-walls:f1'

const recordedRoom = { id: 'room:record:r1', floorId: 'f1', recordId: 'r1' }
const roomFloor = roomSurfaceRef('room-floor', recordedRoom)
const roomCeiling = roomSurfaceRef('room-ceiling', recordedRoom)
const roomWalls = roomSurfaceRef('room-walls', recordedRoom)
const unrecordedWalls = roomSurfaceRef('room-walls', { id: 'room:faces:x', floorId: 'f1' })
const unrecordedFloor = roomSurfaceRef('room-floor', { id: 'room:faces:x', floorId: 'f1' })

function paintedProject(paint: Record<string, SurfaceTreatment>): Project {
  return { ...newProject(), paint }
}

describe('the paint of a room surface', () => {
  it('is the finish of the room when the room has its own', () => {
    const project = paintedProject({ [ROOM_FLOOR_KEY]: A, [FLOOR_KEY]: B })

    expect(resolveSurfacePaint(project, roomFloor)).toEqual(A)
    expect(ownSurfacePaint(project, roomFloor)).toEqual(A)
  })

  it('is the finish of the story floor when the room has none of its own', () => {
    const project = paintedProject({ [FLOOR_KEY]: B })

    expect(resolveSurfacePaint(project, roomFloor)).toEqual(B)
    expect(ownSurfacePaint(project, roomFloor)).toBeUndefined()
  })

  it('is absent when neither the room nor the story is painted', () => {
    expect(resolveSurfacePaint(newProject(), roomFloor)).toBeUndefined()
    expect(ownSurfacePaint(newProject(), roomFloor)).toBeUndefined()
  })

  it('takes the finish of the story ceiling for a room ceiling, not that of the floor', () => {
    const project = paintedProject({ [FLOOR_KEY]: B, [CEILING_KEY]: C })

    expect(resolveSurfacePaint(project, roomCeiling)).toEqual(C)
  })

  it('is the finish of the room for a room ceiling that has its own', () => {
    const project = paintedProject({ [ROOM_CEILING_KEY]: A, [CEILING_KEY]: C })

    expect(resolveSurfacePaint(project, roomCeiling)).toEqual(A)
    expect(ownSurfacePaint(project, roomCeiling)).toEqual(A)
  })

  it('does not give the ceiling the floor finish of the same room', () => {
    const project = paintedProject({ [ROOM_FLOOR_KEY]: A, [CEILING_KEY]: C })

    expect(resolveSurfacePaint(project, roomCeiling)).toEqual(C)
  })

  it('does not take the finish of another room', () => {
    const project = paintedProject({ [OTHER_ROOM_KEY]: A, [FLOOR_KEY]: B })

    expect(resolveSurfacePaint(project, roomFloor)).toEqual(B)
  })

  it('never reads the own key of a room without a record', () => {
    const project = paintedProject({ [surfaceKey(unrecordedFloor)]: A, [FLOOR_KEY]: B })

    expect(resolveSurfacePaint(project, unrecordedFloor)).toEqual(B)
    expect(ownSurfacePaint(project, unrecordedFloor)).toBeUndefined()
  })
})

describe('the paint of the walls of a room', () => {
  it('is the finish of the walls of the room when they have their own', () => {
    const project = paintedProject({ [ROOM_WALLS_KEY]: A, [STORY_WALLS_KEY]: B })

    expect(resolveSurfacePaint(project, roomWalls)).toEqual(A)
    expect(ownSurfacePaint(project, roomWalls)).toEqual(A)
  })

  it('is the finish of the walls of the story when the room has none of its own', () => {
    const project = paintedProject({ [STORY_WALLS_KEY]: B })

    expect(resolveSurfacePaint(project, roomWalls)).toEqual(B)
    expect(ownSurfacePaint(project, roomWalls)).toBeUndefined()
  })

  it('does not take the finish of the walls of another room', () => {
    const project = paintedProject({ [OTHER_ROOM_WALLS_KEY]: A, [STORY_WALLS_KEY]: B })

    expect(resolveSurfacePaint(project, roomWalls)).toEqual(B)
  })

  it('never takes a finish of the floor or the ceiling', () => {
    const project = paintedProject({
      [ROOM_FLOOR_KEY]: A,
      [ROOM_CEILING_KEY]: A,
      [FLOOR_KEY]: B,
      [CEILING_KEY]: C,
    })

    expect(resolveSurfacePaint(project, roomWalls)).toBeUndefined()
  })

  it('never shows on the floor or the ceiling', () => {
    const project = paintedProject({ [ROOM_WALLS_KEY]: A, [STORY_WALLS_KEY]: B })

    expect(resolveSurfacePaint(project, roomFloor)).toBeUndefined()
    expect(resolveSurfacePaint(project, roomCeiling)).toBeUndefined()
  })

  it('never reads the own key of a room without a record', () => {
    const paint = { [surfaceKey(unrecordedWalls)]: A, [STORY_WALLS_KEY]: B }
    const project = paintedProject(paint)

    expect(resolveSurfacePaint(project, unrecordedWalls)).toEqual(B)
    expect(ownSurfacePaint(project, unrecordedWalls)).toBeUndefined()
  })
})

describe('the paint of any other surface', () => {
  const plainSurfaces: SurfaceRef[] = [
    { kind: 'wall-face', wallId: 'w1', side: 'left' },
    { kind: 'floor', floorId: 'f1' },
    { kind: 'ceiling', floorId: 'f1' },
    { kind: 'story-walls', floorId: 'f1' },
    { kind: 'roof-plane', roofId: 'roof1', edgeId: 'e1' },
  ]

  it.each(plainSurfaces)('resolves a $kind to its own entry', (ref) => {
    const project = paintedProject({ [surfaceKey(ref)]: A })

    expect(resolveSurfacePaint(project, ref)).toEqual(A)
    expect(resolveSurfacePaint(newProject(), ref)).toBeUndefined()
  })

  it.each(plainSurfaces)('has the same own and shown paint on a $kind', (ref) => {
    const project = paintedProject({ [surfaceKey(ref)]: A })

    expect(ownSurfacePaint(project, ref)).toEqual(resolveSurfacePaint(project, ref))
    expect(ownSurfacePaint(newProject(), ref)).toBeUndefined()
  })
})
