import { copyFile, mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
const [command, tag] = process.argv.slice(2)

if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
  throw new Error('Release versions must use the X.Y.Z format.')
}

const [major, minor, patch] = version.split('.').map(Number)
if (minor > 999 || patch > 999 || major * 1_000_000 + minor * 1_000 + patch + 1 > 2_100_000_000) {
  throw new Error('Release version exceeds the Android version code range.')
}

if (command === 'check') {
  if (tag !== `v${version}`) {
    throw new Error(`Tag ${tag ?? '(missing)'} must match package version v${version}.`)
  }
  console.log(`Release tag ${tag} matches package version.`)
} else if (command === 'android') {
  await mkdir('release', { recursive: true })
  const output = join('release', `chat-ui-${version}-android-unsigned.apk`)
  await copyFile('android/app/build/outputs/apk/release/app-release-unsigned.apk', output)
  console.log(`Prepared ${output}`)
} else {
  throw new Error('Usage: node scripts/release.mjs check <tag> | android')
}
