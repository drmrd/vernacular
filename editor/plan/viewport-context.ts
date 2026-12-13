import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react'
import { planBoundsOf, type PlanBounds, type Point } from '../../core'
import { computeFitViewport, planContentPoints, type FramedWall } from './fit'
import { PLAN_HEIGHT, PLAN_WIDTH } from './plan-scene'
import { isMeasurableSize, resolveStageSize } from './plan-stage-size'
import { DEFAULT_PLAN_SCALE, type Viewport, type ViewportSize } from './viewport'

export interface ViewportValue {
  viewport: Viewport
  setViewport: Dispatch<SetStateAction<Viewport>>
  /** The plan stage size in pixels: nominal until the first measurement. */
  stageSize: ViewportSize
  /** Records a pane measurement. Never writes the viewport, except the one opening refit. */
  reportStageSize: (measured: ViewportSize) => void
}

const ViewportContext = createContext<ViewportValue | null>(null)

export function useViewport(): ViewportValue {
  const value = useContext(ViewportContext)
  if (value === null) {
    throw new Error('useViewport must be used within a ViewportProvider')
  }
  return value
}

/** The already-drawn content a floor opens with, so the initial viewport can frame it. */
export interface ViewportInitialContent {
  walls: readonly FramedWall[]
  rooms: readonly { polygon: readonly Point[] }[]
  /** The box around every element, which roofs, porches, and stacks widen past the walls and rooms. It replaces the box of the walls and rooms when given; `null` is an empty floor. */
  fitBounds?: PlanBounds | null
  /** The pane size the initial viewport fits to. Also the stage size until the first measurement. */
  size: ViewportSize
}

export interface ViewportProviderProps {
  children: ReactNode
  /** When provided, the initial viewport frames this content instead of starting at the default scale. */
  initialContent?: ViewportInitialContent | undefined
}

const DEFAULT_VIEWPORT: Viewport = { scale: DEFAULT_PLAN_SCALE }

const NOMINAL_STAGE_SIZE: ViewportSize = { width: PLAN_WIDTH, height: PLAN_HEIGHT }

interface OpeningState {
  viewport: Viewport
  /** PlanBounds of the content the floor opened with, or null when it opened empty. */
  bounds: PlanBounds | null
  stageSize: ViewportSize
}

function computeOpeningState(initialContent: ViewportInitialContent | undefined): OpeningState {
  if (initialContent === undefined) {
    return { viewport: DEFAULT_VIEWPORT, bounds: null, stageSize: NOMINAL_STAGE_SIZE }
  }
  const bounds =
    initialContent.fitBounds === undefined
      ? planBoundsOf(planContentPoints(initialContent.walls, initialContent.rooms))
      : initialContent.fitBounds
  const viewport =
    bounds === null ? DEFAULT_VIEWPORT : computeFitViewport(bounds, initialContent.size)
  return { viewport, bounds, stageSize: initialContent.size }
}

/**
 * Owns the measured stage size and the one opening refit. The first measurable report
 * that changes the size refits the opening viewport, so the opening fit frames the real
 * pane. Every later report only updates the size.
 */
function useStageSize(
  opening: OpeningState,
  setViewport: Dispatch<SetStateAction<Viewport>>,
): Pick<ViewportValue, 'stageSize' | 'reportStageSize'> {
  const [stageSize, setStageSize] = useState<ViewportSize>(opening.stageSize)
  const stageSizeRef = useRef(stageSize)
  const openingRefitSpentRef = useRef(false)
  const reportStageSize = useCallback(
    (measured: ViewportSize) => {
      if (!isMeasurableSize(measured)) {
        return
      }
      const isOpeningRefit = !openingRefitSpentRef.current
      openingRefitSpentRef.current = true
      const resolved = resolveStageSize(stageSizeRef.current, measured)
      if (resolved === stageSizeRef.current) {
        return
      }
      stageSizeRef.current = resolved
      setStageSize(resolved)
      const { bounds } = opening
      if (isOpeningRefit && bounds !== null) {
        // A viewport the user has moved is a new object, so it is never refit.
        setViewport((current) =>
          current === opening.viewport ? computeFitViewport(bounds, resolved) : current,
        )
      }
    },
    [opening, setViewport],
  )
  return { stageSize, reportStageSize }
}

/**
 * Owns the plan camera (scale + pan offset) so the canvas that draws it, the header
 * zoom control, and the status-bar coordinate readout all read and drive one source.
 * The plan view consumes `setViewport` for its pan/zoom/fit input exactly as it did
 * when the state lived locally. The provider also holds the measured stage size. A
 * measurement leaves the viewport alone, except that the first one refits the opening
 * viewport to the measured size once, so the opening fit frames the real pane.
 */
export function ViewportProvider({ children, initialContent }: ViewportProviderProps) {
  const [opening] = useState(() => computeOpeningState(initialContent))
  const [viewport, setViewport] = useState<Viewport>(opening.viewport)
  const { stageSize, reportStageSize } = useStageSize(opening, setViewport)
  const value = useMemo<ViewportValue>(
    () => ({ viewport, setViewport, stageSize, reportStageSize }),
    [viewport, stageSize, reportStageSize],
  )
  return createElement(ViewportContext.Provider, { value }, children)
}
