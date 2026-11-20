/** ✅ Fact-check verdicts: label, colour class and the schema.org rating (1 = false … 5 = true). */
export const VERDICTS: Record<string, { hi: string; en: string; icon: string; cls: string; rating: number | null }> = {
  true: { hi: 'सही', en: 'True', icon: '✅', cls: 'ok', rating: 5 },
  partly: { hi: 'आधा सच', en: 'Partly true', icon: '🟡', cls: 'mid', rating: 3 },
  misleading: { hi: 'भ्रामक', en: 'Misleading', icon: '🟠', cls: 'mid', rating: 2 },
  false: { hi: 'ग़लत / फ़र्ज़ी', en: 'False', icon: '❌', cls: 'no', rating: 1 },
  unverified: { hi: 'पुष्टि नहीं हुई', en: 'Unverified', icon: '❔', cls: 'na', rating: null },
}
export const verdictOf = (a: any) => (a?.factVerdict && a?.factClaim ? VERDICTS[a.factVerdict] || null : null)
