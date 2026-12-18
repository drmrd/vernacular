/**
 * The option a segmented control reports as chosen, or undefined when the value names no option
 * or names the option that is already current.
 */
export function changedChoice<Value extends string>(
  options: readonly { value: Value }[],
  value: string,
  current: Value,
): Value | undefined {
  const chosen = options.find((option) => option.value === value)?.value
  return chosen === current ? undefined : chosen
}
