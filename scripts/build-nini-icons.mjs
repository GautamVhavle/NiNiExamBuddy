// Generates NiNi's browser-tab and home-screen icons from a 36×36 pixel cat
// grid: public/favicon.svg (crisp vector tiles) plus PNG app icons encoded
// with Node's zlib only (no image dependencies). Run: `node scripts/build-nini-icons.mjs`.
import { deflateSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const GRID = 36

/** 40×40 hero cat (dark palette, idle face) cropped to x 2..37, y 1..36. */
const ICON_ROWS = [
  '....................................',
  '....................................',
  '....................................',
  '....................................',
  '....................................',
  '....................................',
  '........offo............offo........',
  '........offfo..........offfo........',
  '.......offffo..........offffo.......',
  '.......offpffo..oooo..offpffo.......',
  '.......offpffo.offffo.offpffo.......',
  '......offpppffoffffffoffpppffo......',
  '......offpppfffffddfffffpppffo......',
  '......offppppffffddffffppppffo......',
  '.....offfffffddffddffddfffffffo.....',
  '.....offfffffddffddffddfffffffo.....',
  '.....offffeeeffffffffffeeeffffo.....',
  '.....offfehheeffffffffeehhefffo.....',
  '.....offfehheeffffffffeehhefffo.....',
  '.....offfeeeeeffffffffeeeeefffo.....',
  '.....offfeiiieffffffffeiiiefffo.....',
  '.ssssoddffeeeffffffffffeeeffddossss.',
  '.....oddffffffffccccffffffffddo.....',
  '.....oddffffffccccccccffffffddo.....',
  '.....offbbfffccccnnccccfffbbffo.....',
  '.sss.offffffccccnnnnccccffffffo.sss.',
  '.....offfffccccccmmccccccfffffo.....',
  '.....offfffcccmccmmccmcccfffffo.....',
  '......offffccccmmccmmccccffffo......',
  '.......offfffccccccccccfffffo.......',
  '........ooffffffffffffffffoo........',
  '..........oooffffffffffooo..........',
  '....................................',
  '....................................',
  '....................................',
  '....................................',
]

const CAT_COLORS = {
  o: '#22122A',
  f: '#FF9C48',
  d: '#DB7B2E',
  c: '#FFEBD0',
  p: '#F27A95',
  b: '#FF9FB3',
  n: '#FF7591',
  s: '#FFEBD0',
  e: '#1B1120',
  h: '#FFFFFF',
  i: '#A4602F',
  m: '#3A2030',
  t: '#F58FA8',
  w: '#FFFFFF',
}

const TILE_FILL = '#2A2350'
const TILE_EDGE = '#463D7C'
const TILE_RADIUS = 0.24

/** Horizontal runs of the same colour → rects, so the SVG stays compact. */
function runs() {
  const out = []
  for (let y = 0; y < GRID; y += 1) {
    const row = ICON_ROWS[y] ?? ''
    let x = 0
    while (x < GRID) {
      const ch = row[x] ?? '.'
      let end = x + 1
      while (end < GRID && (row[end] ?? '.') === ch) end += 1
      const fill = CAT_COLORS[ch]
      if (fill) out.push({ x, y, w: end - x, fill })
      x = end
    }
  }
  return out
}

function buildSvg() {
  const cells = runs()
    .map((r) => `    <rect x="${r.x}" y="${r.y}" width="${r.w}" height="1" fill="${r.fill}"/>`)
    .join('\n')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${GRID} ${GRID}" shape-rendering="crispEdges" role="img" aria-label="NiNi the cat">
  <rect x="0.4" y="0.4" width="${GRID - 0.8}" height="${GRID - 0.8}" rx="${(GRID * TILE_RADIUS).toFixed(2)}" fill="${TILE_FILL}" stroke="${TILE_EDGE}" stroke-width="0.8"/>
${cells}
</svg>
`
}

function crc32(buffer) {
  let crc = 0xffffffff
  for (let i = 0; i < buffer.length; i += 1) {
    crc ^= buffer[i]
    for (let k = 0; k < 8; k += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([len, body, crc])
}

function encodePng(width, height, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function hexToRgb(hex) {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
}

/** Signed distance helper: inside a rounded square of side `size`? */
function insideRounded(px, py, size, radius) {
  const cx = Math.min(Math.max(px, radius), size - radius)
  const cy = Math.min(Math.max(py, radius), size - radius)
  return Math.hypot(px - cx, py - cy)
}

/**
 * Rasterises the icon tile. `rounded` clips to a rounded square (transparent
 * corners); otherwise the tile fills the full square (iOS masks it itself).
 */
function renderIcon(size, { rounded, cell, offset }) {
  const rgba = Buffer.alloc(size * size * 4)
  const tile = hexToRgb(TILE_FILL)
  const edge = hexToRgb(TILE_EDGE)
  const radius = rounded ? size * TILE_RADIUS : 0
  const border = rounded ? Math.max(2, Math.round(size / 128)) : 0
  const cellRgb = ICON_ROWS.map((row) => Array.from(row, (ch) => (CAT_COLORS[ch] ? hexToRgb(CAT_COLORS[ch]) : null)))

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = (y * size + x) * 4
      if (rounded) {
        const dist = insideRounded(x + 0.5, y + 0.5, size, radius)
        if (dist > radius) continue
        const rgb = dist > radius - border ? edge : tile
        rgba[index] = rgb[0]
        rgba[index + 1] = rgb[1]
        rgba[index + 2] = rgb[2]
        rgba[index + 3] = 255
      } else {
        rgba[index] = tile[0]
        rgba[index + 1] = tile[1]
        rgba[index + 2] = tile[2]
        rgba[index + 3] = 255
      }

      const gx = Math.floor((x - offset) / cell)
      const gy = Math.floor((y - offset) / cell)
      if (gx < 0 || gy < 0 || gx >= GRID || gy >= GRID) continue
      const rgb = cellRgb[gy]?.[gx]
      if (!rgb) continue
      rgba[index] = rgb[0]
      rgba[index + 1] = rgb[1]
      rgba[index + 2] = rgb[2]
      rgba[index + 3] = 255
    }
  }
  return rgba
}

const outputs = [
  { file: 'public/favicon.svg', data: buildSvg() },
  {
    file: 'public/assets/apple-touch-icon.png',
    data: encodePng(180, 180, renderIcon(180, { rounded: false, cell: 5, offset: 0 })),
  },
  {
    file: 'public/assets/icon-512.png',
    data: encodePng(512, 512, renderIcon(512, { rounded: true, cell: 14, offset: 4 })),
  },
]

for (const { file, data } of outputs) {
  const target = resolve(ROOT, file)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, data)
  console.log(`wrote ${file} (${Buffer.byteLength(data)} bytes)`)
}
