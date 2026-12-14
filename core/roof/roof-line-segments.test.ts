import { describe, expect, it } from 'vitest'
import { between, ofKind } from './joined-roof-lines-test-support'
import { joinedCollinearLines } from './roof-line-segments'
import type { RoofLine, RoofLineKind } from './roof-lines'
import { isSameLineSet, type PlanLine } from './roof-samples-test-support'

function line(kind: RoofLineKind, { from, to }: PlanLine): RoofLine {
  return {
    kind,
    from: { ...from, height: from.height ?? 0 },
    to: { ...to, height: to.height ?? 0 },
  }
}

describe('joinedCollinearLines of two lines that share an end', () => {
  it('joins two lines of one kind that run straight on in plan and in height', () => {
    const joined = joinedCollinearLines([
      line('ridge', between([0, 0, 2500], [1000, 500, 3000])),
      line('ridge', between([1000, 500, 3000], [2000, 1000, 3500])),
    ])

    expect(isSameLineSet(joined, [between([0, 0, 2500], [2000, 1000, 3500])])).toBe(true)
    expect(joined).toHaveLength(1)
    expect(joined[0]?.kind).toBe('ridge')
  })

  it('joins them whichever way each of the two lines is drawn', () => {
    const joined = joinedCollinearLines([
      line('abutment', between([1000, 500, 3000], [0, 0, 2500])),
      line('abutment', between([2000, 1000, 3500], [1000, 500, 3000])),
    ])

    expect(isSameLineSet(joined, [between([0, 0, 2500], [2000, 1000, 3500])])).toBe(true)
    expect(joined).toHaveLength(1)
  })

  it('keeps two lines of different kinds apart', () => {
    const joined = joinedCollinearLines([
      line('hip', between([0, 0, 2500], [1000, 0, 3000])),
      line('valley', between([1000, 0, 3000], [2000, 0, 3500])),
    ])

    expect(joined).toHaveLength(2)
    expect(ofKind(joined, 'hip')).toHaveLength(1)
  })

  it('keeps two lines apart that run back from the shared end the same way, so overlap', () => {
    const fromTheSharedStart = joinedCollinearLines([
      line('eave', between([0, 0, 2500], [1000, 0, 2500])),
      line('eave', between([0, 0, 2500], [600, 0, 2500])),
    ])
    const toTheSharedEnd = joinedCollinearLines([
      line('eave', between([1000, 0, 2500], [0, 0, 2500])),
      line('eave', between([600, 0, 2500], [0, 0, 2500])),
    ])

    expect(fromTheSharedStart).toHaveLength(2)
    expect(toTheSharedEnd).toHaveLength(2)
  })

  it('keeps two lines apart that are in line in plan but meet at a bend in height', () => {
    const joined = joinedCollinearLines([
      line('ridge', between([0, 0, 2500], [1000, 0, 3000])),
      line('ridge', between([1000, 0, 3000], [2000, 0, 3000])),
    ])

    expect(joined).toHaveLength(2)
  })
})
