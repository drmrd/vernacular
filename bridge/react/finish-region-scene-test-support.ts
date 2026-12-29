import { addFinishRegion, colorFromHex, solidTreatment } from '../../core'
import { bandPart } from '../../core/scene/finish-region-covers-test-support'
import type { EditorSession } from '../../session'

export const BAND_HEX = '#3344bb'
export const BAND_PAINT = solidTreatment(colorFromHex(BAND_HEX), 'matte')
export const REGION_ID = 'wainscot'

/** Adds a wainscot of 900 mm to the first room of the session. */
export function addWainscot(session: EditorSession): void {
  const room = session.getSceneGraph().rooms[0]!
  const region = { id: REGION_ID, parts: [bandPart()], target: { kind: 'room' as const, room } }
  session.dispatch(addFinishRegion(region, BAND_PAINT))
}
