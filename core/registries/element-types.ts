import { crankWindowElementTypes } from './crank-window-element-types'
import { curvedOpeningElementTypes } from './curved-opening-element-types'
import { gardenWindowElementType } from './garden-window-element-type'
import { createRegistry, type Registry, type RegistryEntry } from './registry'

export type ElementCategory = 'wall' | 'opening' | 'stair'

export interface Plan2DSymbol {
  /** Identifier of the 2D plan-symbol drawing routine. */
  symbol: string
}

/** The named shape of an opening's head: its wall-cut void in 3D and its plan symbol in 2D. The union is open to further variants (bay, bow, octagonal) additively, the way `ContourSegment` is. */
export type VoidContourKind = 'rectangular' | 'round' | 'arched' | 'lancet'

/** The named body an opening renders in its void. Open to further variants additively. */
export type OpeningFillKind = 'door-leaf' | 'window-sash' | 'window-sash-hung'

export interface Scene3DReference {
  /** Identifier of the 3D builder routine or asset-reference key. */
  builder: string
  /** Names the opening's wall-cut shape (the void), distinct from `builder` (the eventual fill). Non-opening types omit it. */
  voidContour?: VoidContourKind
  /** Names the opening's body (leaf, sash, glass) that fills the void, distinct from `voidContour` (the cut). Non-opening types omit it. */
  fill?: OpeningFillKind
}

export type OpeningFamily =
  | 'swing'
  | 'slide'
  | 'fold'
  | 'pivot'
  | 'cased'
  | 'window-fixed'
  | 'window-hung'
  | 'window-slide'
  | 'window-crank'

/** The edge a crank window (or other hinged opening) pivots on. */
export type HingeEdge = 'jamb' | 'head' | 'sill'

export interface OpeningTypeParameters {
  family: OpeningFamily
  double?: boolean
  /** The hinge edge for a crank window: jamb (casement), head (awning), sill (hopper). */
  hingeEdge?: HingeEdge
  /**
   * The sash of a hung window that is fixed shut, leaving the other sash operable.
   * Absent for a double-hung window, where both sashes operate.
   */
  fixedSash?: 'upper' | 'lower'
  defaultWidth: number
  defaultHeight: number
  defaultSillHeight: number
  /** Millimeters the window stands out from the outer face of the wall. Only a projecting type has it. */
  defaultProjection?: number
}

export interface ElementType extends RegistryEntry {
  category: ElementCategory
  plan2D: Plan2DSymbol
  scene3D: Scene3DReference
  opening?: OpeningTypeParameters
}

/** Whether the type stands out from the outer face of its wall, as a garden window does. */
export function openingTypeProjects(type: ElementType): boolean {
  return type.opening?.defaultProjection !== undefined
}

export const ELEMENT_TYPE_REGISTRY_VERSION = 8

export const builtinElementTypes: Registry<ElementType> = createRegistry(
  ELEMENT_TYPE_REGISTRY_VERSION,
  [
    {
      id: 'straight-wall',
      category: 'wall',
      plan2D: { symbol: 'wall-line' },
      scene3D: { builder: 'extruded-wall' },
    },
    {
      id: 'single-swing-door',
      category: 'opening',
      plan2D: { symbol: 'door-swing' },
      scene3D: { builder: 'door-frame', voidContour: 'rectangular', fill: 'door-leaf' },
      opening: {
        family: 'swing',
        defaultWidth: 813,
        defaultHeight: 2032,
        defaultSillHeight: 0,
      },
    },
    {
      id: 'double-swing-door',
      category: 'opening',
      plan2D: { symbol: 'door-swing' },
      scene3D: { builder: 'door-frame', voidContour: 'rectangular', fill: 'door-leaf' },
      opening: {
        family: 'swing',
        double: true,
        defaultWidth: 1626,
        defaultHeight: 2032,
        defaultSillHeight: 0,
      },
    },
    {
      // A glazed double door: opening parameters are intentionally identical to
      // double-swing-door for now. Registered as a distinct architectural type so a
      // later phase can differentiate its symbol/3D without a schema change.
      id: 'french-door',
      category: 'opening',
      plan2D: { symbol: 'door-swing' },
      scene3D: { builder: 'door-frame', voidContour: 'rectangular', fill: 'door-leaf' },
      opening: {
        family: 'swing',
        double: true,
        defaultWidth: 1626,
        defaultHeight: 2032,
        defaultSillHeight: 0,
      },
    },
    {
      id: 'dutch-door',
      category: 'opening',
      plan2D: { symbol: 'door-swing' },
      scene3D: { builder: 'door-frame', voidContour: 'rectangular', fill: 'door-leaf' },
      opening: {
        family: 'swing',
        defaultWidth: 813,
        defaultHeight: 2032,
        defaultSillHeight: 0,
      },
    },
    {
      id: 'pocket-door',
      category: 'opening',
      plan2D: { symbol: 'door-slide' },
      scene3D: { builder: 'door-frame', voidContour: 'rectangular', fill: 'door-leaf' },
      opening: {
        family: 'slide',
        defaultWidth: 813,
        defaultHeight: 2032,
        defaultSillHeight: 0,
      },
    },
    {
      id: 'bypass-door',
      category: 'opening',
      plan2D: { symbol: 'door-slide' },
      scene3D: { builder: 'door-frame', voidContour: 'rectangular', fill: 'door-leaf' },
      opening: {
        family: 'slide',
        defaultWidth: 1524,
        defaultHeight: 2032,
        defaultSillHeight: 0,
      },
    },
    {
      id: 'sliding-glass-door',
      category: 'opening',
      plan2D: { symbol: 'door-slide' },
      scene3D: { builder: 'door-frame', voidContour: 'rectangular', fill: 'door-leaf' },
      opening: {
        family: 'slide',
        defaultWidth: 1829,
        defaultHeight: 2032,
        defaultSillHeight: 0,
      },
    },
    {
      id: 'barn-door',
      category: 'opening',
      plan2D: { symbol: 'door-slide' },
      scene3D: { builder: 'door-frame', voidContour: 'rectangular', fill: 'door-leaf' },
      opening: {
        family: 'slide',
        defaultWidth: 965,
        defaultHeight: 2032,
        defaultSillHeight: 0,
      },
    },
    {
      id: 'bifold-door',
      category: 'opening',
      plan2D: { symbol: 'door-fold' },
      scene3D: { builder: 'door-frame', voidContour: 'rectangular', fill: 'door-leaf' },
      opening: {
        family: 'fold',
        defaultWidth: 813,
        defaultHeight: 2032,
        defaultSillHeight: 0,
      },
    },
    {
      id: 'pivot-door',
      category: 'opening',
      plan2D: { symbol: 'door-pivot' },
      scene3D: { builder: 'door-frame', voidContour: 'rectangular', fill: 'door-leaf' },
      opening: {
        family: 'pivot',
        defaultWidth: 914,
        defaultHeight: 2438,
        defaultSillHeight: 0,
      },
    },
    {
      id: 'cased-opening',
      category: 'opening',
      plan2D: { symbol: 'cased-opening' },
      scene3D: { builder: 'door-frame', voidContour: 'rectangular' },
      opening: {
        family: 'cased',
        defaultWidth: 914,
        defaultHeight: 2032,
        defaultSillHeight: 0,
      },
    },
    {
      id: 'double-hung-window',
      category: 'opening',
      plan2D: { symbol: 'window-fixed' },
      scene3D: { builder: 'window-frame', voidContour: 'rectangular', fill: 'window-sash-hung' },
      opening: {
        family: 'window-hung',
        defaultWidth: 900,
        defaultHeight: 1200,
        defaultSillHeight: 900,
      },
    },
    {
      // Differs from double-hung-window in sash operation: its upper sash is fixed
      // shut (`fixedSash: 'upper'`), where a double-hung window's sashes are both operable.
      // Symbol/3D void geometry is otherwise still identical for now; a later phase
      // can differentiate those without a schema change.
      id: 'single-hung-window',
      category: 'opening',
      plan2D: { symbol: 'window-fixed' },
      scene3D: { builder: 'window-frame', voidContour: 'rectangular', fill: 'window-sash-hung' },
      opening: {
        family: 'window-hung',
        fixedSash: 'upper',
        defaultWidth: 900,
        defaultHeight: 1200,
        defaultSillHeight: 900,
      },
    },
    {
      id: 'sliding-window',
      category: 'opening',
      plan2D: { symbol: 'window-fixed' },
      scene3D: { builder: 'window-frame', voidContour: 'rectangular', fill: 'window-sash' },
      opening: {
        family: 'window-slide',
        defaultWidth: 1200,
        defaultHeight: 900,
        defaultSillHeight: 1000,
      },
    },
    {
      id: 'picture-window',
      category: 'opening',
      plan2D: { symbol: 'window-fixed' },
      scene3D: { builder: 'window-frame', voidContour: 'rectangular', fill: 'window-sash' },
      opening: {
        family: 'window-fixed',
        defaultWidth: 1500,
        defaultHeight: 1500,
        defaultSillHeight: 600,
      },
    },
    ...crankWindowElementTypes,
    {
      id: 'transom-window',
      category: 'opening',
      plan2D: { symbol: 'window-fixed' },
      scene3D: { builder: 'window-frame', voidContour: 'rectangular', fill: 'window-sash' },
      opening: {
        family: 'window-fixed',
        defaultWidth: 900,
        defaultHeight: 400,
        defaultSillHeight: 2032,
      },
    },
    {
      id: 'sidelight-window',
      category: 'opening',
      plan2D: { symbol: 'window-fixed' },
      scene3D: { builder: 'window-frame', voidContour: 'rectangular', fill: 'window-sash' },
      opening: {
        family: 'window-fixed',
        defaultWidth: 300,
        defaultHeight: 2032,
        defaultSillHeight: 0,
      },
    },
    ...curvedOpeningElementTypes,
    gardenWindowElementType,
    {
      id: 'straight-stair',
      category: 'stair',
      plan2D: { symbol: 'stair-run' },
      scene3D: { builder: 'parametric-stair' },
    },
  ],
)
