import type { Choice, CueTarget } from './util.js'

/**
 * What differs between MadMapper 5 and MadMapper 6 for the features both have.
 * Each module describes its version in src/dialect.ts; everything in src/common uses only this.
 */
export interface Dialect {
	/** "MadMapper 5" / "MadMapper 6" */
	product: string
	/** Text of the connection status preset */
	statusText: string
	/** "/medias" (5) or "/media" (6) */
	mediaRoot: string
	/** "/application/medias" (5) or "/application/media" (6) */
	appMediaRoot: string
	/** Address holding the active bank name ("Bank-1"), with the bank list in its RANGE VALS */
	activeBankPath: string
	/** Root of a bank: "/cues/Bank-N" (5) or "/timelines/Bank-N" (6) */
	bankPath(bank: unknown): string
	mediaTypes: Choice[]
	/** Outputs that can save a snapshot / ILDA frame */
	snapshotKinds: Choice[]
	/** Outputs whose settings the "output setting is on" feedback can read */
	outputKinds: Choice[]
	/** Rows of a column in the cue grid */
	maxCueRow: number
	/** True when the scene of the current column can be played ("current" in the scene column list) */
	sceneInCurrentColumn: boolean
	/** Address that starts a cue or a scene (a trigger) */
	cuePath(t: CueTarget): string
	/** Cue grid navigation commands (next / previous cue, column…) */
	navigation: Choice[]
	navigationPath(bank: unknown, command: string): string
	/**
	 * True when MadMapper reports which cues are playing (6).
	 * MadMapper 5 does not: the "playing" feedbacks then follow the last cue started from Companion.
	 */
	reportsCueState: boolean
}
