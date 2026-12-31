// widgets/game-library/shelf-labels.ts
//
// The Game Shop's words on its shelves (0.22.0, library-ui 3.6.0 shelfLabels): under each box, how long it was played
// ("37 h played"), else what players and critics think ("94% liked", "Metacritic 88", "IGDB 86"); a staff-pick card
// on the best of a department ("Staff pick! / 94% of players loved it", "… / 140 h and counting"). Pure (tested).
import { staffOpener } from '../../shared/library-ui/shelfLabels.ts'
import type { GameItem } from './games.ts'
import type { GameDetails } from './online/details.ts'
import { t, num, percent } from './words.ts'   // NEW (0.31.0, GEM Layer's V3; .ts: its tests run in plain Node)

const hours = (minutes: number) => {
  const h = minutes / 60
  return h >= 10 ? String(Math.round(h)) : num(Math.round(h * 10) / 10)   // 0.31.0: « 1,5 » in French
}
const liked = (d: GameDetails | undefined) => d?.reviews && d.reviews.total >= 50 ? Math.round((d.reviews.positive / d.reviews.total) * 100) : undefined

/** The label under a box on the shelf, or undefined. */
export function gameTag(game: GameItem, d: GameDetails | undefined): string | undefined {
  if ((game.playtimeMinutes ?? 0) >= 60) return t('{hours} h played', { hours: hours(game.playtimeMinutes!) })
  const pct = liked(d)
  if (pct !== undefined) return t('{percent} liked', { percent: percent(pct) })
  if (d?.metacritic) return `Metacritic ${d.metacritic}`
  if (d?.igdbRating && (d.igdbRatingCount ?? 0) >= 10) return `IGDB ${Math.round(d.igdbRating)}`
  return undefined
}

/** How a game ranks for a staff pick (out of 100): players' share, else Metacritic, else IGDB with enough votes. */
export function pickScore(d: GameDetails | undefined): number | undefined {
  return liked(d) ?? d?.metacritic ?? ((d?.igdbRating && (d.igdbRatingCount ?? 0) >= 10) ? d.igdbRating : undefined)
}

/** A staff-pick card's words (first line, then why). */
export function pickNote(game: GameItem, d: GameDetails | undefined): string {
  // CHANGED (0.31.0): in the language shown
  const why = (game.playtimeMinutes ?? 0) >= 20 * 60 ? t('{hours} h and counting', { hours: hours(game.playtimeMinutes!) })
    : liked(d) !== undefined ? t('{percent} of players loved it', { percent: percent(liked(d)!) })
    : d?.metacritic ? `Metacritic ${d.metacritic}`
    : d?.igdbRating ? t('Rated {rating} on IGDB', { rating: Math.round(d.igdbRating) })
    : t('Worth a try')
  return `${t(staffOpener(game.id))}\n${why}`
}
