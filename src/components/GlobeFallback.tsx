import { useMemo } from 'react'
import type { ColorTheme, VisualQuality } from '../types'

interface GlobeFallbackProps {
  quality: VisualQuality
  theme: ColorTheme
}

export default function GlobeFallback({ quality, theme }: GlobeFallbackProps) {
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
  const dark =
    theme === 'dark' ||
    (theme === 'system' && !window.matchMedia('(prefers-color-scheme: light)').matches)
  const ink = dark ? '#ffc19b' : '#b43d23'
  const rim = dark ? '#55574c' : '#c8c4b8'

  return (
    <svg
      className="static-globe"
      viewBox="0 0 240 216"
      role="img"
      aria-label="A globe made from plotted points"
    >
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
          fill={ink}
          fillOpacity={dot.opacity}
        />
      ))}
    </svg>
  )
}
