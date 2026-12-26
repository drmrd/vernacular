import { describe, expect, it } from 'vitest'
import { parseLength, type AssumedUnit } from './parse-length'

describe('parseLength with a decimal that starts with its point', () => {
  it.each<[AssumedUnit, number]>([
    ['m', 500],
    ['cm', 5],
    ['mm', 0.5],
    ['ft', 152.4],
    ['in', 12.7],
  ])('reads .5 as a half where %s is assumed', (assumeUnit, millimeters) => {
    expect(parseLength('.5', { assumeUnit })).toBeCloseTo(millimeters, 6)
  })

  it.each([
    ['.5 m', 500],
    ['.5m', 500],
    ['-.5 m', -500],
    [`.5'`, 152.4],
    ['.5 ft', 152.4],
    [`.5"`, 12.7],
    [`6' .5"`, 1841.5],
    [`6'-.5"`, 1841.5],
  ])('reads %s as %d mm', (text, millimeters) => {
    expect(parseLength(text)).toBeCloseTo(millimeters, 6)
  })

  it.each(['.', '-.', '3.', '.5.5', '. 5 m'])('refuses %s, even with a unit assumed', (text) => {
    expect(() => parseLength(text, { assumeUnit: 'm' })).toThrow()
  })
})

describe('parseLength with a number that starts with a digit', () => {
  it.each([
    ['12.75 m', 12750],
    ['-12.5mm', -12.5],
    [`12'`, 3657.6],
    [`10' 11.25"`, 3333.75],
    [`11 1/2"`, 292.1],
  ])('still reads %s as %d mm', (text, millimeters) => {
    expect(parseLength(text)).toBeCloseTo(millimeters, 6)
  })
})
