// Original pixel-art backdrop scenes for the landing page. Pure SVG, no
// external art: crisp pixel blocks in the Rough Copy palette, drawn to sit
// behind product windows and cards (decorative only).
import { useId } from 'react'
import type { CSSProperties } from 'react'

type SceneProps = { className?: string }

const SCENE_WIDTH = 1200
const CLOUD_ART_WIDTH = 152
const CLOUD_EDGE_MARGIN = 28

type PixelCloudProps = {
  x: number
  y: number
  scale?: number
  body?: string
  shade?: string
  rim?: string
  /** Seconds for one full left-to-right pass. Omit to keep the cloud still. */
  duration?: number
  opacity?: number
}

function PixelCloud({
  x,
  y,
  scale = 1,
  body = '#ffffff',
  shade = '#d7ecff',
  rim = '#ffd0e1',
  duration,
  opacity,
}: PixelCloudProps) {
  const width = CLOUD_ART_WIDTH * scale
  const distance = SCENE_WIDTH + width + CLOUD_EDGE_MARGIN * 2
  const offset = x + width + CLOUD_EDGE_MARGIN
  const cloud = (
    <g transform={`translate(${x} ${y}) scale(${scale})`} shapeRendering="crispEdges">
      <rect x="0" y="40" width="152" height="8" fill={rim} opacity="0.9" />
      <rect x="16" y="0" width="64" height="8" fill={body} />
      <rect x="8" y="8" width="80" height="8" fill={body} />
      <rect x="24" y="16" width="64" height="8" fill={body} />
      <rect x="0" y="24" width="152" height="16" fill={body} />
      <rect x="16" y="40" width="136" height="8" fill={shade} />
      <rect x="128" y="24" width="24" height="16" fill={body} />
    </g>
  )
  if (duration === undefined) return cloud
  const style = {
    '--ld-cloud-from': `${-offset}px`,
    '--ld-cloud-to': `${SCENE_WIDTH - x + CLOUD_EDGE_MARGIN}px`,
    animationDuration: `${duration}s`,
    // Negative delay starts the loop with the cloud at its designed x, so the
    // first painted frame matches the original static composition.
    animationDelay: `${-(offset / distance) * duration}s`,
    ...(opacity !== undefined ? { opacity } : {}),
  } as CSSProperties
  return (
    <g className="ld-cloud" style={style}>
      {cloud}
    </g>
  )
}

function PixelStar({
  x,
  y,
  size = 6,
  color = '#ffe37a',
  delay = false,
}: {
  x: number
  y: number
  size?: number
  color?: string
  delay?: boolean
}) {
  return (
    <g
      className={delay ? 'ld-float ld-float-slow' : 'ld-float'}
      transform={`translate(${x} ${y})`}
      shapeRendering="crispEdges"
    >
      <rect x={size} y="0" width={size} height={size} fill={color} />
      <rect x="0" y={size} width={size * 3} height={size} fill={color} />
      <rect x={size} y={size * 2} width={size} height={size} fill={color} />
    </g>
  )
}

/** Bright study-day sky: pixel sun, clouds and a tiny hill line. */
export function LandingDayScene({ className }: SceneProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 700"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      focusable="false"
    >
      <PixelCloud x={44} y={82} scale={1.15} duration={60} />
      <PixelCloud
        x={892}
        y={44}
        scale={0.72}
        body="#fff8df"
        shade="#ffe2a6"
        rim="#ffd0e1"
        duration={82}
      />
      <PixelCloud
        x={470}
        y={152}
        scale={0.48}
        body="#f7fcff"
        shade="#d9efff"
        rim="#ffe2ee"
        duration={112}
        opacity={0.85}
      />
      <g transform="translate(1022 128)" shapeRendering="crispEdges">
        <rect x="48" y="0" width="32" height="8" fill="#ffe37a" />
        <rect x="32" y="8" width="64" height="8" fill="#ffe37a" />
        <rect x="16" y="16" width="96" height="8" fill="#ffe37a" />
        <rect x="8" y="24" width="112" height="8" fill="#ffe37a" />
        <rect x="0" y="32" width="128" height="64" fill="#ffe37a" />
        <rect x="8" y="96" width="112" height="8" fill="#ffe37a" />
        <rect x="16" y="104" width="96" height="8" fill="#ffe37a" />
        <rect x="32" y="112" width="64" height="8" fill="#ffe37a" />
        <rect x="48" y="120" width="32" height="8" fill="#ffe37a" />
        <rect x="24" y="40" width="80" height="8" fill="#fff3b5" opacity="0.8" />
        <rect x="16" y="48" width="96" height="48" fill="#fff3b5" opacity="0.45" />
      </g>
      <PixelStar x={236} y={186} size={5} color="#fff6c9" delay />
      <PixelStar x={858} y={214} size={4} color="#ffffff" />
      <PixelStar x={1120} y={322} size={5} color="#fff6c9" delay />
      <PixelStar x={72} y={296} size={4} color="#ffffff" />

      {/* pixel hill line and grass blocks along the bottom */}
      <g shapeRendering="crispEdges">
        <rect x="0" y="636" width="1200" height="64" fill="#a9e6c4" />
        <rect x="0" y="652" width="1200" height="48" fill="#89dcaa" />
        <rect x="0" y="676" width="1200" height="24" fill="#6fd197" />
        <rect x="56" y="612" width="72" height="24" fill="#a9e6c4" />
        <rect x="112" y="596" width="56" height="40" fill="#a9e6c4" />
        <rect x="168" y="612" width="96" height="24" fill="#a9e6c4" />
        <rect x="896" y="612" width="88" height="24" fill="#a9e6c4" />
        <rect x="968" y="596" width="72" height="40" fill="#a9e6c4" />
        <rect x="1040" y="612" width="104" height="24" fill="#a9e6c4" />
        <rect x="432" y="628" width="56" height="16" fill="#c6f1d7" />
        <rect x="744" y="628" width="72" height="16" fill="#c6f1d7" />
        {/* tiny pixel flowers */}
        <rect x="212" y="648" width="8" height="8" fill="#fff" />
        <rect x="204" y="656" width="24" height="8" fill="#fff" />
        <rect x="212" y="664" width="8" height="8" fill="#ffe37a" />
        <rect x="1010" y="650" width="8" height="8" fill="#ffb3ca" />
        <rect x="1002" y="658" width="24" height="8" fill="#ffb3ca" />
        <rect x="1010" y="666" width="8" height="8" fill="#fff" />
        <rect x="640" y="664" width="16" height="8" fill="#fff3b5" />
      </g>
    </svg>
  )
}

/** Standalone pixel crescent moon for places where the dusk scene is cropped. */
export function DuskMoon({ className }: SceneProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 92 80"
      className={className}
      shapeRendering="crispEdges"
      focusable="false"
    >
      <rect x="40" y="0" width="48" height="8" fill="#ffe37a" />
      <rect x="24" y="8" width="48" height="8" fill="#ffe37a" />
      <rect x="16" y="16" width="40" height="8" fill="#ffe37a" />
      <rect x="8" y="24" width="32" height="8" fill="#ffe37a" />
      <rect x="0" y="32" width="24" height="16" fill="#ffe37a" />
      <rect x="8" y="48" width="24" height="8" fill="#ffe37a" />
      <rect x="16" y="56" width="32" height="8" fill="#ffe37a" />
      <rect x="24" y="64" width="40" height="8" fill="#ffe37a" />
      <rect x="40" y="72" width="48" height="8" fill="#ffe37a" />
      <rect x="60" y="16" width="32" height="8" fill="#ffe37a" />
      <rect x="48" y="24" width="40" height="16" fill="#ffe37a" />
      <rect x="48" y="40" width="40" height="16" fill="#ffe37a" />
      <rect x="56" y="56" width="32" height="8" fill="#ffe37a" />
    </svg>
  )
}

/** Twilight sky for teacher cards and the closing CTA: moon, stars and soft clouds. */
export function LandingDuskScene({
  className,
  moon = true,
}: SceneProps & { moon?: boolean }) {
  // Clouds stay bold at the sides and soften while drifting through the
  // centred copy column so white text stays readable.
  const maskId = `ld-dusk-cloud-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 700"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      focusable="false"
    >
      <defs>
        <linearGradient id={`${maskId}-grad`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.2" stopColor="#fff" />
          <stop offset="0.37" stopColor="#fff" stopOpacity="0.36" />
          <stop offset="0.63" stopColor="#fff" stopOpacity="0.36" />
          <stop offset="0.8" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" />
        </linearGradient>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="380" width="1200" height="180">
          <rect x="0" y="380" width="1200" height="180" fill={`url(#${maskId}-grad)`} />
        </mask>
      </defs>
      <PixelStar x={118} y={92} size={6} color="#ffe37a" />
      <PixelStar x={246} y={168} size={4} color="#ffffff" delay />
      <PixelStar x={382} y={72} size={5} color="#ffb3ca" delay />
      <PixelStar x={512} y={144} size={4} color="#ffe37a" />
      <PixelStar x={690} y={64} size={5} color="#ffffff" delay />
      <PixelStar x={814} y={146} size={6} color="#ffe37a" />
      <PixelStar x={936} y={78} size={4} color="#ffffff" />
      <PixelStar x={1120} y={210} size={5} color="#ffb3ca" delay />
      <PixelStar x={56} y={286} size={4} color="#ffffff" delay />
      <PixelStar x={620} y={220} size={4} color="#ffe37a" />
      <PixelStar x={1056} y={336} size={4} color="#ffe37a" />

      {/* pixel crescent moon, kept inside the safe area so narrow "slice" crops don't clip it */}
      {moon ? (
        <g transform="translate(896 58)" shapeRendering="crispEdges">
          <rect x="40" y="0" width="48" height="8" fill="#ffe37a" />
          <rect x="24" y="8" width="48" height="8" fill="#ffe37a" />
          <rect x="16" y="16" width="40" height="8" fill="#ffe37a" />
          <rect x="8" y="24" width="32" height="8" fill="#ffe37a" />
          <rect x="0" y="32" width="24" height="16" fill="#ffe37a" />
          <rect x="8" y="48" width="24" height="8" fill="#ffe37a" />
          <rect x="16" y="56" width="32" height="8" fill="#ffe37a" />
          <rect x="24" y="64" width="40" height="8" fill="#ffe37a" />
          <rect x="40" y="72" width="48" height="8" fill="#ffe37a" />
          <rect x="60" y="16" width="32" height="8" fill="#ffe37a" />
          <rect x="48" y="24" width="40" height="16" fill="#ffe37a" />
          <rect x="48" y="40" width="40" height="16" fill="#ffe37a" />
          <rect x="56" y="56" width="32" height="8" fill="#ffe37a" />
        </g>
      ) : null}

      <g mask={`url(#${maskId})`}>
        <PixelCloud
          x={60}
          y={414}
          scale={1.4}
          body="#e5d8ff"
          shade="#c7b1f4"
          rim="#ffb3ca"
          duration={84}
        />
        <PixelCloud
          x={866}
          y={438}
          scale={1.15}
          body="#ffd9ea"
          shade="#f3b3d1"
          rim="#ffd8a8"
          duration={100}
        />
      </g>
      {/* dark pixel hill line */}
      <g shapeRendering="crispEdges">
        <rect x="0" y="604" width="1200" height="96" fill="#2a2474" />
        <rect x="0" y="628" width="1200" height="72" fill="#1e1a5c" />
        <rect x="0" y="662" width="1200" height="38" fill="#151246" />
        <rect x="64" y="584" width="96" height="24" fill="#2a2474" />
        <rect x="124" y="568" width="72" height="40" fill="#2a2474" />
        <rect x="864" y="580" width="110" height="28" fill="#2a2474" />
        <rect x="934" y="564" width="88" height="44" fill="#2a2474" />
        <rect x="1006" y="584" width="84" height="24" fill="#2a2474" />
        <rect x="388" y="590" width="80" height="28" fill="#3a3390" />
        <rect x="710" y="594" width="116" height="24" fill="#3a3390" />
      </g>
    </svg>
  )
}
