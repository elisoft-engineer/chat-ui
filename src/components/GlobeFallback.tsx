import { useId, useMemo } from 'react'
import type { ColorTheme, VisualQuality } from '../types'
import { useDarkTheme } from '../useDarkTheme'

interface GlobeFallbackProps {
  quality: VisualQuality
  theme: ColorTheme
}

export default function GlobeFallback({ quality, theme }: GlobeFallbackProps) {
  const gradientId = `globe-dot-${useId().replace(/:/g, '')}`
  const count = quality === 'low' ? 64 : quality === 'high' ? 150 : 112
  const dots = useMemo(() => {
    const result: Array<{ x: number; y: number; radius: number; opacity: number }> = []
    const goldenAngle = Math.PI * (3 - Math.sqrt(5))
    const yaw = -0.7
    for (let index = 0; index < count; index += 1) {
      const vertical = 1 - (index / (count - 1)) * 2
      const circleRadius = Math.sqrt(1 - vertical * vertical)
      const angle = goldenAngle * index
      const x = Math.cos(angle) * circleRadius
      const z = Math.sin(angle) * circleRadius
      const turnedX = x * Math.cos(yaw) + z * Math.sin(yaw)
      const depth = -x * Math.sin(yaw) + z * Math.cos(yaw)
      if (depth < -0.04) continue
      const front = Math.max(0, (depth + 1) / 2)
      result.push({
        x: 120 + turnedX * 79,
        y: 108 - vertical * 79,
        radius: 2.55 + front * 0.8,
        opacity: Math.min(1, 0.82 + front * 0.18),
      })
    }
    return result
  }, [count])
  const dark = useDarkTheme(theme)
  const rim = dark ? '#55574c' : '#c8c4b8'

  return (
    <svg
      className="static-globe"
      viewBox="0 0 240 216"
      role="img"
      aria-label="A globe made from plotted points"
    >
      <defs>
        <radialGradient id={gradientId} cx="30%" cy="24%" r="78%">
          <stop offset="0%" stopColor={dark ? '#ffe6cc' : '#ffd0a0'} />
          <stop offset="35%" stopColor={dark ? '#ffc19b' : '#e76c43'} />
          <stop offset="72%" stopColor={dark ? '#d78161' : '#b83e25'} />
          <stop offset="100%" stopColor={dark ? '#98543e' : '#80301f'} />
        </radialGradient>
      </defs>
      <circle
        cx="120"
        cy="108"
        r="80"
        fill="none"
        stroke={rim}
        strokeOpacity=".11"
        strokeWidth=".8"
      />
      {dots.map((dot, index) => (
        <circle
          key={index}
          cx={dot.x}
          cy={dot.y}
          r={dot.radius}
          fill={`url(#${gradientId})`}
          fillOpacity={dot.opacity}
        />
      ))}
    </svg>
  )
}
