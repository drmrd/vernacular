import { roofEdgeFacing, type Roof } from '../../../core'

interface RoofGableNoticesProps {
  roof: Roof
  edgeIds: readonly string[]
  northBearing: number | undefined
}

export function RoofGableNotices({ roof, edgeIds, northBearing }: RoofGableNoticesProps) {
  return (
    <>
      {edgeIds.map((edgeId) => {
        const side = roofEdgeFacing(roof, edgeId, northBearing)
        return side === undefined ? null : (
          <p key={edgeId} role="status">
            The {side} gable-end wall shows above the roof it should end at.
          </p>
        )
      })}
    </>
  )
}
