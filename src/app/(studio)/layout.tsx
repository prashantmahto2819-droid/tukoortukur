import React from 'react'
import { Mukta } from 'next/font/google'
import '../(frontend)/styles.css'

const mukta = Mukta({ subsets: ['devanagari', 'latin'], weight: ['400', '600', '700', '800'], variable: '--font-mukta', display: 'swap' })

export const metadata = { robots: { index: false, follow: false }, title: 'Slider Studio Preview' }

/** Bare page (no site header/footer) used inside the admin's live preview. */
export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi" className={mukta.variable}>
      <body className="studio-body">{children}</body>
    </html>
  )
}
