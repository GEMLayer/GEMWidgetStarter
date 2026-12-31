// widgets/media-library/track-labels.ts
//
// Names for a movie's audio and subtitle tracks in the player's menus (the shell's VideoHandle.tracks):
// the track's own title first ("Commentary with Eli Craig, Tyler Labine & Alan Tudyk", "SDH"), its
// language, then channels and codec for audio. Its only runtime import is words.ts, with its extension (its tests run in
// plain Node; with no SDK there, the names are English).
import { t, words } from './words.ts'   // NEW (0.26.0, GEM Layer's V3; .ts: its tests run in plain Node)
import type { MediaTracks } from 'gem/widgets'

type AudioTrack = MediaTracks['audio'][number]
type SubtitleTrack = MediaTracks['subtitles'][number]

/** ISO 639-2 (Matroska, MP4) and 639-1 codes to names; anything else is shown as its code. CHANGED (0.26.0): the names
 *  in English (words: the first of each), shown in the language (languageName). */
const LANGUAGES: Record<string, string> = {
  eng:words('English'), en:'English', fre:words('French'), fra:'French', fr:'French', spa:words('Spanish'), es:'Spanish',
  ger:words('German'), deu:'German', de:'German', ita:words('Italian'), it:'Italian', jpn:words('Japanese'), ja:'Japanese',
  por:words('Portuguese'), pt:'Portuguese', rus:words('Russian'), ru:'Russian', chi:words('Chinese'), zho:'Chinese', zh:'Chinese',
  kor:words('Korean'), ko:'Korean', dut:words('Dutch'), nld:'Dutch', nl:'Dutch', swe:words('Swedish'), sv:'Swedish',
  nor:words('Norwegian'), nob:'Norwegian', no:'Norwegian', dan:words('Danish'), da:'Danish', fin:words('Finnish'), fi:'Finnish',
  pol:words('Polish'), pl:'Polish', ara:words('Arabic'), ar:'Arabic', hin:words('Hindi'), hi:'Hindi', tur:words('Turkish'), tr:'Turkish',
  gre:words('Greek'), ell:'Greek', el:'Greek', heb:words('Hebrew'), he:'Hebrew', cze:words('Czech'), ces:'Czech', cs:'Czech',
  hun:words('Hungarian'), hu:'Hungarian', tha:words('Thai'), th:'Thai', vie:words('Vietnamese'), vi:'Vietnamese',
  ukr:words('Ukrainian'), uk:'Ukrainian', rum:words('Romanian'), ron:'Romanian', ro:'Romanian', ind:words('Indonesian'), id:'Indonesian',
}

export function languageName(code: string | null | undefined): string | null {
  const c = (code ?? '').trim().toLowerCase()
  if (!c || c === 'und' || c === 'zxx' || c === 'mis') return null
  return LANGUAGES[c] ? t(LANGUAGES[c]) : c.toUpperCase()
}

function channelsName(n: number | null | undefined): string | null {
  if (!n) return null
  return n === 1 ? t('Mono') : n === 2 ? t('Stereo') : n === 6 ? '5.1' : n === 8 ? '7.1' : t('{count} channels', { count: n })
}

const CODECS: Record<string, string> = {
  aac:'AAC', ac3:'Dolby Digital', eac3:'Dolby Digital Plus', truehd:'Dolby TrueHD', dts:'DTS', mp3:'MP3',
  opus:'Opus', vorbis:'Vorbis', flac:'FLAC',
}

/** Distinct, non-empty parts, joined with " · " (a title that is just the language is said once). */
function join(parts: Array<string | null | undefined>): string {
  const seen = new Set<string>()
  const out: string[] = []
  for (const part of parts) {
    const p = (part ?? '').trim()
    if (!p || seen.has(p.toLowerCase())) continue
    seen.add(p.toLowerCase())
    out.push(p)
  }
  return out.join(' · ')
}

/** "English · 5.1 AAC", "Commentary with Eli Craig · English · Stereo AAC", "Track 2". */
export function audioTrackLabel(track: AudioTrack, index: number): string {
  const sound = [channelsName(track.channels), CODECS[track.codec?.toLowerCase()] ?? track.codec?.toUpperCase()].filter(Boolean).join(' ')
  return join([track.title, languageName(track.language), sound]) || t('Track {n}', { n: index + 1 })
}

/** "SDH · English", "Latin American · Spanish", "English (can't be shown)" for a format neither drawn nor shown. */
export function subtitleTrackLabel(track: SubtitleTrack, index: number): string {
  const name = join([track.title, languageName(track.language)]) || t('Subtitles {n}', { n: index + 1 })
  return track.vtt || track.image ? name : t("{name} (can't be shown)", { name })
}
