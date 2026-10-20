import { DIALECT } from '../dialect.js'
import type { MadMapperHost } from './host.js'

/** Movies and image sequences followed live (one small OSC Query request per media and poll) */
export const MAX_MOVIES = 16

/** Playback position of a movie in seconds; the RANGE of this address holds the movie's length */
export const moviePositionPath = (name: string): string => `${DIALECT.mediaRoot}/${name}/position_sec`

/** The whole node of each movie (about 4 KB): position, length (RANGE of position_sec), play_mode, looping_mode, speed */
export const livePathsForMovies = (movies: string[]): string[] =>
	movies.slice(0, MAX_MOVIES).map((name) => `${DIALECT.mediaRoot}/${name}`)

export interface MovieTime {
	total: number
	elapsed: number
	remaining: number
}

/** Length, time played and time left of a movie, in seconds; undefined until MadMapper has reported it */
export function movieTime(self: MadMapperHost, name: string): MovieTime | undefined {
	const path = moviePositionPath(name)
	const elapsed = self.getNumber(path)
	const total = self.rangeOf(path, [0, 0])[1]
	if (elapsed === undefined || !(total > 0)) return undefined
	return {
		total,
		elapsed: Math.min(elapsed, total),
		remaining: Math.max(0, total - elapsed),
	}
}

/** "mm:ss", or "h:mm:ss" from one hour; whole seconds only */
export function formatClock(seconds: number): string {
	const s = Math.max(0, Math.floor(seconds))
	const pad = (n: number): string => String(n).padStart(2, '0')
	const h = Math.floor(s / 3600)
	const m = Math.floor((s % 3600) / 60)
	return h > 0 ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`
}

export const NO_TIME = '--:--'

/** All three round to whole seconds, and the time left is the rounded length minus the rounded time played: played + left always equals the total */
export function clockTexts(t: MovieTime | undefined): {
	total: string
	elapsed: string
	remaining: string
} {
	if (!t) return { total: NO_TIME, elapsed: NO_TIME, remaining: NO_TIME }
	const total = Math.round(t.total)
	const elapsed = Math.min(total, Math.round(t.elapsed))
	return {
		total: formatClock(total),
		elapsed: formatClock(elapsed),
		remaining: formatClock(total - elapsed),
	}
}
