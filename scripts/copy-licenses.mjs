import { copyFile, cp, mkdir } from 'node:fs/promises'

await mkdir('dist/licenses', { recursive: true })
await copyFile('LICENSE', 'dist/licenses/LICENSE')
await cp('src/assets/provider-marks', 'dist/licenses/provider-marks', { recursive: true })
