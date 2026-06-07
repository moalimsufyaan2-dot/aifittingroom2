'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { detectTorsoInFrame } from '@/lib/detectTorso'

type ScanCameraProps = {
  onCapture: (scanImage: string) => void
  canScan?: boolean
}

type Phase = 'idle' | 'live' | 'scanning' | 'frozen'

const CAPTURE_MS = 3000

export default function ScanCamera({ onCapture, canScan = true }: ScanCameraProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const captureTimerRef = useRef<number | null>(null)
  const scanningTimerRef = useRef<number | null>(null)

  const [phase, setPhase] = useState<Phase>('idle')
  const [frozenSrc, setFrozenSrc] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const stopCamera = useCallback(() => {
    if (captureTimerRef.current) {
      window.clearTimeout(captureTimerRef.current)
      captureTimerRef.current = null
    }
    if (scanningTimerRef.current) {
      window.clearTimeout(scanningTimerRef.current)
      scanningTimerRef.current = null
    }
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }, [])

  const captureFrame = useCallback(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas || video.videoWidth === 0) return null

    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', 0.85)
  }, [])

  const finishCapture = useCallback(async () => {
    const video = videoRef.current
    if (!video || video.videoWidth === 0) {
      stopCamera()
      setError('Could not capture image. Please try again.')
      setPhase('idle')
      return
    }

    const torsoCheck = await detectTorsoInFrame(video)

    if (!torsoCheck.ok) {
      stopCamera()
      setFrozenSrc(null)
      setError(torsoCheck.message)
      setPhase('idle')
      return
    }

    const dataUrl = captureFrame()
    stopCamera()

    if (!dataUrl) {
      setError('Could not capture image. Please try again.')
      setPhase('idle')
      return
    }

    setFrozenSrc(dataUrl)
    setPhase('frozen')
    onCapture(dataUrl)
  }, [captureFrame, onCapture, stopCamera])

  const startScan = useCallback(async () => {
    if (!canScan) {
      setError('Describe your ideal fit before starting a scan.')
      return
    }
    setError(null)
    setFrozenSrc(null)

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      streamRef.current = stream
      const video = videoRef.current
      if (video) {
        video.srcObject = stream
        await video.play()
      }
      setPhase('live')

      captureTimerRef.current = window.setTimeout(() => {
        setPhase('scanning')
        scanningTimerRef.current = window.setTimeout(() => {
          void finishCapture()
        }, 600)
      }, CAPTURE_MS)
    } catch (err) {
      const name = err instanceof Error ? err.name : ''
      setError(name === 'NotAllowedError' ? 'Camera access denied.' : 'Unable to access camera.')
      setPhase('idle')
      stopCamera()
    }
  }, [canScan, finishCapture, stopCamera])

  useEffect(() => () => stopCamera(), [stopCamera])

  const showVideo = phase === 'live' || phase === 'scanning'
  const showFrozen = phase === 'frozen' && frozenSrc

  return (
    <div className="flex w-full flex-col items-center gap-6">
      <div
        className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-black"
        style={{ aspectRatio: '4 / 3' }}
      >
        {phase === 'idle' && (
          <div className="flex h-full min-h-[280px] items-center justify-center bg-neutral-950">
            <p className="text-sm text-neutral-500">Camera ready when you start scan</p>
          </div>
        )}

        <video
          ref={videoRef}
          className={`h-full w-full object-cover ${showVideo ? 'block' : 'hidden'}`}
          playsInline
          muted
        />

        {showFrozen && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={frozenSrc} alt="Captured scan" className="h-full w-full object-cover" />
        )}

        <canvas ref={canvasRef} className="hidden" />

        {phase === 'scanning' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <p className="text-lg font-medium tracking-wide text-white">Scanning...</p>
          </div>
        )}
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      {phase === 'idle' && (
        <button type="button" className="btn-primary" onClick={startScan}>
          Start Scan
        </button>
      )}

      {phase === 'live' && (
        <p className="text-sm text-neutral-400">Face the camera — shoulders visible, hold still</p>
      )}

      {phase === 'frozen' && (
        <button
          type="button"
          className="btn-outline"
          onClick={() => {
            stopCamera()
            setPhase('idle')
            setFrozenSrc(null)
            setError(null)
          }}
        >
          Scan again
        </button>
      )}
    </div>
  )
}
