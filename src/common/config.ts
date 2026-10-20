import { Regex, type SomeCompanionConfigField } from '@companion-module/base'
import type { Edition } from './edition.js'

export type ModuleConfig = {
	/** "light" shows a reduced set of actions and feedbacks, "full" all of them */
	edition: Edition

	/** MadMapper found through Bonjour (its OSC Query server, "host:port"); empty = typed IP */
	bonjourHost: string
	/** IP address of the computer running MadMapper */
	host: string
	/** UDP port MadMapper listens on for OSC (Preferences > OSC / MIDI) */
	port: number
	/** How boolean values (play, freeze, enabled…) are encoded on the wire */
	boolType: 'int' | 'float'
	/** What to send with trigger-only addresses (restart, tap, next…) */
	triggerArg: 'none' | 'one'
	/** Poll MadMapper's OSC Query server to get live state (feedbacks / variables) */
	oscQueryEnabled: boolean
	/** TCP port of MadMapper's OSC Query (HTTP) server */
	oscQueryPort: number
	/** Polling interval for OSC Query, in milliseconds */
	pollInterval: number
	/** Local UDP port to receive OSC feedback sent by MadMapper (0 = disabled) */
	feedbackPort: number
}

export const DEFAULT_CONFIG: ModuleConfig = {
	edition: 'light',
	bonjourHost: '',
	host: '127.0.0.1',
	port: 8010,
	boolType: 'int',
	triggerArg: 'none',
	oscQueryEnabled: true,
	oscQueryPort: 8010,
	pollInterval: 500,
	feedbackPort: 0,
}

/** Fill in any missing field (older saved configs, hand-edited configs…) */
export function normalizeConfig(config: Partial<ModuleConfig> | undefined): ModuleConfig {
	const c = { ...DEFAULT_CONFIG, ...(config ?? {}) }
	c.port = clampInt(c.port, 1, 65535, DEFAULT_CONFIG.port)
	c.oscQueryPort = clampInt(c.oscQueryPort, 1, 65535, DEFAULT_CONFIG.oscQueryPort)
	c.pollInterval = clampInt(c.pollInterval, 100, 60000, DEFAULT_CONFIG.pollInterval)
	c.feedbackPort = clampInt(c.feedbackPort, 0, 65535, 0)
	// no longer offered in the settings: a value saved by an older version must not linger
	c.boolType = DEFAULT_CONFIG.boolType
	c.triggerArg = DEFAULT_CONFIG.triggerArg
	c.edition = c.edition === 'full' ? 'full' : 'light'
	c.host = String(c.host ?? '').trim() || DEFAULT_CONFIG.host
	c.bonjourHost = typeof c.bonjourHost === 'string' ? c.bonjourHost.trim() : ''
	return c
}

/**
 * Where to send OSC and where to read OSC Query.
 * A MadMapper picked through Bonjour gives the host and the OSC Query port; the OSC input port stays the typed one.
 */
export function resolveTargets(c: ModuleConfig): {
	host: string
	oscPort: number
	queryPort: number
} {
	const m = /^(.*):(\d+)$/.exec(c.bonjourHost)
	if (m && m[1]) {
		return {
			host: m[1].replace(/^\[|\]$/g, ''),
			oscPort: c.port,
			queryPort: parseInt(m[2], 10),
		}
	}
	return { host: c.host, oscPort: c.port, queryPort: c.oscQueryPort }
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
	const n = Math.round(Number(value))
	if (!Number.isFinite(n)) return fallback
	return Math.min(max, Math.max(min, n))
}

/** Choice offered by the modules that have a light edition */
export const EDITION_FIELD: SomeCompanionConfigField = {
	type: 'dropdown',
	id: 'edition',
	label: 'Edition',
	description:
		'Light shows a reduced set of actions and feedbacks. Buttons that use something outside it stop working when you switch from Full to Light.',
	width: 12,
	default: 'light',
	choices: [
		{ id: 'full', label: 'Full (all actions and feedbacks)' },
		{ id: 'light', label: 'Light (reduced set)' },
	],
}

export function GetConfigFields(withEdition = false): SomeCompanionConfigField[] {
	return [
		...(withEdition ? [EDITION_FIELD] : []),
		{
			type: 'static-text',
			id: 'info',
			label: 'MadMapper',
			width: 12,
			value:
				"Commands go to MadMapper's OSC input port (Preferences > OSC, usually 8010). " +
				'Live state (lists, feedbacks, variables) is read from its OSC Query server, which MadMapper opens next to its OSC input port (same port or the next one, see the help) ' +
				'and announces through Bonjour when "Enable Bonjour Discovery" is checked.',
		},
		{
			type: 'bonjour-device',
			id: 'bonjourHost',
			label: 'MadMapper on the network (Bonjour)',
			width: 6,
		},
		{
			type: 'textinput',
			id: 'host',
			label: 'MadMapper IP address',
			width: 8,
			default: DEFAULT_CONFIG.host,
			regex: Regex.IP,
			isVisibleExpression: '!$(options:bonjourHost)',
		},
		{
			type: 'number',
			id: 'port',
			label: 'OSC input port',
			width: 4,
			min: 1,
			max: 65535,
			default: DEFAULT_CONFIG.port,
		},
		{
			type: 'checkbox',
			id: 'oscQueryEnabled',
			label: 'Read state with OSC Query',
			width: 4,
			default: DEFAULT_CONFIG.oscQueryEnabled,
		},
		{
			type: 'number',
			id: 'oscQueryPort',
			label: 'OSC Query port (8010 or 8011, see the help)',
			width: 4,
			min: 1,
			max: 65535,
			default: DEFAULT_CONFIG.oscQueryPort,
			isVisibleExpression: '$(options:oscQueryEnabled) && !$(options:bonjourHost)',
		},
		{
			type: 'number',
			id: 'pollInterval',
			label: 'Polling interval (ms)',
			width: 4,
			min: 100,
			max: 60000,
			default: DEFAULT_CONFIG.pollInterval,
			isVisibleExpression: '$(options:oscQueryEnabled)',
		},
		{
			type: 'number',
			id: 'feedbackPort',
			label: 'Listen for OSC feedback on port (0 = off)',
			description:
				'Optional. Set the same port as the feedback/output port in MadMapper to receive the values it sends back.',
			width: 6,
			min: 0,
			max: 65535,
			default: DEFAULT_CONFIG.feedbackPort,
		},
	]
}
