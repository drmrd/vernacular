import { sampleBowBay } from '../../core/bay/bay-test-support'
import { bayHouseProjectBytes } from './canted-bay-sample'

/** The bytes of `vernacular.json` for an invented one-story house with a bow window on its south wall. */
export function bowWindowProjectBytes(): number[] {
  return bayHouseProjectBytes('Bow window house', sampleBowBay({ side: 'negative' }))
}
