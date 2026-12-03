import type { DetectImage, Detection, ElementClass } from './detect'
import type { GenOptions } from './site/types'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '')

type RasterizedImage = { file: File; width: number; height: number }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function backendLabel(type: string): ElementClass {
  const normalized = type.toLowerCase().replace(/[-\s]/g, '_')
  switch (normalized) {
    case 'navbar':
    case 'nav':
    case 'header':
    case 'topbar':
    case 'top_bar':
    case 'toolbar':
      return 'navbar'
    case 'sidebar':
    case 'side_bar':
    case 'aside':
      return 'sidebar'
    case 'heading':
    case 'text_heading':
    case 'title':
    case 'headline':
      return 'heading'
    case 'button':
    case 'btn':
    case 'cta':
    case 'utility_button':
      return 'button'
    case 'link':
    case 'nav_link':
    case 'nav_item':
    case 'tab':
    case 'breadcrumb':
    case 'pagination':
    case 'page_control':
      return 'link'
    case 'image':
    case 'img':
    case 'photo':
    case 'avatar':
    case 'logo':
    case 'video':
    case 'chart':
      return 'image'
    case 'icon':
    case 'app_icon':
    case 'file_icon':
    case 'rating_indicator':
      return 'icon'
    case 'table':
    case 'data_table':
      return 'table'
    case 'badge':
    case 'label':
    case 'tag':
    case 'chip':
    case 'pill':
    case 'progress_bar':
      return 'badge'
    case 'input':
    case 'textarea':
    case 'text_field':
    case 'search':
    case 'search_field':
    case 'select':
    case 'dropdown':
    case 'checkbox':
    case 'radio':
    case 'switch':
    case 'toggle':
    case 'date_time_picker':
    case 'slider':
    case 'stepper':
      return 'input'
    case 'card':
    case 'panel':
    case 'container':
    case 'section':
    case 'modal':
    case 'footer':
    case 'menu':
    case 'list':
    case 'list_item':
    case 'alert':
    case 'calendar':
    case 'notification':
    case 'carousel':
    case 'tooltip':
      return 'card'
    default:
      return 'text'
  }
}

function parseElements(response: unknown): Detection[] {
  if (!isRecord(response) || !isRecord(response.canvas) || !Array.isArray(response.elements)) {
    throw new Error('Backend returned an unexpected detection response.')
  }
  const { width, height } = response.canvas
  if (typeof width !== 'number' || typeof height !== 'number' || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new Error('Backend returned invalid image dimensions.')
  }

  return response.elements.map((element: unknown, index: number) => {
    if (
      !isRecord(element) ||
      typeof element.type !== 'string' ||
      typeof element.x !== 'number' ||
      typeof element.y !== 'number' ||
      typeof element.w !== 'number' ||
      typeof element.h !== 'number' ||
      ![element.x, element.y, element.w, element.h].every(Number.isFinite)
    ) {
      throw new Error('Backend returned invalid detection coordinates.')
    }
    if (typeof element.text !== 'undefined' && typeof element.text !== 'string') {
      throw new Error('Backend returned invalid detection text.')
    }

    return {
      id: `backend-${index}`,
      label: backendLabel(element.type),
      x: element.x / width,
      y: element.y / height,
      w: element.w / width,
      h: element.h / height,
      confidence: typeof element.confidence === 'number' && Number.isFinite(element.confidence) ? element.confidence : undefined,
      text: element.text,
      source: 'yolo',
    }
  })
}

async function rasterizeImage(image: DetectImage, signal?: AbortSignal): Promise<RasterizedImage> {
  const response = await fetch(image.dataUrl, { signal })
  if (!response.ok) throw new Error('Could not read the selected image.')
  const blob = await response.blob()
  const imageElement = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image()
    element.onload = () => resolve(element)
    element.onerror = () => reject(new Error('Could not decode the selected image.'))
    element.src = image.dataUrl
  })
  const width = image.width || imageElement.naturalWidth
  const height = image.height || imageElement.naturalHeight
  if (!width || !height) throw new Error('Could not determine the selected image dimensions.')

  if (blob.type !== 'image/svg+xml') {
    return { file: new File([blob], image.name, { type: blob.type || 'image/png' }), width, height }
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Could not prepare the SVG image for the backend.')
  context.drawImage(imageElement, 0, 0, width, height)
  const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!png) throw new Error('Could not convert the SVG image for the backend.')
  const name = image.name.replace(/\.svg$/i, '') || 'screenshot'
  return { file: new File([png], `${name}.png`, { type: 'image/png' }), width, height }
}

async function uploadImage(image: DetectImage, signal?: AbortSignal) {
  const rasterized = await rasterizeImage(image, signal)
  const body = new FormData()
  body.append('file', rasterized.file, rasterized.file.name)
  return { body, ...rasterized }
}

async function responseError(response: Response) {
  try {
    const payload: unknown = await response.json()
    if (isRecord(payload) && typeof payload.detail === 'string') return payload.detail
  } catch {
    // Keep the HTTP status as the actionable fallback for non-JSON responses.
  }
  return `Backend request failed (${response.status}).`
}

async function postForm(path: string, body: FormData, signal?: AbortSignal): Promise<Response> {
  try {
    return await fetch(`${API_BASE_URL}${path}`, { method: 'POST', body, signal })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err
    throw new Error(
      `Could not reach the backend at ${API_BASE_URL}. Make sure the API is running and CORS_ORIGINS allows this origin (free hosting may take ~30s to wake up).`,
    )
  }
}

export async function detectImageElements(image: DetectImage, signal?: AbortSignal): Promise<Detection[]> {
  const { body } = await uploadImage(image, signal)
  const response = await postForm('/api/detect', body, signal)
  if (!response.ok) throw new Error(await responseError(response))

  const payload: unknown = await response.json()
  if (!isRecord(payload) || !isRecord(payload.detections)) {
    throw new Error('Backend returned an unexpected detection response.')
  }
  return parseElements(payload.detections)
}

export async function generateScreenshotCode(
  image: DetectImage,
  detections: Detection[],
  options?: Pick<GenOptions, 'framework' | 'language' | 'styling'>,
  signal?: AbortSignal,
) {
  const { body, width, height } = await uploadImage(image, signal)
  const backendTypes: Record<ElementClass, string> = {
    navbar: 'navbar',
    sidebar: 'sidebar',
    heading: 'text_heading',
    text: 'text',
    button: 'button',
    input: 'input',
    link: 'link',
    card: 'card',
    image: 'image',
    icon: 'icon',
    table: 'table',
    badge: 'label',
  }
  const elements = detections.map((detection) => {
    const x = Math.round(detection.x * width)
    const y = Math.round(detection.y * height)
    return {
      type: backendTypes[detection.label],
      text: detection.text ?? '',
      confidence: detection.confidence ?? 1,
      x,
      y,
      w: Math.min(Math.round(detection.w * width), width - x),
      h: Math.min(Math.round(detection.h * height), height - y),
    }
  })
  body.append('detections', JSON.stringify({ canvas: { width, height }, elements }))
  if (options?.framework) body.append('framework', options.framework)
  if (options?.language) body.append('language', options.language)
  if (options?.styling) body.append('styling', options.styling)

  const response = await postForm('/api/generate', body, signal)
  if (!response.ok) throw new Error(await responseError(response))
  const payload: unknown = await response.json()
  if (!isRecord(payload) || typeof payload.html !== 'string' || typeof payload.react !== 'string') {
    throw new Error('Backend returned an unexpected generation response.')
  }

  const detectionsResult = parseElements(payload.detections)
  const backendFiles: Record<string, string> = {}
  if (isRecord(payload.files)) {
    for (const [key, val] of Object.entries(payload.files)) {
      if (typeof val === 'string') backendFiles[key] = val
    }
  }
  const files: Record<string, string> = Object.keys(backendFiles).length
    ? { ...backendFiles, 'detections.json': JSON.stringify(payload.detections, null, 2) }
    : {
        'index.html': payload.html,
        'src/GeneratedPage.jsx': payload.react,
        'detections.json': JSON.stringify(payload.detections, null, 2),
      }

  return {
    html: payload.html,
    detections: detectionsResult,
    files,
  }
}

export type AuthAccountResponse = {
  token: string
  user: { id: number; name: string; email: string }
}

async function postJson<T>(path: string, data: Record<string, unknown>): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
  } catch {
    throw new Error(`Could not reach the authentication server at ${API_BASE_URL}.`)
  }
  if (!response.ok) throw new Error(await responseError(response))
  return (await response.json()) as T
}

export function registerAccount(name: string, email: string, password: string) {
  return postJson<AuthAccountResponse>('/api/auth/register', { name, email, password })
}

export function loginAccount(email: string, password: string) {
  return postJson<AuthAccountResponse>('/api/auth/login', { email, password })
}
