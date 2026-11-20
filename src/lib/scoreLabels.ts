import { t, type Lang } from './i18n'

/** Labels for the LiveScores widget (home strip and /scores page). */
export const scoreLabels = (lang: Lang) => ({
  won: t(lang, 'sbWon'),
  leading: t(lang, 'sbLeading'),
  total: t(lang, 'sbTotal'),
  majority: t(lang, 'sbMajority'),
  of: '/',
  seats: t(lang, 'sbSeats'),
  updated: t(lang, 'sbUpdated'),
  sourceEci: t(lang, 'sbSourceEci'),
  sourceDesk: t(lang, 'sbSourceDesk'),
  live: t(lang, 'sbLive'),
  result: t(lang, 'sbResult'),
  upcoming: t(lang, 'sbUpcoming'),
  all: t(lang, 'sbAll'),
  none: t(lang, 'sbNone'),
  updates: t(lang, 'sbUpdates'),
  cricket: t(lang, 'sbCricket'),
  provisional: t(lang, 'sbProvisional'),
  seatFind: t(lang, 'seatFind'),
  seatHint: t(lang, 'seatHint'),
  seatWon: t(lang, 'seatWon'),
  seatLeading: t(lang, 'seatLeading'),
  seatSecond: t(lang, 'seatSecond'),
  seatRound: t(lang, 'seatRound'),
  seatAll: t(lang, 'seatAll'),
})
