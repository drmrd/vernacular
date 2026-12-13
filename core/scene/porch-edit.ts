import { isPorchPaintKey } from '../paint/porch-paint-keys'
import { floorOutlineEdit } from './floor-outline-edit'

/** Removing and moving porches, which each floor stores. */
export const porchEdit = floorOutlineEdit('porches', isPorchPaintKey)
