import type { ViewStyle } from '../../core'
import { useEnvironmentSession } from './environment-session-context'
import { ToolbarButton } from './toolbar-button'

const VIEW_STYLE_CHOICES: ReadonlyArray<{ label: string; style: ViewStyle }> = [
  { label: 'Daylight', style: 'daylight' },
  { label: 'Drafting', style: 'drafting' },
]

/**
 * The 3D toolbar's switch between the daylight and drafting looks. It writes the style through
 * the environment session, so the Environment panel and the scene follow; the observation time,
 * cloud cover, and color check stay as they were.
 */
export function ViewStyleControl() {
  const { environment, setEnvironment } = useEnvironmentSession()
  return (
    <div
      role="group"
      aria-label="View style"
      className="scene-nav-toolbar__display scene-nav-toolbar__secondary"
    >
      {VIEW_STYLE_CHOICES.map(({ label, style }) => (
        <ToolbarButton
          key={style}
          label={label}
          pressed={environment.style === style}
          onActivate={() => {
            if (environment.style !== style) setEnvironment({ ...environment, style })
          }}
        />
      ))}
    </div>
  )
}
