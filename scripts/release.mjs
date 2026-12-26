import { copyFile, mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
const [command, tag] = process.argv.slice(2)

const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-preview\.([1-9]\d*))?$/.exec(version)
if (!match) {
  throw new Error('Use X.Y.Z or X.Y.Z-preview.N for the release version.')
}

const [, majorText, minorText, patchText, previewText] = match
const [major, minor, patch] = [majorText, minorText, patchText].map(Number)
const stage = previewText === undefined ? 99 : Number(previewText)
const androidVersionCode = major * 100_000_000 + minor * 100_000 + patch * 100 + stage
if (
  major > 255 ||
  minor > 255 ||
  patch > 999 ||
  stage > 99 ||
  (previewText !== undefined && stage > 98) ||
  androidVersionCode > 2_100_000_000
) {
  throw new Error('Version exceeds the supported installer or Android version range.')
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
