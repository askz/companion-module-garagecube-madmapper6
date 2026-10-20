import { DIALECT } from './dialect.js'
import {
	EMPTY_COMMON,
	childNames,
	collectParams,
	extractCommon,
	findNode,
	type CommonStructure,
	type CueInfo,
	type OscQueryNode,
} from './common/oscquery.js'
import { byName } from './common/util.js'

/** Live state of a cue, from /timelines/Bank-N/setup */
export interface CueState {
	name: string
	column: number
	/** 1 – 32 for cues, 0 for the scene row */
	row: number
	color: number
	isPlaying: boolean
	isLastStarted: boolean
}

export interface ProjectStructure extends CommonStructure {
	markers: string[]
}

export const EMPTY_STRUCTURE: ProjectStructure = { ...EMPTY_COMMON, markers: [] }

const toColor = (rgba: unknown): number => {
	if (!Array.isArray(rgba) || rgba.length < 3) return 0
	const c = (v: unknown): number => Math.max(0, Math.min(255, Math.round(Number(v) * 255) || 0))
	return (c(rgba[0]) << 16) | (c(rgba[1]) << 8) | c(rgba[2])
}

/** Parse the JSON string MadMapper publishes in /timelines/Bank-N/setup */
export function parseSetup(value: unknown): CueState[] {
	const raw = Array.isArray(value) ? value[0] : value
	if (typeof raw !== 'string' || !raw.trim()) return []
	let list: unknown
	try {
		list = JSON.parse(raw)
	} catch {
		return []
	}
	if (!Array.isArray(list)) return []
	return list
		.filter((e): e is Record<string, unknown> => !!e && typeof e === 'object')
		.map((e) => ({
			name: typeof e.name === 'string' ? e.name : '',
			column: Number(e.column) || 0,
			row: Number(e.cue_row) || 0,
			color: toColor(e.color),
			isPlaying: e.is_playing === true,
			isLastStarted: e.is_last_started === true,
		}))
		.filter((e) => e.name && e.column > 0)
}

/** "Any parameter" skips the cue grid (thousands of cells, played with the cue actions) and the setup strings */
const skipParam = (path: string): boolean => /^\/timelines\/Bank-\d+\/(by_cell|by_name|setup)(\/|$)/.test(path)

/** Extract everything the dropdowns, presets and variables need from a partial tree */
export function extractStructure(root: OscQueryNode): ProjectStructure {
	const common = extractCommon(root, DIALECT)

	const markerSet = new Set<string>()
	const cues: Record<number, CueInfo[]> = {}
	const scenes: Record<number, CueInfo[]> = {}
	let columns = 0
	let rows = 0
	for (const bank of common.banks) {
		for (const name of childNames(root, `/timelines/Bank-${bank}/conductor/markers`)) {
			if (name !== 'go_to_marker_by_name') markerSet.add(name)
		}
		const cells = parseSetup(findNode(root, `/timelines/Bank-${bank}/setup`)?.VALUE)
			.map(({ name, column, row, color }) => ({ name, column, row, color }))
			.sort((a, b) => a.column - b.column || a.row - b.row)
		cues[bank] = cells.filter((c) => c.row > 0)
		scenes[bank] = cells.filter((c) => c.row === 0)
		for (const c of cells) {
			columns = Math.max(columns, c.column)
			rows = Math.max(rows, c.row)
		}
	}

	return {
		...common,
		cues,
		scenes,
		columns: columns || EMPTY_COMMON.columns,
		rows: rows || EMPTY_COMMON.rows,
		params: collectParams(root, skipParam),
		markers: [...markerSet].sort(byName),
	}
}
