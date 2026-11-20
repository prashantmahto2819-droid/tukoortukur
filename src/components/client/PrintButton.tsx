'use client'

/** Opens the browser's print dialog — "Save as PDF" there gives the e-paper as a PDF. */
export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" className="btn" onClick={() => window.print()}>
      🖨️ {label}
    </button>
  )
}
