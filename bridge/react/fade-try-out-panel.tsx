import { useEffect, useState, type CSSProperties } from 'react'
import {
  CLICK_THROUGH_AMOUNT,
  describeDistanceFadeRule,
  opacityAtAmount,
  type FadeCombination,
  type FadeMeasure,
  type FadeScale,
  type FadeShape,
} from '../../core'
import type { DistanceFadeReadout } from '../../engine'
import {
  ChoiceGroup,
  DistanceSlider,
  Note,
  type Choice,
  type SliderScale,
} from './fade-try-out-controls'
import { useTryOutRule, type TryOutRuleState } from './fade-try-out-rule'
import { fadeTryOut, type FadeTryOutState } from './fade-try-out-store'

// The control panel of the fade-by-distance try-out (issue #744, a local spike that is
// never merged). It sits over the live 3D view only under `?fade-try-out=1`; each control
// answers one of the questions of the issue. It writes the rule into the try-out's shared
// state, which the per-frame fade reads, and polls the readout the frame writes back.

const COMBINATIONS: readonly Choice<FadeCombination>[] = [
  { value: 'direction', label: 'Direction only (today: a wall that faces the camera fades)' },
  { value: 'distance', label: 'Distance only (any wall close enough fades)' },
  { value: 'direction-and-distance', label: 'Direction and distance (faces the camera and close)' },
]

const MEASURES: readonly Choice<FadeMeasure>[] = [
  { value: 'run', label: 'To the wall run itself (nearest point of its stretch)' },
  { value: 'building', label: 'To the building (nearest point of its bounds)' },
  { value: 'orbit-target', label: 'To the orbit target (the point the camera turns around)' },
]

const SCALES: readonly Choice<FadeScale>[] = [
  { value: 'absolute', label: 'Absolute, in metres' },
  { value: 'relative', label: 'Relative, in building diagonals' },
]

const SHAPES: readonly Choice<FadeShape['kind']>[] = [
  { value: 'threshold', label: 'One threshold (solid, or faded)' },
  { value: 'range', label: 'Smooth range (opacity changes between two distances)' },
]

const MM_PER_METRE = 1000
const DIAGONAL_DIGITS = 2
const OPACITY_DIGITS = 2
const READOUT_INTERVAL_MS = 150

const SLIDER_SCALES: Record<FadeScale, SliderScale> = {
  absolute: { max: 60, step: 0.5, format: (value) => `${value.toFixed(1)} m` },
  relative: {
    max: 5,
    step: 0.05,
    format: (value) => `${value.toFixed(DIAGONAL_DIGITS)} diagonals`,
  },
}

const PANEL_STYLE: CSSProperties = {
  position: 'absolute',
  top: 8,
  right: 8,
  zIndex: 10,
  width: 320,
  maxWidth: 'calc(100% - 16px)',
  maxHeight: 'calc(100% - 16px)',
  overflowY: 'auto',
  background: 'rgba(255, 255, 255, 0.96)',
  color: '#111',
  border: '1px solid #888',
  borderRadius: 6,
  padding: '6px 10px',
  font: '13px/1.35 system-ui, sans-serif',
  cursor: 'auto',
}

/** A distance in metres, or a dash when there is none. */
function metres(mm: number): string {
  return Number.isFinite(mm) ? `${(mm / MM_PER_METRE).toFixed(1)} m` : 'none'
}

/** The readout as a fresh copy, so React sees each poll as a new value. */
function useReadout(tryOut: FadeTryOutState): DistanceFadeReadout & { engaged: boolean } {
  const [readout, setReadout] = useState(() => ({ ...tryOut.readout, engaged: tryOut.engaged }))
  useEffect(() => {
    const timer = setInterval(
      () => setReadout({ ...tryOut.readout, engaged: tryOut.engaged }),
      READOUT_INTERVAL_MS,
    )
    return () => clearInterval(timer)
  }, [tryOut])
  return readout
}

function ShapeSliders({ state }: { state: TryOutRuleState }) {
  const { rule, numbers, setNumber } = state
  const scale = SLIDER_SCALES[rule.scale]
  if (rule.shape.kind === 'threshold') {
    return (
      <DistanceSlider
        label="Fades at or closer than"
        value={numbers.at}
        scale={scale}
        onChange={(value) => setNumber('at', value)}
      />
    )
  }
  return (
    <>
      <DistanceSlider
        label="Fully faded at or closer than"
        value={numbers.near}
        scale={scale}
        onChange={(value) => setNumber('near', value)}
      />
      <DistanceSlider
        label="Solid at or farther than"
        value={numbers.far}
        scale={scale}
        onChange={(value) => setNumber('far', value)}
      />
    </>
  )
}

function ShapeControls({ state }: { state: TryOutRuleState }) {
  const { rule, setShapeKind } = state
  return (
    <>
      <ChoiceGroup
        legend="Shape (question 2)"
        name="fade-shape"
        choices={SHAPES}
        value={rule.shape.kind}
        onChange={setShapeKind}
      />
      {rule.combination === 'direction' && (
        <p style={{ margin: '2px 0' }}>
          Direction only ignores the distance, so the shape does nothing until you change the
          combination above.
        </p>
      )}
      <ShapeSliders state={state} />
    </>
  )
}

function Readout({ tryOut, state }: { tryOut: FadeTryOutState; state: TryOutRuleState }) {
  const readout = useReadout(tryOut)
  const diagonals =
    readout.diagonalMm > 0
      ? (readout.distanceMm / readout.diagonalMm).toFixed(DIAGONAL_DIGITS)
      : 'none'
  return (
    <section
      aria-label="Fade readout"
      data-testid="fade-try-out-readout"
      data-distance-mm={Math.round(readout.distanceMm)}
      data-nearest-run-opacity={readout.nearestRunOpacity.toFixed(OPACITY_DIGITS)}
      data-run-count={readout.runCount}
      data-faded-runs={readout.fadedRunCount}
      data-click-through-runs={readout.clickThroughRunCount}
      data-engaged={String(readout.engaged)}
      style={{ background: '#eef', padding: '4px 6px', margin: '6px 0' }}
    >
      <div>
        Camera distance ({state.rule.measure}): <strong>{metres(readout.distanceMm)}</strong> ={' '}
        {diagonals} diagonals (diagonal {metres(readout.diagonalMm)})
      </div>
      <div>
        Nearest run: {metres(readout.nearestRunDistanceMm)}, drawn at opacity{' '}
        {readout.nearestRunOpacity.toFixed(OPACITY_DIGITS)}
      </div>
      <div>
        Faded runs: {readout.fadedRunCount} of {readout.runCount}; a click passes through{' '}
        {readout.clickThroughRunCount}
      </div>
      <div>
        Fade engaged:{' '}
        {readout.engaged ? 'yes' : 'no (walk mode, Reveal interior off, or camera inside a room)'}
      </div>
    </section>
  )
}

function SettingsLine({ state }: { state: TryOutRuleState }) {
  const line = describeDistanceFadeRule(state.rule)
  return (
    <Note title="Settings">
      <code
        data-testid="fade-try-out-settings"
        style={{ userSelect: 'all', wordBreak: 'break-word' }}
      >
        {line}
      </code>
    </Note>
  )
}

function Explanations() {
  const clickOpacity = opacityAtAmount(CLICK_THROUGH_AMOUNT, 1).toFixed(OPACITY_DIGITS)
  return (
    <details>
      <summary style={{ cursor: 'pointer' }}>
        Notes: clicks, what fades along, Reveal interior
      </summary>
      <Note title="Clicks">
        A click passes through a run once it is at least half faded (opacity {clickOpacity} or
        less), and selects what is behind it. A less faded run takes the click itself.
      </Note>
      <Note title="What fades with a wall (question 4)">
        Its doors and windows, the chairs that stand against it, and the corner fills take the same
        fade as the run, as today.
      </Note>
      <Note title="Reveal interior (question 6)">
        The toolbar toggle still switches the whole fade on and off. Off: every wall is solid,
        whatever is set here.
      </Note>
      <Note title="Walk mode and presets (question 5)">
        Walk mode never fades a wall. A camera preset only moves the camera; the rule above then
        applies.
      </Note>
    </details>
  )
}

// The readout and the settings line stay in view while the controls below them scroll.
const STICKY_STYLE: CSSProperties = {
  position: 'sticky',
  top: -6,
  zIndex: 1,
  background: 'rgba(255, 255, 255, 0.98)',
  paddingTop: 2,
  borderBottom: '1px solid #ccc',
}

function StickyHeader({ tryOut, state }: { tryOut: FadeTryOutState; state: TryOutRuleState }) {
  return (
    <div style={STICKY_STYLE}>
      <Readout tryOut={tryOut} state={state} />
      <SettingsLine state={state} />
    </div>
  )
}

function FadeTryOutControls({ tryOut }: { tryOut: FadeTryOutState }) {
  const state = useTryOutRule(tryOut)
  const { rule, setCombination, setMeasure, setScale } = state
  return (
    <details
      open
      style={PANEL_STYLE}
      aria-label="Fade try-out"
      onPointerDown={(event) => event.stopPropagation()}
    >
      <summary style={{ fontWeight: 700, cursor: 'pointer' }}>Fade try-out (issue #744)</summary>
      <StickyHeader tryOut={tryOut} state={state} />
      <ChoiceGroup
        legend="Combine with direction (question 3)"
        name="fade-combination"
        choices={COMBINATIONS}
        value={rule.combination}
        onChange={setCombination}
      />
      <ChoiceGroup
        legend="Measure (question 1)"
        name="fade-measure"
        choices={MEASURES}
        value={rule.measure}
        onChange={setMeasure}
      />
      <ChoiceGroup
        legend="Scale (question 1)"
        name="fade-scale"
        choices={SCALES}
        value={rule.scale}
        onChange={setScale}
      />
      <ShapeControls state={state} />
      <Explanations />
    </details>
  )
}

/** The try-out panel, or nothing when the page was opened without `?fade-try-out=1`. */
export function FadeTryOutPanel() {
  const tryOut = fadeTryOut()
  return tryOut === null ? null : <FadeTryOutControls tryOut={tryOut} />
}
