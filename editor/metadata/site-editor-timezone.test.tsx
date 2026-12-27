import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { EditorSessionProvider, type EditorSession } from '../../bridge'
import { useProjectSite } from '../../bridge/react/use-project-site'
import { createEmptyProject, setSiteTimezone, type Site } from '../../core'
import { createEditorSession } from '../../session/testing'
import { SiteEditor } from './site-editor'

afterEach(cleanup)

const SENTENCE = 'The timezone must be a name such as America/New_York or Europe/London'
const NEW_YORK: Site = { timezone: 'America/New_York' }

function LiveSite({ session }: { session: EditorSession }) {
  const site = useProjectSite()
  return (
    <SiteEditor
      units="metric"
      site={site ?? {}}
      dispatch={(command) => session.dispatch(command)}
    />
  )
}

function renderLiveSite(site?: Site) {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  if (site !== undefined) project.site = site
  const session = createEditorSession(project)
  const user = userEvent.setup()
  render(
    <EditorSessionProvider session={session}>
      <LiveSite session={session} />
    </EditorSessionProvider>,
  )
  const field = screen.getByLabelText<HTMLInputElement>('Timezone')
  return { session, user, field }
}

function expectRefused(field: HTMLInputElement, text: string) {
  expect(field).toHaveValue(text)
  expect(field).toHaveAttribute('aria-invalid', 'true')
  expect(field).toHaveAccessibleDescription(SENTENCE)
}

function expectAccepted(field: HTMLInputElement, text: string) {
  expect(field).toHaveValue(text)
  expect(field).not.toHaveAttribute('aria-invalid')
  expect(field).not.toHaveAccessibleDescription()
}

describe('a timezone that no computer knows, typed in the Site panel', () => {
  it('stays in its field with a sentence at Enter until a known name replaces it', async () => {
    const { session, user, field } = renderLiveSite(NEW_YORK)

    await user.clear(field)
    await user.type(field, 'Eastern{Enter}')
    expectRefused(field, 'Eastern')
    expect(session.getProject().site?.timezone).toBe('America/New_York')

    await user.clear(field)
    await user.type(field, 'Europe/London{Enter}')

    expectAccepted(field, 'Europe/London')
    expect(session.getProject().site?.timezone).toBe('Europe/London')
  })

  it('is refused at Tab as at Enter, and Escape gives the stored name back', async () => {
    const { session, user, field } = renderLiveSite(NEW_YORK)

    await user.clear(field)
    await user.type(field, 'Eastern')
    await user.tab()
    expectRefused(field, 'Eastern')
    expect(session.getProject().site?.timezone).toBe('America/New_York')

    await user.click(field)
    await user.keyboard('{Escape}')

    expectAccepted(field, 'America/New_York')
  })

  it('stays in its field while the stored timezone changes elsewhere, until Escape', async () => {
    const { session, user, field } = renderLiveSite(NEW_YORK)
    await user.clear(field)
    await user.type(field, 'Eastern{Enter}')

    act(() => {
      session.dispatch(setSiteTimezone('Europe/Paris'))
    })
    expectRefused(field, 'Eastern')

    await user.click(field)
    await user.keyboard('{Escape}')

    expectAccepted(field, 'Europe/Paris')
  })
})

describe('a new timezone typed with spaces around it', () => {
  it('shows without them once it is stored, and an undo then shows the old name', async () => {
    const { session, user, field } = renderLiveSite(NEW_YORK)

    await user.clear(field)
    await user.type(field, ' Europe/London {Enter}')
    expectAccepted(field, 'Europe/London')
    expect(session.getProject().site?.timezone).toBe('Europe/London')

    act(() => {
      session.undo()
    })

    expectAccepted(field, 'America/New_York')
  })
})

describe('an emptied timezone field', () => {
  it('removes the timezone from the project', async () => {
    const { session, user, field } = renderLiveSite(NEW_YORK)

    await user.clear(field)
    await user.keyboard('{Enter}')

    expect(session.getProject().site).not.toHaveProperty('timezone')
    expectAccepted(field, '')
  })

  it('shows nothing after spaces are typed on a site with no timezone', async () => {
    const { session, user, field } = renderLiveSite()

    await user.type(field, '  {Enter}')

    expectAccepted(field, '')
    expect(session.getProject().site).toBeUndefined()
    expect(session.canUndo()).toBe(false)
  })
})

describe('a timezone field that holds the stored name', () => {
  it('leaves an unknown stored name with no sentence when it is not edited', async () => {
    const { session, user, field } = renderLiveSite({ timezone: 'Eastern' })

    await user.click(field)
    await user.keyboard('{Enter}')
    await user.tab()

    expectAccepted(field, 'Eastern')
    expect(session.canUndo()).toBe(false)
  })

  it('drops a space typed after the name, with no undo step', async () => {
    const { session, user, field } = renderLiveSite(NEW_YORK)

    await user.type(field, ' {Enter}')

    expectAccepted(field, 'America/New_York')
    expect(session.getProject().site?.timezone).toBe('America/New_York')
    expect(session.canUndo()).toBe(false)
  })
})
