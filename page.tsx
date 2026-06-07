import Link from 'next/link'

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-black px-6 text-center">
      <h1 className="max-w-4xl text-4xl font-semibold leading-tight tracking-tight text-white sm:text-6xl md:text-7xl">
        Find Your Perfect Fit
      </h1>
      <p className="mt-8 max-w-xl text-base text-neutral-400 sm:text-lg">
        More than a fitting room — a personalised shopping experience
      </p>
      <Link href="/fit" className="btn-primary mt-14">
        Find My Perfect Fit
      </Link>
    </main>
  )
}
