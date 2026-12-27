import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// The workflows are read as text: no YAML parser is a direct dependency.

const PUBLISH = 'node scripts/release/publish-release.mjs'
const REHEARSE = `${PUBLISH} --rehearse "$PULL_REQUEST"`
const PREVIEW = 'node scripts/release/preview-release-notes.mjs'
const GH_TOKEN_LINE = /^ {10}GH_TOKEN: \$\{\{ github\.token \}\}$/m

const repositoryText = (path) => readFileSync(resolve(import.meta.dirname, '../..', path), 'utf8')

/** A workflow without its comment lines, so that a comment satisfies no assertion. */
const workflowText = (name) => repositoryText(`.github/workflows/${name}`).replace(/^ *#.*\n/gm, '')

/** The text of one job, or nothing. A job starts at a line with two spaces of indent. */
function jobText(workflow, id) {
  const jobs = workflow.slice(workflow.indexOf('\njobs:\n')).split(/^(?= {2}\S)/m)
  return jobs.find((job) => job.startsWith(`  ${id}:\n`)) ?? ''
}

/** The steps of a job. A step starts at a list item with six spaces of indent. */
const stepsOf = (job) => job.split(/^(?= {6}- )/m).slice(1)

const runCommands = (text) => [...text.matchAll(/^ *(?:- )?run: (.*)$/gm)].map((match) => match[1])

const stepThatRuns = (job, command) =>
  stepsOf(job).find((step) => runCommands(step).includes(command)) ?? ''

describe('the release workflow', () => {
  const workflow = workflowText('release-please.yml')
  const publish = jobText(workflow, 'publish')

  it('runs release-please on a push only, after publishing, and leaves the release to it', () => {
    const releasePlease = jobText(workflow, 'release-please')

    expect(releasePlease).toMatch(/^ {4}needs: publish$/m)
    expect(releasePlease).toMatch(/^ {4}if: github\.event_name == 'push'$/m)
    expect(releasePlease).toMatch(/^ {10}skip-github-release: true$/m)
  })

  it('publishes from the whole history on a push, and only rehearses when started by hand', () => {
    const checkout = stepsOf(publish).find((step) => step.includes('uses: actions/checkout@'))
    const publishStep = stepThatRuns(publish, PUBLISH)
    const rehearsalStep = stepThatRuns(publish, REHEARSE)

    expect(runCommands(workflow)).toEqual([PUBLISH, REHEARSE])
    expect(publish).not.toMatch(/^ {4}if:/m)
    expect(checkout).toMatch(/^ {10}fetch-depth: 0$/m)
    expect(publishStep).toMatch(/^ {8}if: github\.event_name == 'push'$/m)
    expect(publishStep).toMatch(GH_TOKEN_LINE)
    expect(rehearsalStep).toMatch(/^ {8}if: github\.event_name == 'workflow_dispatch'$/m)
    expect(rehearsalStep).toMatch(GH_TOKEN_LINE)
  })

  it('hands the pull request number to the rehearsal through the environment', () => {
    const rehearsalStep = stepThatRuns(publish, REHEARSE)

    expect(workflow).toMatch(/^ {2}workflow_dispatch:\n {4}inputs:\n {6}pull-request:$/m)
    expect(rehearsalStep).toMatch(/^ {10}PULL_REQUEST: \$\{\{ inputs\.pull-request \}\}$/m)
    expect(runCommands(workflow).join('\n')).not.toContain('inputs.')
  })

  it('queues publish runs apart from rehearsals, and cancels neither', () => {
    expect(publish).toMatch(/^ {4}concurrency:$/m)
    expect(publish).toMatch(/^ {6}group: .*\$\{\{ github\.event_name \}\}/m)
    expect(publish).toMatch(/^ {6}cancel-in-progress: false$/m)
  })
})

describe('the preview of the release notes', () => {
  it('is the last step of the policy job, and runs for a release pull request only', () => {
    const lastStep = stepsOf(jobText(workflowText('ci.yml'), 'policy')).at(-1)

    expect(runCommands(lastStep)).toEqual([PREVIEW])
    expect(lastStep).toMatch(/^ {8}if: startsWith\(github\.head_ref, 'release-please--'\)$/m)
  })

  it('runs on a computer with pnpm release:notes', () => {
    const { scripts } = JSON.parse(repositoryText('package.json'))

    expect(scripts['release:notes']).toBe(PREVIEW)
  })
})
