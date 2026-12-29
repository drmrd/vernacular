import { sampleBowBay } from '../../core/bay/bay-test-support'
import { bayHouseProjectBytes } from './canted-bay-sample'

/** The bow window on the south wall of `bowWindowProjectBytes`. */
export const BOW_WINDOW_BAY = sampleBowBay({ side: 'negative' })

/** The bytes of `vernacular.json` for an invented one-story house with a bow window on its south wall. */
export function bowWindowProjectBytes(): number[] {
  return bayHouseProjectBytes('Bow window house', BOW_WINDOW_BAY)
}
