import type ModuleInstance from './main.js'
import { commonVariableDefinitions, commonVariableValues, round, type VariablesSchema } from './common/variables.js'
import { conductorPath } from './dialect.js'

export type { VariablesSchema }

export function UpdateVariableDefinitions(self: ModuleInstance): void {
	const defs = commonVariableDefinitions(self)
	for (const bank of self.structure.banks) {
		defs[`bank_${bank}_state`] = { name: `Bank ${bank}: conductor state (playing / paused / stopped)` }
		defs[`bank_${bank}_position`] = { name: `Bank ${bank}: conductor position` }
		defs[`bank_${bank}_speed`] = { name: `Bank ${bank}: conductor speed` }
		defs[`bank_${bank}_loop`] = { name: `Bank ${bank}: conductor loop enabled` }
		defs[`bank_${bank}_playing_cues`] = { name: `Bank ${bank}: cues playing (names)` }
	}
	self.setVariableDefinitions(defs)
	UpdateVariableValues(self)
}

export function UpdateVariableValues(self: ModuleInstance, lastSentOnly = false): void {
	if (lastSentOnly) {
		self.setVariableValues({ last_sent: self.lastSent })
		return
	}
	const values = commonVariableValues(self)
	for (const bank of self.structure.banks) {
		const base = conductorPath(bank)
		const playing = self.getBool(`${base}/play`)
		const paused = self.getBool(`${base}/pause`)
		values[`bank_${bank}_state`] = paused ? 'paused' : playing ? 'playing' : 'stopped'
		values[`bank_${bank}_position`] = round(self.getNumber(`${base}/position`), 2)
		values[`bank_${bank}_speed`] = round(self.getNumber(`${base}/speed`), 2)
		values[`bank_${bank}_loop`] = self.getBool(`${base}/loop_enabled`)
		values[`bank_${bank}_playing_cues`] = self
			.cueStatesOf(bank)
			.filter((c) => c.isPlaying)
			.map((c) => c.name)
			.join(', ')
	}
	self.setVariableValues(values)
}
