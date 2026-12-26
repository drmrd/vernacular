import type { PorchCheekWalls } from '../model/porch'
import { checkNumber } from '../model/require-rule'

export function checkCheekWalls(cheekWalls: PorchCheekWalls): void {
  checkNumber(cheekWalls.height, (height) => height >= 0, {
    rule: 'porch/cheek-wall-height',
    message: 'The cheek wall height must be 0 or more',
  })
  checkNumber(cheekWalls.thickness, (thickness) => thickness > 0, {
    rule: 'porch/cheek-wall-thickness',
    message: 'The cheek wall thickness must be above 0',
  })
}
