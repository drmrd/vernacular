import type { Icon } from '@phosphor-icons/react'
import type { ComponentType, PointerEvent } from 'react'
import type { SceneAim } from '../../core'
import type { ToolId } from './tool-types'

export type ToolSection = 'select' | 'draw' | 'period' | 'annotate'
export type ToolCursor = 'crosshair' | 'grab' | 'default'

/**
 * Pointer up, cancel, and leave can reach a tool that never saw the press (for
 * example after a pan), so a tool must check its own press state, as the built-in
 * tools do.
 */
export interface ToolPointerHandlers {
  readonly onPointerDown?: (event: PointerEvent<HTMLCanvasElement>) => void
  readonly onPointerMove?: (event: PointerEvent<HTMLCanvasElement>) => void
  readonly onPointerUp?: (event: PointerEvent<HTMLCanvasElement>) => void
  readonly onPointerCancel?: (event: PointerEvent<HTMLCanvasElement>) => void
  readonly onPointerLeave?: () => void
  readonly onDoubleClick?: () => void
}

/** What the 3D pane hands an armed tool that places in the scene. */
export interface ToolSceneHandlers {
  /** The name of what a click places, for the controls hint of the 3D pane. */
  readonly placedName?: string
  /** The aim through the center of the 3D pane, in walk mode with the pointer captured. */
  readonly onAim: (aim: SceneAim) => void
  /** A click in the 3D pane, with the aim through its center. */
  readonly onPlace: (aim: SceneAim) => void
}

/** What an armed tool shares with the panes while it is armed. */
export interface ToolSession {
  readonly plan?: ToolPointerHandlers
  readonly scene?: ToolSceneHandlers
}

export interface ToolChipProps {
  readonly entry: ToolEntry
  readonly active: boolean
  readonly select: () => void
  /** Takes the group's single tab stop when no chip is checked. */
  readonly fallbackTabStop: boolean
}

export interface ToolChipPlacement {
  readonly section: ToolSection
  readonly order: number
  /** Absent: the panel draws the standard chip. */
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the field is a component, so its name is PascalCase.
  readonly Chip?: ComponentType<ToolChipProps>
}

export interface ToolEntry {
  readonly id: ToolId
  readonly label: string
  readonly icon?: Icon
  readonly cursor: ToolCursor
  /** Absent: the tool has no chip in the tools panel. */
  readonly chip?: ToolChipPlacement
  /** Set by a tool that works on the selected element. Absent: arming the tool clears the selection. */
  readonly keepsSelection?: true
  /**
   * Set by a tool with a keyboard candidate that is armed with the focus on the plan. The arrow keys,
   * Enter, and Space on the proxy of an entity are then left to the tool. Absent: they move between
   * the proxies and select.
   */
  readonly takesPlanKeys?: true
  /**
   * Set by a tool that also places in the 3D pane, so it stays armed while the plan is hidden. Absent:
   * a tool that works on the selected element returns to Select when the plan is hidden.
   */
  readonly placesInScene?: true
  /** Absent: the tool rail shows no options while the tool is active. */
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the field is a component, so its name is PascalCase.
  readonly Options?: ComponentType
  /** Runs in a host keyed by the tool id, so its hook order is stable per mount. */
  readonly usePointerHandlers?: () => ToolPointerHandlers
  /**
   * Runs once in the shell, above both panes, from the arming of the tool to its end, so the session
   * outlives a hidden plan and a change of view mode. The session keeps its identity across
   * renders, so a render of the hook (a pointer move that redraws a ghost, say) hands the panes no
   * new session: a hook that renders often keeps its handlers in a ref and returns a memoized
   * session that calls them.
   */
  readonly useSession?: () => ToolSession
}

export interface ToolRegistry {
  readonly tools: readonly ToolEntry[]
  tool(id: ToolId): ToolEntry | undefined
}

export function createToolRegistry(tools: readonly ToolEntry[]): ToolRegistry {
  const toolsById = new Map<ToolId, ToolEntry>()
  for (const entry of tools) {
    if (toolsById.has(entry.id)) {
      throw new Error(`Tool "${entry.id}" is registered twice`)
    }
    toolsById.set(entry.id, entry)
  }
  return {
    tools: [...tools],
    tool: (id) => toolsById.get(id),
  }
}
