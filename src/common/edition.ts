import type { CompanionPresetDefinitions, CompanionPresetSection, InstanceTypes } from '@companion-module/base'

/** "light" exposes only the actions and feedbacks a module lists as light; "full" exposes everything */
export type Edition = 'full' | 'light'

export type LightSet = {
	actions: ReadonlySet<string>
	feedbacks: ReadonlySet<string>
}

/** Keep the definitions whose id is in `allowed`; in the full edition (or without a set), keep all of them */
export function filterDefinitions<T extends object>(defs: T, edition: Edition, allowed: ReadonlySet<string>): T {
	if (edition !== 'light') return defs
	return Object.fromEntries(Object.entries(defs).filter(([id]) => allowed.has(id))) as T
}

type AnyPreset = {
	steps?: {
		down?: { actionId: string }[]
		up?: { actionId: string }[]
		[k: string]: unknown
	}[]
	feedbacks?: { feedbackId: string }[]
}

/**
 * Light edition: drop the presets that use an action or a feedback outside the light set,
 * then the groups and sections left empty.
 */
export function filterPresets<S extends InstanceTypes>(
	sections: CompanionPresetSection<S>[],
	presets: CompanionPresetDefinitions<S>,
	edition: Edition,
	light: LightSet,
): {
	sections: CompanionPresetSection<S>[]
	presets: CompanionPresetDefinitions<S>
} {
	if (edition !== 'light') return { sections, presets }

	const kept: Record<string, unknown> = {}
	for (const [id, def] of Object.entries(presets)) {
		const p = def as unknown as AnyPreset
		const actions = (p.steps ?? []).flatMap((s) => [...(s.down ?? []), ...(s.up ?? [])])
		const ok =
			actions.every((a) => light.actions.has(a.actionId)) &&
			(p.feedbacks ?? []).every((f) => light.feedbacks.has(f.feedbackId))
		if (ok) kept[id] = def
	}

	const out: CompanionPresetSection<S>[] = []
	for (const section of sections) {
		const definitions: unknown[] = []
		for (const d of section.definitions as unknown[]) {
			if (typeof d === 'string') {
				if (d in kept) definitions.push(d)
				continue
			}
			const group = d as { presets?: unknown }
			if (Array.isArray(group.presets)) {
				const ids = group.presets.filter((x) => typeof x !== 'string' || x in kept)
				if (ids.length) definitions.push({ ...group, presets: ids })
			} else {
				definitions.push(d)
			}
		}
		if (definitions.length) out.push({ ...section, definitions } as CompanionPresetSection<S>)
	}
	return { sections: out, presets: kept as CompanionPresetDefinitions<S> }
}
