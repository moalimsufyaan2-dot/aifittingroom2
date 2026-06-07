type PoseLandmark = {
  x: number
  y: number
  z?: number
  visibility?: number
}

type TorsoCheckResult =
  | { ok: true }
  | { ok: false; message: string }

const SHOULDER_LEFT = 11
const SHOULDER_RIGHT = 12

export const TORSO_FRAME_MESSAGE =
  "We couldn't see your upper body — face the camera with your shoulders in view."

function visibility(point: PoseLandmark): number {
  return point.visibility ?? 0.7
}

function validateTorso(landmarks: PoseLandmark[] | undefined): TorsoCheckResult {
  if (!landmarks || landmarks.length < 13) {
    return { ok: false, message: TORSO_FRAME_MESSAGE }
  }

  const leftShoulder = landmarks[SHOULDER_LEFT]
  const rightShoulder = landmarks[SHOULDER_RIGHT]

  if (!leftShoulder || !rightShoulder) {
    return { ok: false, message: TORSO_FRAME_MESSAGE }
  }

  const leftVis = visibility(leftShoulder)
  const rightVis = visibility(rightShoulder)

  // Block obvious occlusion (hands over lens, turned away, covered camera)
  if (leftVis < 0.2 && rightVis < 0.2) {
    return { ok: false, message: TORSO_FRAME_MESSAGE }
  }

  if (leftVis < 0.3 && rightVis < 0.3) {
    return { ok: false, message: TORSO_FRAME_MESSAGE }
  }

  const shoulderWidth = Math.hypot(
    leftShoulder.x - rightShoulder.x,
    leftShoulder.y - rightShoulder.y
  )

  if (shoulderWidth < 0.05) {
    return { ok: false, message: TORSO_FRAME_MESSAGE }
  }

  return { ok: true }
}

let poseLoader: Promise<{
  detect: (source: HTMLVideoElement | HTMLCanvasElement) => Promise<TorsoCheckResult>
}> | null = null

function sleep(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

function loadPoseDetector() {
  if (!poseLoader) {
    poseLoader = (async () => {
      const mpPose = await import('@mediapipe/pose')
      const pose = new mpPose.Pose({
        locateFile: (file: string) =>
          `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`,
      })

      pose.setOptions({
        modelComplexity: 0,
        smoothLandmarks: false,
        enableSegmentation: false,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      })

      return {
        detect: (source: HTMLVideoElement | HTMLCanvasElement) =>
          new Promise<TorsoCheckResult>((resolve) => {
            let settled = false
            pose.onResults((results) => {
              if (settled) return
              settled = true
              resolve(validateTorso(results.poseLandmarks))
            })
            pose.send({ image: source }).catch(() => {
              if (!settled) {
                settled = true
                resolve({ ok: false, message: TORSO_FRAME_MESSAGE })
              }
            })
          }),
      }
    })()
  }
  return poseLoader
}

export async function detectTorsoInFrame(
  source: HTMLVideoElement | HTMLCanvasElement
): Promise<TorsoCheckResult> {
  try {
    const detector = await loadPoseDetector()
    let lastResult: TorsoCheckResult = { ok: false, message: TORSO_FRAME_MESSAGE }

    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (attempt > 0) {
        await sleep(200)
      }
      lastResult = await detector.detect(source)
      if (lastResult.ok) {
        return lastResult
      }
    }

    return lastResult
  } catch {
    return { ok: true }
  }
}
