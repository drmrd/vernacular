import {
  LENGTH_TOLERANCE_MM,
  porchLevels,
  resolveGradeElevation,
  type Floor,
  type Porch,
  type Project,
} from '../../../core'

const HIDDEN_DECK =
  'The deck is at or below the ground, so the ground hides it. Lower the ground level in the Site settings.'

/** The sentence for a deck at or below the ground, or undefined for a deck that shows. */
export function hiddenDeckNotice(
  porch: Porch,
  floor: Floor,
  site: Project['site'],
): string | undefined {
  const { deckTop, grade } = porchLevels(porch, {
    floor,
    gradeElevation: resolveGradeElevation(site),
  })
  if (deckTop - grade > LENGTH_TOLERANCE_MM) return undefined
  return porch.steps.length > 0 ? `${HIDDEN_DECK} The steps have no risers.` : HIDDEN_DECK
}
