/** Whether the modifier held now asks for the raw point instead of the snapped one. */
export function snapBypassed(input: { readonly altKey: boolean }): boolean {
  return input.altKey
}
