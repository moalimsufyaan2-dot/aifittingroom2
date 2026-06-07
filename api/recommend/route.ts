type RequestBody = {
  fitPrompt: string
  garmentChest?: number
  garmentLength?: number
  garmentShoulder?: number
  scanImage?: string
}

type Size = 'S' | 'M' | 'L' | 'XL'
type Confidence = 'Low' | 'Medium' | 'High'

const SIZES: Size[] = ['S', 'M', 'L', 'XL']

function clampIndex(index: number): number {
  return Math.max(0, Math.min(SIZES.length - 1, index))
}

function parsePrompt(prompt: string): number {
  const text = prompt.toLowerCase()
  let delta = 0

  if (/\b(oversized|boxy|relaxed|loose|baggy|roomy)\b/.test(text)) delta += 1
  if (/\b(slim|fitted|tight|snug|tailored)\b/.test(text)) delta -= 1
  if (/\b(long|lengthy|extended)\b/.test(text)) delta += 0.5
  if (/\b(short|cropped|compact)\b/.test(text)) delta -= 0.5
  if (/\b(xl|extra large|2xl)\b/.test(text)) delta += 2
  if (/\b(large|size l)\b/.test(text)) delta += 1
  if (/\b(small|size s)\b/.test(text)) delta -= 1

  return Math.round(delta)
}

function scoreFromGarments(chest?: number, length?: number, shoulder?: number): number {
  let delta = 0

  if (typeof chest === 'number' && !Number.isNaN(chest)) {
    if (chest < 50) delta -= 1
    else if (chest < 54) delta += 0
    else if (chest < 58) delta += 1
    else delta += 2
  }

  if (typeof length === 'number' && !Number.isNaN(length)) {
    if (length > 72) delta += 1
    else if (length < 64) delta -= 1
  }

  if (typeof shoulder === 'number' && !Number.isNaN(shoulder)) {
    if (shoulder > 48) delta += 1
    else if (shoulder < 42) delta -= 1
  }

  return Math.round(delta)
}

function hasValidScan(scanImage?: string): boolean {
  return Boolean(scanImage && scanImage.length > 500)
}

function alternativeFor(size: Size): { alternativeSize: Size; alternativeNote: string } {
  const index = SIZES.indexOf(size)
  if (index < SIZES.length - 1) {
    const alt = SIZES[index + 1]
    return {
      alternativeSize: alt,
      alternativeNote: `Try ${alt} if you prefer more room through the chest and shoulders.`,
    }
  }
  const alt = SIZES[index - 1]
  return {
    alternativeSize: alt,
    alternativeNote: `Try ${alt} for a closer, more streamlined silhouette.`,
  }
}

function buildExplanation(
  size: Size,
  prompt: string,
  hasGarment: boolean,
  hasScan: boolean
): string {
  const text = prompt.toLowerCase()
  const parts: string[] = []

  if (/\b(oversized|boxy|relaxed|loose)\b/.test(text)) {
    parts.push('Your preference leans relaxed, so we sized up for drape and shoulder ease.')
  } else if (/\b(slim|fitted|tight)\b/.test(text)) {
    parts.push('You asked for a closer fit, so we sized for a cleaner line through the torso.')
  } else {
    parts.push('Your fit description points to a balanced everyday silhouette.')
  }

  if (hasGarment) {
    parts.push('Garment measurements helped align chest and length with this size.')
  }

  if (hasScan) {
    parts.push('Your body scan confirmed proportions for this recommendation.')
  } else {
    parts.push('Add a scan next time for higher confidence.')
  }

  return `${parts.join(' ')} Recommended: ${size}.`
}

export async function POST(request: Request) {
  let body: RequestBody

  try {
    body = (await request.json()) as RequestBody
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const fitPrompt = typeof body.fitPrompt === 'string' ? body.fitPrompt.trim() : ''
  if (!fitPrompt) {
    return Response.json({ error: 'fitPrompt is required' }, { status: 400 })
  }

  const garmentChest = typeof body.garmentChest === 'number' ? body.garmentChest : undefined
  const garmentLength = typeof body.garmentLength === 'number' ? body.garmentLength : undefined
  const garmentShoulder = typeof body.garmentShoulder === 'number' ? body.garmentShoulder : undefined
  const scanImage = typeof body.scanImage === 'string' ? body.scanImage : undefined

  const baseIndex = 1
  const totalDelta =
    parsePrompt(fitPrompt) + scoreFromGarments(garmentChest, garmentLength, garmentShoulder)

  const sizeIndex = clampIndex(baseIndex + totalDelta)
  const sizeRecommendation = SIZES[sizeIndex]

  const hasGarment =
    garmentChest !== undefined || garmentLength !== undefined || garmentShoulder !== undefined
  const hasScan = hasValidScan(scanImage)

  let confidence: Confidence = 'Low'
  if (hasScan && hasGarment && fitPrompt.length > 20) confidence = 'High'
  else if (hasScan || (hasGarment && fitPrompt.length > 12)) confidence = 'Medium'

  const { alternativeSize, alternativeNote } = alternativeFor(sizeRecommendation)

  return Response.json({
    sizeRecommendation,
    fitExplanation: buildExplanation(sizeRecommendation, fitPrompt, hasGarment, hasScan),
    confidence,
    alternativeSize,
    alternativeNote,
  })
}
