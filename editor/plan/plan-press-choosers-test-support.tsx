// Test-only support: what the library panel and the opening chooser do when a user picks what to
// place, and a button that is neither, for the focus.
import { libraryItem } from '../library/library-test-support'
import { useFurniturePlacement } from './furniture-placement-context'
import { useOpeningTool } from './opening-tool-context'

export function PlanPressChoosers() {
  const { armItem } = useFurniturePlacement()
  const { setPlacementType } = useOpeningTool()
  return (
    <>
      <button type="button" onClick={() => armItem(libraryItem())}>
        Arm a chair
      </button>
      <button type="button" onClick={() => setPlacementType('double-hung-window')}>
        Arm a window
      </button>
      <button type="button">Elsewhere</button>
    </>
  )
}
