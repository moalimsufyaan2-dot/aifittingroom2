'use client'

import { useCallback, useState } from 'react'
import Link from 'next/link'
import ScanCamera from '../components/ScanCamera'

type RecommendResponse = {
  sizeRecommendation: 'S' | 'M' | 'L' | 'XL'
  fitExplanation: string
  confidence: 'Low' | 'Medium' | 'High'
  alternativeSize?: 'S' | 'M' | 'L' | 'XL'
  alternativeNote?: string
}

export default function FitPage() {
  const [fitPrompt, setFitPrompt] = useState('')
  const [garmentOpen, setGarmentOpen] = useState(false)
  const [garmentChest, setGarmentChest] = useState('')
  const [garmentLength, setGarmentLength] = useState('')
  const [garmentShoulder, setGarmentShoulder] = useState('')
  const [scanImage, setScanImage] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<RecommendResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  const runRecommendation = useCallback(
    async (image: string) => {
      if (!fitPrompt.trim()) {
        setError('Describe your ideal fit before scanning.')
        return
      }

      setLoading(true)
      setError(null)
      setResult(null)

      const body: Record<string, string | number> = {
        fitPrompt: fitPrompt.trim(),
        scanImage: image,
      }

      const chest = parseFloat(garmentChest)
      const length = parseFloat(garmentLength)
      const shoulder = parseFloat(garmentShoulder)
      if (!Number.isNaN(chest)) body.garmentChest = chest
      if (!Number.isNaN(length)) body.garmentLength = length
      if (!Number.isNaN(shoulder)) body.garmentShoulder = shoulder

      try {
        const response = await fetch('/api/recommend', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })

        if (!response.ok) {
          throw new Error('Request failed')
        }

        const json = (await response.json()) as RecommendResponse
        setResult(json)
      } catch {
        setError('Unable to generate recommendation. Please try again.')
      } finally {
        setLoading(false)
      }
    },
    [fitPrompt, garmentChest, garmentLength, garmentShoulder]
  )

  const handleCapture = useCallback(
    (image: string) => {
      setScanImage(image)
      runRecommendation(image)
    },
    [runRecommendation]
  )

  return (
    <main className="min-h-screen bg-black px-6 py-12 text-white">
      <div className="mx-auto w-full max-w-2xl">
        <Link href="/" className="text-sm text-neutral-500 transition hover:text-neutral-300">
          ← Back
        </Link>

        <header className="mt-10">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Your fit analysis</h1>
          <p className="mt-3 text-neutral-400">Describe how you want it to fit, then scan once.</p>
        </header>

        <section className="mt-12 space-y-8">
          <div>
            <label htmlFor="fitPrompt" className="block text-sm font-medium text-neutral-300">
              Describe your ideal fit
            </label>
            <textarea
              id="fitPrompt"
              className="input-field mt-3 min-h-[120px] resize-y"
              placeholder="oversized boxy fit, relaxed shoulders, not too long"
              value={fitPrompt}
              onChange={(e) => setFitPrompt(e.target.value)}
            />
          </div>

          <div className="rounded-2xl border border-white/10">
            <button
              type="button"
              className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-medium text-neutral-300"
              onClick={() => setGarmentOpen((open) => !open)}
              aria-expanded={garmentOpen}
            >
              Add garment details (optional)
              <span className="text-neutral-500">{garmentOpen ? '−' : '+'}</span>
            </button>

            {garmentOpen && (
              <div className="space-y-4 border-t border-white/10 px-5 pb-5 pt-4">
                <div>
                  <label htmlFor="chest" className="block text-xs text-neutral-500">
                    Chest width (cm)
                  </label>
                  <input
                    id="chest"
                    type="number"
                    min="0"
                    step="0.1"
                    className="input-field mt-2"
                    value={garmentChest}
                    onChange={(e) => setGarmentChest(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="length" className="block text-xs text-neutral-500">
                    Length (cm)
                  </label>
                  <input
                    id="length"
                    type="number"
                    min="0"
                    step="0.1"
                    className="input-field mt-2"
                    value={garmentLength}
                    onChange={(e) => setGarmentLength(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="shoulder" className="block text-xs text-neutral-500">
                    Shoulder width (cm)
                  </label>
                  <input
                    id="shoulder"
                    type="number"
                    min="0"
                    step="0.1"
                    className="input-field mt-2"
                    value={garmentShoulder}
                    onChange={(e) => setGarmentShoulder(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          <ScanCamera onCapture={handleCapture} canScan={fitPrompt.trim().length > 0} />
        </section>

        {loading && (
          <div className="card mt-10 text-center">
            <p className="text-neutral-400">Analysing your fit profile…</p>
          </div>
        )}

        {error && <p className="mt-6 text-sm text-red-400">{error}</p>}

        {result && !loading && (
          <div className="card mt-10 space-y-6">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">Recommended size</p>
              <p className="mt-2 text-5xl font-semibold">{result.sizeRecommendation}</p>
            </div>

            <div className="flex gap-8">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">Confidence</p>
                <p className="mt-2 text-lg text-neutral-300">{result.confidence}</p>
              </div>
            </div>

            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">Explanation</p>
              <p className="mt-2 leading-relaxed text-neutral-300">{result.fitExplanation}</p>
            </div>

            {result.alternativeSize && (
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] px-5 py-4">
                <p className="text-xs uppercase tracking-[0.2em] text-neutral-500">Alternative</p>
                <p className="mt-2 text-lg font-medium">{result.alternativeSize}</p>
                {result.alternativeNote && (
                  <p className="mt-1 text-sm text-neutral-400">{result.alternativeNote}</p>
                )}
              </div>
            )}
          </div>
        )}

        {scanImage && !result && !loading && !error && (
          <p className="mt-6 text-sm text-neutral-500">Scan captured.</p>
        )}
      </div>
    </main>
  )
}
