import type { ComponentPropsWithRef, ReactNode } from 'react'
import './button.css'

export type ButtonVariant = 'primary' | 'neutral' | 'destructive'

export interface ButtonProps extends ComponentPropsWithRef<'button'> {
  variant?: ButtonVariant
  children: ReactNode
}

export function Button({
  variant = 'neutral',
  type = 'button',
  className,
  children,
  ...rest
}: ButtonProps) {
  const classes = ['ds-button', `ds-button--${variant}`, className].filter(Boolean).join(' ')
  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  )
}
