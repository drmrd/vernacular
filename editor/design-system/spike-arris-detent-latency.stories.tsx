import { useCallback, useRef, useState } from 'react'
import type { JSX, KeyboardEvent } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'

// ============================================================================
// SPIKE (throwaway): Arris detent feel and input latency
//
// Phase 1, Spike 1 of docs/plans/2026-07-08-arris-migration.md (issue #501).
// Prototypes the dimension field, one slider, and the angle dial, each
// carrying graduation ticks and detents per the Arris spec, sections 8 and 11
// (docs/specs/2026-07-06-arris-visual-design-language.md). Measures
// input-to-first-visual-acknowledgement latency and confirms detent seating.
//
// This is a scratch story, not a design-system component. It is not wired
// into the shell, is not covered by the palette-contrast or token tests, and
// should be deleted once the spike's go/no-go decision is recorded (see
// spike-501-report.md in the scratch findings for this spike).
//
// Run it: `pnpm storybook`, open "Spikes/Arris Detent And Latency", and
// click each control's "Run latency benchmark" button. Results render
// on-screen in a <pre data-testid="*-results"> element for both eyeballing
// and automated reading (Playwright can read canvasElement innerText).
// The subjective feel evaluation (does the seat flash actually read as a
// tick, does the motion feel like a seat and not a bounce) is for the
// project owner to judge interactively; this harness only measures the
// numbers the spec's pass bar names.
// ============================================================================

const STANDARD_DURATION_MS = 90
const SEAT_FLASH_MS = 50
const EASING = 'cubic-bezier(0.2, 0, 0, 1)'
const BENCHMARK_SAMPLES = 100
const DIMENSION_STEP_IN = 1 / 16
const DIMENSION_SHIFT_MULTIPLIER = 10
const SLIDER_STEP = 5
const SLIDER_SHIFT_MULTIPLIER = 10
const SLIDER_MIN = 0
const SLIDER_MAX = 100
const ANGLE_STEP_DEG = 5
const ANGLE_MAJOR_STOP_DEG = 45

const SPIKE_STYLES = `
  .spike-arris-root {
    background: #F7F6F2;
    color: #23272B;
    font-family: ui-sans-serif, system-ui, sans-serif;
    padding: 24px;
    display: flex;
    flex-direction: column;
    gap: 32px;
    max-width: 640px;
  }
  .spike-control-label {
    font-size: 12px;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    opacity: 0.7;
    margin-bottom: 8px;
  }
  .spike-dimension-field {
    font-family: 'B612 Mono', ui-monospace, monospace;
    font-size: 20px;
    padding: 6px 10px;
    border: 1px solid rgba(35, 39, 43, 0.25);
    border-top: 1.5px solid rgba(35, 39, 43, 0.35);
    border-radius: 2px;
    background: #fff;
    width: 160px;
    text-align: right;
    outline: none;
    transition: background-color ${STANDARD_DURATION_MS}ms ${EASING};
  }
  .spike-dimension-field[data-seated='true'] {
    background-color: #dce6fb;
  }
  .spike-ticks {
    display: flex;
    gap: 3px;
    margin-top: 6px;
    height: 10px;
    align-items: flex-end;
  }
  .spike-tick {
    width: 1px;
    background: rgba(35, 39, 43, 0.35);
    height: 5px;
  }
  .spike-tick.major {
    height: 10px;
    background: rgba(35, 39, 43, 0.6);
  }
  .spike-slider-track {
    position: relative;
    height: 4px;
    background: rgba(35, 39, 43, 0.15);
    border-radius: 2px;
    width: 320px;
    outline: none;
    margin-top: 12px;
  }
  .spike-slider-thumb {
    position: absolute;
    top: 50%;
    width: 14px;
    height: 14px;
    border-radius: 2px;
    background: #2e55c4;
    transform: translate(-50%, -50%);
    transition:
      left ${STANDARD_DURATION_MS}ms ${EASING},
      box-shadow ${SEAT_FLASH_MS}ms linear;
  }
  .spike-slider-thumb[data-seated='true'] {
    box-shadow: 0 0 0 4px rgba(46, 85, 196, 0.35);
  }
  .spike-dial {
    position: relative;
    width: 120px;
    height: 120px;
    border-radius: 50%;
    border: 1px solid rgba(35, 39, 43, 0.25);
    outline: none;
    margin-top: 12px;
  }
  .spike-dial-needle {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 2px;
    height: 50px;
    background: #2e55c4;
    transform-origin: top center;
    transition:
      transform ${STANDARD_DURATION_MS}ms ${EASING},
      background-color ${SEAT_FLASH_MS}ms linear;
  }
  .spike-dial-needle[data-seated='true'] {
    background: #a6402f;
  }
  .spike-run-button {
    margin-top: 10px;
    padding: 6px 12px;
    border: 1px solid rgba(35, 39, 43, 0.35);
    border-radius: 2px;
    background: #fff;
    cursor: pointer;
    font-size: 12px;
  }
  .spike-results {
    font-family: 'B612 Mono', ui-monospace, monospace;
    font-size: 12px;
    background: #fff;
    border: 1px solid rgba(35, 39, 43, 0.15);
    padding: 8px;
    white-space: pre-wrap;
    min-height: 3em;
    margin-top: 8px;
  }
  @media (prefers-reduced-motion: reduce) {
    .spike-arris-root * {
      transition-duration: 0s !important;
      animation-duration: 0s !important;
    }
  }
`

// Waits for the frame the browser is about to present, using the standard
// double-requestAnimationFrame trick: the first callback runs just before
// the browser paints the pending frame, so the second callback's timestamp
// approximates "this frame has been handed to the compositor." It is a
// rAF-based proxy for presentation time, not a measured photon-to-glass
// latency; see spike-501-report.md for that caveat.
function nextPaint(): Promise<number> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve(performance.now()))
    })
  })
}

function percentile(sortedAscending: number[], p: number): number {
  const index = Math.min(sortedAscending.length - 1, Math.floor((p / 100) * sortedAscending.length))
  return sortedAscending[index] ?? 0
}

function summarize(samples: number[]): string {
  const sorted = [...samples].sort((a, b) => a - b)
  const p50 = percentile(sorted, 50)
  const p95 = percentile(sorted, 95)
  const max = sorted[sorted.length - 1] ?? 0
  const mean = samples.reduce((total, sample) => total + sample, 0) / samples.length
  const passes = p95 < 100
  return [
    `samples: ${samples.length}`,
    `mean: ${mean.toFixed(2)}ms`,
    `p50: ${p50.toFixed(2)}ms`,
    `p95: ${p95.toFixed(2)}ms`,
    `max: ${max.toFixed(2)}ms`,
    `pass bar (p95 < 100ms): ${passes ? 'PASS' : 'FAIL'}`,
  ].join('\n')
}

// Drives a control's keyboard nudge BENCHMARK_SAMPLES times, dispatching a
// real KeyboardEvent at the focused element (the same path a live keypress
// takes through React's event delegation) and timing to the next paint.
// A settle delay between samples lets the seat flash and the standard
// transition finish before the next sample starts, so samples do not
// overlap and skew each other's paint timing.
async function runBenchmark(element: HTMLElement, key: string): Promise<number[]> {
  const results: number[] = []
  for (let sample = 0; sample < BENCHMARK_SAMPLES; sample += 1) {
    const t0 = performance.now()
    element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    const t1 = await nextPaint()
    results.push(t1 - t0)
    await new Promise((resolve) => setTimeout(resolve, STANDARD_DURATION_MS + SEAT_FLASH_MS))
  }
  return results
}

function useSeatFlash(): [boolean, () => void] {
  const [seated, setSeated] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const seat = useCallback(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setSeated(true)
    if (!reduced) {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setSeated(false), SEAT_FLASH_MS)
    }
  }, [])
  return [seated, seat]
}

function BenchmarkButton({
  targetRef,
  nudgeKey,
  testId,
}: {
  targetRef: React.RefObject<HTMLElement | null>
  nudgeKey: string
  testId: string
}): JSX.Element {
  const [results, setResults] = useState('not run yet')
  return (
    <>
      <button
        type="button"
        className="spike-run-button"
        data-testid={`${testId}-run`}
        onClick={async () => {
          if (!targetRef.current) return
          setResults('running...')
          const samples = await runBenchmark(targetRef.current, nudgeKey)
          setResults(summarize(samples))
        }}
      >
        Run latency benchmark ({BENCHMARK_SAMPLES} samples)
      </button>
      <pre className="spike-results" data-testid={`${testId}-results`}>
        {results}
      </pre>
    </>
  )
}

function formatInches(value: number): string {
  return `${value.toFixed(4)}"`
}

function DimensionFieldControl(): JSX.Element {
  const [ticks, setTicks] = useState(576) // 36 inches in 1/16ths
  const [seated, seat] = useSeatFlash()
  const ref = useRef<HTMLInputElement>(null)

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      const step = event.shiftKey ? DIMENSION_SHIFT_MULTIPLIER : 1
      if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
        setTicks((current) => current + step)
        seat()
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
        setTicks((current) => current - step)
        seat()
      }
    },
    [seat],
  )

  return (
    <div>
      <div className="spike-control-label">Dimension field: 1/16&quot; detent, Shift = 10x</div>
      <input
        ref={ref}
        className="spike-dimension-field"
        data-seated={seated}
        data-testid="dimension-field"
        readOnly
        value={formatInches(ticks * DIMENSION_STEP_IN)}
        onKeyDown={handleKeyDown}
      />
      <div className="spike-ticks" aria-hidden="true">
        {Array.from({ length: 33 }, (_, index) => (
          <div key={index} className={`spike-tick${index % 4 === 0 ? ' major' : ''}`} />
        ))}
      </div>
      <BenchmarkButton targetRef={ref} nudgeKey="ArrowRight" testId="dimension-field" />
    </div>
  )
}

function SliderControl(): JSX.Element {
  const [value, setValue] = useState(50)
  const [seated, seat] = useSeatFlash()
  const ref = useRef<HTMLDivElement>(null)

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const step = (event.shiftKey ? SLIDER_SHIFT_MULTIPLIER : 1) * SLIDER_STEP
      if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
        setValue((current) => Math.min(SLIDER_MAX, current + step))
        seat()
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
        setValue((current) => Math.max(SLIDER_MIN, current - step))
        seat()
      }
    },
    [seat],
  )

  const pct = ((value - SLIDER_MIN) / (SLIDER_MAX - SLIDER_MIN)) * 100

  return (
    <div>
      <div className="spike-control-label">Slider: 5-unit detent, Shift = 10x</div>
      <div
        ref={ref}
        className="spike-slider-track"
        role="slider"
        tabIndex={0}
        aria-valuemin={SLIDER_MIN}
        aria-valuemax={SLIDER_MAX}
        aria-valuenow={value}
        aria-label="Spike slider"
        data-testid="slider"
        onKeyDown={handleKeyDown}
      >
        <div className="spike-slider-thumb" data-seated={seated} style={{ left: `${pct}%` }} />
      </div>
      <BenchmarkButton targetRef={ref} nudgeKey="ArrowRight" testId="slider" />
    </div>
  )
}

function AngleDialControl(): JSX.Element {
  const [degrees, setDegrees] = useState(0)
  const [seated, seat] = useSeatFlash()
  const ref = useRef<HTMLDivElement>(null)

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
        setDegrees((current) =>
          event.shiftKey
            ? Math.ceil((current + 1) / ANGLE_MAJOR_STOP_DEG) * ANGLE_MAJOR_STOP_DEG
            : current + ANGLE_STEP_DEG,
        )
        seat()
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
        setDegrees((current) =>
          event.shiftKey
            ? Math.floor((current - 1) / ANGLE_MAJOR_STOP_DEG) * ANGLE_MAJOR_STOP_DEG
            : current - ANGLE_STEP_DEG,
        )
        seat()
      }
    },
    [seat],
  )

  return (
    <div>
      <div className="spike-control-label">
        Angle dial: 5&deg; detent, Shift jumps to the next 45&deg; stop
      </div>
      <div
        ref={ref}
        className="spike-dial"
        role="slider"
        tabIndex={0}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={degrees}
        aria-label="Spike angle dial"
        data-testid="angle-dial"
        onKeyDown={handleKeyDown}
      >
        <div
          className="spike-dial-needle"
          data-seated={seated}
          style={{ transform: `rotate(${degrees}deg)` }}
        />
      </div>
      <BenchmarkButton targetRef={ref} nudgeKey="ArrowRight" testId="angle-dial" />
    </div>
  )
}

function SpikeArrisDetentAndLatency(): JSX.Element {
  return (
    <div className="spike-arris-root">
      <style>{SPIKE_STYLES}</style>
      <p>
        Spike 1 (issue #501): focus a control, nudge it with the arrow keys (Shift for the coarse
        step) to feel the detents, then click its benchmark button for the automated input-to-paint
        numbers. To check the reduced-motion path, enable &quot;Reduce motion&quot; in OS
        accessibility settings (or Playwright&apos;s <code>page.emulateMedia</code>) and confirm the
        seat flash and transitions go static.
      </p>
      <DimensionFieldControl />
      <SliderControl />
      <AngleDialControl />
    </div>
  )
}

const meta: Meta<typeof SpikeArrisDetentAndLatency> = {
  title: 'Spikes/Arris Detent And Latency',
  component: SpikeArrisDetentAndLatency,
}

export default meta

type Story = StoryObj<typeof SpikeArrisDetentAndLatency>

export const Default: Story = {}
