// widgets/gem-game-shop/genre-words.ts
//
// NEW (0.31.0, 2026-12-31; GEM Layer's V3): the genres' names GEM Game Shop gets (Steam's, in English: its store is asked
// in English; IGDB's, simplified: online/igdb.ts simpleGenre, shelfGenres) and its own (Games, Minecraft modpacks). They
// stay English in the data (a box's genres, the shelves' ids) and are shown translated: t(genre). A genre not here
// shows as Steam or IGDB wrote it.
import { words } from './words.ts'

export const GENRE_WORDS = [
  words('Action'),
  words('Adventure'),
  words('Indie'),
  words('RPG'),
  words('Strategy'),
  words('Simulation'),
  words('Casual'),
  words('Sports'),
  words('Racing'),
  words('Massively Multiplayer'),
  words('Early Access'),
  words('Free to Play'),
  words('Shooters'),
  words('Platformers'),
  words('Puzzles'),
  words('Fighting'),
  words('Arcade'),
  words('Music'),
  words('Visual novels'),
  words('Card & board games'),
  words('Point & click'),
  words("Beat 'em up"),
  words('Trivia'),
  words('Tactical'),
  words('Pinball'),
  words('MOBA'),
  words('Educational'),
  words('Family'),
  words('Games'),
  words('Minecraft modpacks'),
  words('Utilities'),
  words('Animation & Modeling'),
  words('Design & Illustration'),
  words('Audio Production'),
  words('Video Production'),
]
