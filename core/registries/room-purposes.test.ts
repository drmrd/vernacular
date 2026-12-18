import { describe, expect, it } from 'vitest'
import { getEntry } from './registry'
import {
  ROOM_PURPOSE_REGISTRY_VERSION,
  builtinRoomPurposes,
  isOpenToSkyPurpose,
} from './room-purposes'

describe('builtin room purposes', () => {
  it('seeds the MVP room purposes with the registry version', () => {
    expect(builtinRoomPurposes.version).toBe(ROOM_PURPOSE_REGISTRY_VERSION)
    expect(getEntry(builtinRoomPurposes, 'kitchen')?.displayName['en-US']).toBe('Kitchen')
    expect(getEntry(builtinRoomPurposes, 'bedroom')?.displayName['en-US']).toBe('Bedroom')
  })

  it('includes historic reception and service purposes', () => {
    expect(getEntry(builtinRoomPurposes, 'parlor')?.displayName['en-US']).toBe('Parlor')
    expect(getEntry(builtinRoomPurposes, 'scullery')?.displayName['en-US']).toBe('Scullery')
    expect(getEntry(builtinRoomPurposes, 'butlers-pantry')?.displayName['en-US']).toBe(
      "Butler's Pantry",
    )
  })

  it('includes the explicit other catch-all purpose', () => {
    expect(getEntry(builtinRoomPurposes, 'other')?.displayName['en-US']).toBe('Other')
  })

  it('keeps the other catch-all purpose last in the picker order', () => {
    const ids = Object.values(builtinRoomPurposes.entries).map((entry) => entry.id)
    expect(ids[ids.length - 1]).toBe('other')
  })

  it('includes the courtyard and light well purposes, both open to the sky', () => {
    const courtyard = getEntry(builtinRoomPurposes, 'courtyard')
    const lightWell = getEntry(builtinRoomPurposes, 'light-well')
    expect(courtyard?.displayName['en-US']).toBe('Courtyard')
    expect(courtyard?.openToSky).toBe(true)
    expect(lightWell?.displayName['en-US']).toBe('Light Well')
    expect(lightWell?.openToSky).toBe(true)
  })

  it('leaves every other purpose without the open-to-sky attribute', () => {
    const openIds = Object.values(builtinRoomPurposes.entries)
      .filter((entry) => entry.openToSky)
      .map((entry) => entry.id)
      .sort()
    expect(openIds).toEqual(['courtyard', 'light-well'])
  })

  it('answers whether a purpose id is open to the sky', () => {
    expect(isOpenToSkyPurpose('courtyard')).toBe(true)
    expect(isOpenToSkyPurpose('light-well')).toBe(true)
    expect(isOpenToSkyPurpose('closet')).toBe(false)
    expect(isOpenToSkyPurpose('hallway')).toBe(false)
    expect(isOpenToSkyPurpose(undefined)).toBe(false)
    expect(isOpenToSkyPurpose('no-such-purpose')).toBe(false)
  })

  it('counts the open-to-sky additions as registry version 2', () => {
    expect(ROOM_PURPOSE_REGISTRY_VERSION).toBe(2)
  })
})
