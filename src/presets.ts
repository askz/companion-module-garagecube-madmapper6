import type ModuleInstance from './main.js'
import { filterPresets } from './common/edition.js'
import { LIGHT } from './light.js'
import { AMBER, BLACK, BLUE, GREEN, GREY, WHITE, commonPresets, style, type Presets } from './common/presets.js'

export function UpdatePresets(self: ModuleInstance): void {
	const v = (name: string): string => `$(${self.label}:${name})`
	const presets: Presets = {}
	const sections = commonPresets(self, presets)

	// ---------------------------------------------------------------------------
	// Conductor, one group per bank (MadMapper 6 only), right after Master

	const conductorGroups = self.structure.banks.map((bank) => {
		const ids: string[] = []
		const add = (key: string, text: string, command: string, bg = GREY, state?: 'playing' | 'paused') => {
			const id = `conductor_${bank}_${key}`
			ids.push(id)
			presets[id] = {
				type: 'simple',
				name: `Bank ${bank}: ${text.replace('\\n', ' ')}`,
				style: style(text, bg),
				steps: [{ down: [{ actionId: 'conductor_transport', options: { bank, command } }], up: [] }],
				feedbacks: state
					? [
							{
								feedbackId: 'conductor_playing',
								options: { bank, state },
								style: { bgcolor: state === 'paused' ? AMBER : GREEN, color: WHITE },
							},
						]
					: [],
			}
		}
		add('toggle', `B${bank}\\nPLAY/PAUSE`, 'toggle', GREY, 'playing')
		add('play', `B${bank}\\nPLAY`, 'play', GREY, 'playing')
		add('pause', `B${bank}\\nPAUSE`, 'pause', GREY, 'paused')
		add('stop', `B${bank}\\nSTOP`, 'stop', GREY)
		add('restart', `B${bank}\\nFROM START`, 'play_from_beginning', GREY)
		add('prev_marker', `B${bank}\\n◀ MARKER`, 'go_to_previous_marker', BLUE)
		add('next_marker', `B${bank}\\nMARKER ▶`, 'go_to_next_marker', BLUE)

		const posId = `conductor_${bank}_position`
		ids.push(posId)
		presets[posId] = {
			type: 'simple',
			name: `Bank ${bank}: state & position`,
			style: style(`B${bank}\\n${v(`bank_${bank}_state`)}\\n${v(`bank_${bank}_position`)}`, BLACK, '14'),
			steps: [],
			feedbacks: [
				{
					feedbackId: 'conductor_playing',
					options: { bank, state: 'playing' },
					style: { bgcolor: GREEN, color: WHITE },
				},
			],
		}

		return { id: `conductor_bank_${bank}`, type: 'simple' as const, name: `Bank ${bank}`, presets: ids }
	})
	sections.splice(1, 0, { id: 'conductor', name: 'Conductor', definitions: conductorGroups })

	const kept = filterPresets(sections, presets, self.config.edition, LIGHT)
	self.setPresetDefinitions(kept.sections, kept.presets)
}
