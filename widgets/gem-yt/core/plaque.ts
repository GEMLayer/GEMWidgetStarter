// GEM YT 1.0, part 3 (2026-11-24): the encouragement plaque's tiers (plan round 3): the creators you encourage (ads
// allowed for them: GEM Layer's switch, never the widget's) give the plaque its finish.

import { words } from '../words'   // NEW (0.31.0, GEM Layer's V3)

export type Tier = { id: 'silver' | 'gold' | 'diamond' | 'ruby' | 'opal'; name: string; from: number }

// 0.31.0: the names in English, translated where shown (t(tier.name))
export const TIERS: Tier[] = [
  { id: 'silver', name: words('Silver'), from: 0 },
  { id: 'gold', name: words('Gold'), from: 1 },
  { id: 'diamond', name: words('Diamond'), from: 5 },
  { id: 'ruby', name: words('Ruby'), from: 10 },
  { id: 'opal', name: words('Opal'), from: 25 },
]

export function tierOf(encouraged: number): Tier {
  let t = TIERS[0]
  for (const x of TIERS) if (encouraged >= x.from) t = x
  return t
}

/** The next tier and how many more it takes (null: the last one). */
export function nextTier(encouraged: number): { tier: Tier; more: number } | null {
  const t = TIERS.find(x => x.from > encouraged)
  return t ? { tier: t, more: t.from - encouraged } : null
}
