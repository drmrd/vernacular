import { describe, expect, it } from 'vitest'
import * as core from './index'
import {
  addObstruction,
  addPaletteColor,
  assignSurfacePaint,
  builtinPalettes,
  builtinPeriods,
  builtinRoomPurposes,
  builtinStyles,
  clearSurfacePaint,
  colorFromHex,
  createProjectPalette,
  mixColors,
  nearestColor,
  periodLabel,
  periodName,
  resolvePeriod,
  resolveStyle,
  resolveSurfacePaint,
  setFloorPeriod,
  setFloorStyle,
  setProjectPeriod,
  setProjectStyle,
  setRoomPeriod,
  setRoomPurpose,
  setRoomStyle,
  setRoomSubPurpose,
  setSiteLocation,
  srgbToOkLab,
  surfaceKey,
} from './index'

describe('core barrel', () => {
  it('re-exports the period, style, and room-purpose vocabulary', () => {
    expect(builtinPeriods.version).toBeGreaterThan(0)
    expect(builtinStyles.version).toBeGreaterThan(0)
    expect(builtinRoomPurposes.version).toBeGreaterThan(0)
    expect(core.UNSET_PERIOD).toBe('unknown')
    for (const fn of [
      periodName,
      periodLabel,
      resolvePeriod,
      resolveStyle,
      setProjectPeriod,
      setProjectStyle,
      setFloorPeriod,
      setFloorStyle,
      setRoomPurpose,
      setRoomSubPurpose,
      setRoomPeriod,
      setRoomStyle,
    ]) {
      expect(typeof fn).toBe('function')
    }
  })
})

describe('core barrel', () => {
  it('re-exports the color, palette, paint, and site surface', () => {
    expect(builtinPalettes.version).toBeGreaterThan(0)
    for (const fn of [
      colorFromHex,
      srgbToOkLab,
      mixColors,
      nearestColor,
      surfaceKey,
      resolveSurfacePaint,
      assignSurfacePaint,
      clearSurfacePaint,
      createProjectPalette,
      addPaletteColor,
      setSiteLocation,
      addObstruction,
    ]) {
      expect(typeof fn).toBe('function')
    }
  })
})

describe('core barrel color temperature', () => {
  it.each([
    'kelvinToLinearRgb',
    'DEFAULT_COLOR_TEMPERATURE_K',
    'formatColorTemperature',
    'colorTemperatureLabel',
    'MIN_COLOR_TEMPERATURE_K',
    'MAX_COLOR_TEMPERATURE_K',
  ])('does not export %s, because nothing outside its own tests used it', (name) => {
    expect(core).not.toHaveProperty(name)
  })
})
