import { useEffect, useMemo, useState } from 'react'
import type {
  DistanceFadeRule,
  FadeCombination,
  FadeMeasure,
  FadeScale,
  FadeShape,
} from '../../core'
import { INITIAL_TRY_OUT_RULE, type FadeTryOutState } from './fade-try-out-store'

// The panel's editable copy of the try-out rule (issue #744). Each scale keeps its own
// numbers, so switching between metres and diagonals and back returns to what was set.

/** The three numbers the shape controls set, in one scale. */
export interface ShapeNumbers {
  at: number
  near: number
  far: number
}

const ABSOLUTE_START: ShapeNumbers = { at: 8, near: 6, far: 14 }
const RELATIVE_START: ShapeNumbers = { at: 0.6, near: 0.4, far: 1.2 }

/** The settings the panel edits, and their writers. */
export interface TryOutRuleState {
  rule: DistanceFadeRule
  numbers: ShapeNumbers
  setCombination: (combination: FadeCombination) => void
  setMeasure: (measure: FadeMeasure) => void
  setScale: (scale: FadeScale) => void
  setShapeKind: (kind: FadeShape['kind']) => void
  setNumber: (key: keyof ShapeNumbers, value: number) => void
}

function shapeOf(kind: FadeShape['kind'], numbers: ShapeNumbers): FadeShape {
  return kind === 'threshold'
    ? { kind, at: numbers.at }
    : { kind, near: numbers.near, far: numbers.far }
}

/** The panel's rule state; every change is written into the try-out's shared state. */
export function useTryOutRule(tryOut: FadeTryOutState): TryOutRuleState {
  const [combination, setCombination] = useState(INITIAL_TRY_OUT_RULE.combination)
  const [measure, setMeasure] = useState(INITIAL_TRY_OUT_RULE.measure)
  const [scale, setScale] = useState(INITIAL_TRY_OUT_RULE.scale)
  const [shapeKind, setShapeKind] = useState(INITIAL_TRY_OUT_RULE.shape.kind)
  const [byScale, setByScale] = useState({ absolute: ABSOLUTE_START, relative: RELATIVE_START })
  const numbers = byScale[scale]
  const rule = useMemo<DistanceFadeRule>(
    () => ({ measure, scale, combination, shape: shapeOf(shapeKind, numbers) }),
    [measure, scale, combination, shapeKind, numbers],
  )
  useEffect(() => {
    tryOut.rule = rule
  }, [tryOut, rule])
  const setNumber = (key: keyof ShapeNumbers, value: number) =>
    setByScale((all) => ({ ...all, [scale]: { ...all[scale], [key]: value } }))
  return { rule, numbers, setCombination, setMeasure, setScale, setShapeKind, setNumber }
}
