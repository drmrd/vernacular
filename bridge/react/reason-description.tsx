interface ReasonDescriptionProps {
  id: string
  reason: string | undefined
}

/**
 * The hidden description a control points at with `aria-describedby`: the reason an unavailable
 * control is unavailable, or what a working control does when its name does not say. It renders
 * nothing when there is no text, so an empty text gives no description.
 */
export function ReasonDescription({ id, reason }: ReasonDescriptionProps) {
  return reason ? (
    <span hidden id={id}>
      {reason}
    </span>
  ) : null
}
