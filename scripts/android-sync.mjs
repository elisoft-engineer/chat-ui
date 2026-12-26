import { spawnSync } from 'node:child_process'

const result = spawnSync(
  process.execPath,
  ['node_modules/@capacitor/cli/bin/capacitor', 'sync', 'android'],
  {
    stdio: 'inherit',
    env: { ...process.env, CAP_TELEMETRY_DISABLED: '1' },
  },
)

if (result.error) throw result.error
process.exitCode = result.status ?? 1
