// src/features/study/image.ts — client-side photo compression for chat attachments (Task 6.1).
// Photos become a JPEG data URL (max edge 1600 px, ≤ 1.5 MB, quality ≈ 0.82) before
// they enter a `file` UI message part. HEIC / undecodable photos fail with a typed
// Hinglish error the composer renders on the attachment chip.
import type { Options } from 'browser-image-compression'
import compressionLibUrl from 'browser-image-compression/dist/browser-image-compression.js?url'
import { LIMITS } from '@shared/limits'
import { copy } from '@/copy'

export type CompressedImage = {
  dataUrl: string
  mediaType: 'image/jpeg'
  bytes: number
  name: string
}

export type ImageAttachErrorCode = 'unsupported' | 'heic' | 'unreadable' | 'too-large'

/** Typed compression failure carrying a user-safe Hinglish message. */
export class ImageAttachError extends Error {
  readonly code: ImageAttachErrorCode

  constructor(code: ImageAttachErrorCode, message: string) {
    super(message)
    this.name = 'ImageAttachError'
    this.code = code
  }
}

export type CompressImageOptions = {
  /** 0–100 progress from browser-image-compression's worker. */
  onProgress?: (percent: number) => void
  signal?: AbortSignal
}

const IMAGE_EXTENSION_TYPES: Readonly<Record<string, string>> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp',
  avif: 'image/avif',
  heic: 'image/heic',
  heif: 'image/heif',
  svg: 'image/svg+xml',
}

const HEIC_TYPES = new Set([
  'image/heic',
  'image/heif',
  'image/heic-sequence',
  'image/heif-sequence',
])

const HEIC_EXTENSION = /\.(heic|heif)$/i
const JPEG_QUALITY = 0.82
const MAX_SIZE_HEADROOM_BYTES = 4096

type CompressionModule = typeof import('browser-image-compression')
let compressionModule: Promise<CompressionModule> | null = null

function loadCompression(): Promise<CompressionModule> {
  compressionModule ??= import('browser-image-compression')
  return compressionModule
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase()
}

/** True for `image/*` files (or files whose MIME is missing/generic and extension is an image). */
export function isImageFile(file: File): boolean {
  const type = file.type.toLowerCase()
  if (type.startsWith('image/')) return true
  if (type.length > 0 && type !== 'application/octet-stream') return false
  return extensionOf(file.name) in IMAGE_EXTENSION_TYPES
}

function normalizeImageFile(file: File): File {
  const type = file.type.toLowerCase()
  if (type.startsWith('image/')) return file
  if (type.length === 0 || type === 'application/octet-stream') {
    const guessed = IMAGE_EXTENSION_TYPES[extensionOf(file.name)]
    if (guessed) {
      return new File([file], file.name || copy.attachments.defaultImageName, {
        type: guessed,
        lastModified: file.lastModified,
      })
    }
  }
  throw new ImageAttachError('unsupported', copy.attachments.errors.unsupported)
}

function isHeicImage(file: File): boolean {
  return HEIC_TYPES.has(file.type.toLowerCase()) || HEIC_EXTENSION.test(file.name)
}

/** Pre-decode so corrupt / unsupported bytes fail before the compressor touches them. */
function assertDecodable(file: Blob): Promise<void> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve()
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new ImageAttachError('unreadable', copy.errors.imageUnreadable))
    }
    image.src = url
  })
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/jpeg')) {
        resolve(reader.result)
        return
      }
      reject(new ImageAttachError('unreadable', copy.errors.imageUnreadable))
    }
    reader.onerror = () => {
      reject(new ImageAttachError('unreadable', copy.errors.imageUnreadable))
    }
    reader.readAsDataURL(blob)
  })
}

function resolveLibUrl(): string {
  if (typeof window === 'undefined') return compressionLibUrl
  try {
    return new URL(compressionLibUrl, window.location.href).href
  } catch {
    return compressionLibUrl
  }
}

function jpegName(originalName: string): string {
  const trimmed = originalName.trim().replace(/^.*[/\\]/, '')
  if (!trimmed) return copy.attachments.defaultImageName
  const base = trimmed.replace(/\.[^./\\]+$/, '')
  return base ? `${base}.jpg` : copy.attachments.defaultImageName
}

/**
 * Compresses a photo for vision input: JPEG at q≈0.82, max edge `LIMITS.imageMaxEdgePx`,
 * final size ≤ `LIMITS.imageMaxBytes`. Throws `ImageAttachError` with Hinglish copy.
 */
export async function compressImage(
  file: File,
  options?: CompressImageOptions,
): Promise<CompressedImage> {
  const imageFile = normalizeImageFile(file)
  if (isHeicImage(imageFile)) {
    throw new ImageAttachError('heic', copy.attachments.errors.heic)
  }

  await assertDecodable(imageFile)

  const { default: imageCompression } = await loadCompression()
  const targetMb = Math.max(
    0.05,
    (LIMITS.imageMaxBytes - MAX_SIZE_HEADROOM_BYTES) / (1024 * 1024),
  )
  // Keep the worker on same-origin: the library's default libURL fetches its
  // worker script from jsDelivr, which fails offline and leaks a request.
  const baseOptions: Options = {
    maxWidthOrHeight: LIMITS.imageMaxEdgePx,
    maxSizeMB: targetMb,
    initialQuality: JPEG_QUALITY,
    useWebWorker: true,
    fileType: 'image/jpeg',
    maxIteration: 12,
    libURL: resolveLibUrl(),
    signal: options?.signal,
  }

  let compressed: File
  try {
    compressed = await imageCompression(imageFile, {
      ...baseOptions,
      onProgress: options?.onProgress,
    })
    if (compressed.size > LIMITS.imageMaxBytes) {
      // One stricter pass for photos that land just over the byte cap.
      compressed = await imageCompression(imageFile, {
        ...baseOptions,
        maxSizeMB: targetMb * 0.8,
        initialQuality: 0.7,
      })
    }
  } catch (error) {
    if (error instanceof ImageAttachError) throw error
    throw new ImageAttachError('unreadable', copy.errors.imageUnreadable)
  }

  if (compressed.size > LIMITS.imageMaxBytes) {
    throw new ImageAttachError('too-large', copy.attachments.errors.tooBig)
  }

  const jpegBlob = new Blob([compressed], { type: 'image/jpeg' })
  const dataUrl = await readAsDataUrl(jpegBlob)

  return {
    dataUrl,
    mediaType: 'image/jpeg',
    bytes: jpegBlob.size,
    name: jpegName(imageFile.name),
  }
}
