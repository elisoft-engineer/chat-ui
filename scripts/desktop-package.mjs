import { execFileSync, spawn } from 'node:child_process'

const target = process.argv[2]
if (target !== 'linux' && target !== 'win') {
  throw new Error('Choose linux or win.')
}

function projectHomepage() {
  if (process.env.CHAT_UI_HOMEPAGE) return process.env.CHAT_UI_HOMEPAGE
  if (process.env.GITHUB_REPOSITORY) {
    return `${process.env.GITHUB_SERVER_URL || 'https://github.com'}/${process.env.GITHUB_REPOSITORY}`
  }
  try {
    const remote = execFileSync('git', ['remote', 'get-url', 'origin'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
    const ssh = remote.match(/^git@([^:]+):(.+?)(?:\.git)?$/)
    if (ssh) return `https://${ssh[1]}/${ssh[2]}`
    const url = new URL(remote)
    if (url.protocol === 'https:' || url.protocol === 'ssh:') {
      return `https://${url.host}${url.pathname.replace(/\.git$/, '')}`
    }
  } catch {
    // A source archive may not have a Git remote.
  }
  return ''
}

const homepage = projectHomepage()
if (target === 'linux' && !homepage) {
  throw new Error(
    'Set CHAT_UI_HOMEPAGE to the project URL or configure the origin remote for Debian builds.',
  )
}

const args = [
  'node_modules/electron-builder/cli.js',
  target === 'linux' ? '--linux' : '--win',
  target === 'linux' ? 'deb' : 'msi',
  '--x64',
  '--publish',
  'never',
]
if (homepage) args.push(`--config.extraMetadata.homepage=${homepage}`)
const builder = spawn(process.execPath, args, { stdio: 'inherit' })
builder.on('error', (error) => {
  console.error(error.message)
  process.exitCode = 1
})
builder.on('exit', (code) => {
  process.exitCode = code ?? 1
})
