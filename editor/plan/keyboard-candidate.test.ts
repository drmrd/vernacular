import { describe, it, expect } from 'vitest'
import { candidateSentence, nudgeCandidate, CANDIDATE_STEP_MM } from './keyboard-candidate'

const origin = { x: 0, y: 0 }

describe('nudgeCandidate', () => {
  it('moves the candidate up one step for ArrowUp because y increases upward', () => {
    expect(nudgeCandidate(origin, 'ArrowUp', 100)).toEqual({ x: 0, y: 100 })
  })

  it('moves the candidate down one step for ArrowDown', () => {
    expect(nudgeCandidate(origin, 'ArrowDown', 100)).toEqual({ x: 0, y: -100 })
  })

  it('moves the candidate left one step for ArrowLeft', () => {
    expect(nudgeCandidate(origin, 'ArrowLeft', 100)).toEqual({ x: -100, y: 0 })
  })

  it('moves the candidate right one step for ArrowRight', () => {
    expect(nudgeCandidate(origin, 'ArrowRight', 100)).toEqual({ x: 100, y: 0 })
  })

  it('returns null for a non-arrow key so the hook can fall through', () => {
    expect(nudgeCandidate({ x: 5, y: 5 }, 'Enter', 100)).toBeNull()
  })
})

describe('CANDIDATE_STEP_MM', () => {
  it('steps by the same grid step the selection nudge uses', () => {
    expect(CANDIDATE_STEP_MM).toBe(100)
  })
})

describe('candidateSentence', () => {
  it('names a point in whole millimeters', () => {
    expect(candidateSentence({ x: 3058.58, y: -100 })).toBe('Candidate at 3059, -100')
  })

  it('drops the float noise of a point that came from a snap', () => {
    expect(candidateSentence({ x: -12.721000000000004, y: -3017.31 })).toBe(
      'Candidate at -13, -3017',
    )
  })

  it('says 0 for a point that rounds to zero from below', () => {
    expect(candidateSentence({ x: -0.2, y: 0.4 })).toBe('Candidate at 0, 0')
  })
})
