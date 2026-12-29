// Test-only values for the room finish section suites.
import { builtinPalettes, colorFromHex, type RoomSceneNode, type SurfaceRef } from '../../core'

export type SectionRoom = Pick<RoomSceneNode, 'id' | 'floorId' | 'recordId' | 'openToSky'>

export const RECORDED_ROOM: SectionRoom = { id: 'room:record:r1', floorId: 'g', recordId: 'r1' }
export const UNRECORDED_ROOM: SectionRoom = { id: 'room:faces:w1', floorId: 'g' }
export const STORY_FLOOR: SurfaceRef = { kind: 'floor', floorId: 'g' }
export const STORY_CEILING: SurfaceRef = { kind: 'ceiling', floorId: 'g' }
export const STORY_WALLS: SurfaceRef = { kind: 'story-walls', floorId: 'g' }
export const ALL_ROOMS = 'All rooms on this floor'
export const PALETTE_COLOR = Object.values(builtinPalettes.entries)[0]!.colors[0]!
export const OTHER_PALETTE_COLOR = Object.values(builtinPalettes.entries)[0]!.colors[1]!

export const SAMPLE_COLOR = colorFromHex('#a1b2c3')
