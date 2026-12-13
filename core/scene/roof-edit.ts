import { isRoofPaintKey } from '../paint/roof-paint-keys'
import { floorOutlineEdit } from './floor-outline-edit'

/** Removing and moving roofs, which each floor stores. */
export const roofEdit = floorOutlineEdit('roofs', isRoofPaintKey)
