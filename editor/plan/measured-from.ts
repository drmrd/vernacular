import type { Measure } from './measure-field'

/** The same place along a length, measured from elsewhere: from one of its ends or from its middle.
 *  From the middle, a value below zero is toward the near end. */
export function measuredFrom<From extends string>(
  from: From | 'center',
  { from: measuredBefore, mm }: Measure<From | 'center'>,
  { nearEnd, lengthMm }: { nearEnd: From; lengthMm: number },
): Measure<From | 'center'> {
  const middleMm = lengthMm / 2
  // The same step leads from the near end to an end and back.
  const viaEnd = (end: From | 'center', distanceMm: number): number =>
    end === nearEnd ? distanceMm : lengthMm - distanceMm
  const fromNearEndMm = measuredBefore === 'center' ? middleMm + mm : viaEnd(measuredBefore, mm)
  return {
    from,
    mm: from === 'center' ? fromNearEndMm - middleMm : viaEnd(from, fromNearEndMm),
  }
}
