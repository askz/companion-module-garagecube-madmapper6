import type { JsonValue, OSCMetaArgument } from '@companion-module/base'

export type OscValue = number | string | boolean | null

export interface OscMessage {
	address: string
	args: OscValue[]
}

/**
 * Minimal OSC 1.0 decoder, used for the optional feedback port.
 * Handles messages and (nested) bundles with the common type tags.
 */
export function decodeOsc(buffer: Buffer): OscMessage[] {
	const out: OscMessage[] = []
	decodePacket(buffer, out, 0)
	return out
}

function decodePacket(buf: Buffer, out: OscMessage[], depth: number): void {
	if (depth > 8 || buf.length === 0) return
	if (buf[0] === 0x23 /* # */) {
		const [tag, afterTag] = readString(buf, 0)
		if (tag !== '#bundle') return
		let offset = afterTag + 8 // skip time tag
		while (offset + 4 <= buf.length) {
			const size = buf.readInt32BE(offset)
			offset += 4
			if (size <= 0 || offset + size > buf.length) return
			decodePacket(buf.subarray(offset, offset + size), out, depth + 1)
			offset += size
		}
		return
	}
	const message = decodeMessage(buf)
	if (message) out.push(message)
}

function decodeMessage(buf: Buffer): OscMessage | null {
	let offset = 0
	const [address, afterAddress] = readString(buf, offset)
	if (!address.startsWith('/')) return null
	offset = afterAddress
	if (offset >= buf.length) return { address, args: [] }

	const [typeTags, afterTags] = readString(buf, offset)
	if (!typeTags.startsWith(',')) return { address, args: [] }
	offset = afterTags

	const args: OscValue[] = []
	for (const tag of typeTags.slice(1)) {
		switch (tag) {
			case 'i':
				args.push(buf.readInt32BE(offset))
				offset += 4
				break
			case 'f':
				args.push(roundFloat(buf.readFloatBE(offset)))
				offset += 4
				break
			case 'd':
				args.push(buf.readDoubleBE(offset))
				offset += 8
				break
			case 'h':
				args.push(Number(buf.readBigInt64BE(offset)))
				offset += 8
				break
			case 't':
				offset += 8
				break
			case 's':
			case 'S': {
				const [s, next] = readString(buf, offset)
				args.push(s)
				offset = next
				break
			}
			case 'c':
				args.push(String.fromCharCode(buf.readInt32BE(offset)))
				offset += 4
				break
			case 'r': {
				// RGBA colour, exposed as #rrggbbaa
				const hex = buf.subarray(offset, offset + 4).toString('hex')
				args.push(`#${hex}`)
				offset += 4
				break
			}
			case 'm':
				offset += 4
				break
			case 'b': {
				const size = buf.readInt32BE(offset)
				offset += 4 + pad4(size)
				args.push(null)
				break
			}
			case 'T':
				args.push(true)
				break
			case 'F':
				args.push(false)
				break
			case 'N':
			case 'I':
				args.push(null)
				break
			default:
				// Unknown type tag: we can't know its size, stop here
				return { address, args }
		}
		if (offset > buf.length) break
	}
	return { address, args }
}

function readString(buf: Buffer, offset: number): [string, number] {
	let end = offset
	while (end < buf.length && buf[end] !== 0) end++
	const s = buf.toString('utf8', offset, end)
	return [s, offset + pad4(end - offset + 1)]
}

function pad4(n: number): number {
	return (n + 3) & ~3
}

/** Floats come from 32-bit values: trim the noise (0.30000001192 -> 0.3) */
function roundFloat(value: number): number {
	return Math.round(value * 1e6) / 1e6
}

/** Reduce a list of OSC values to a single state value */
export function argsToValue(args: unknown[]): JsonValue | undefined {
	const clean = args.filter((a) => a !== undefined) as JsonValue[]
	if (clean.length === 0) return undefined
	if (clean.length === 1) return clean[0]
	return clean
}

/**
 * Parse the free-text argument list of the "Custom OSC message" action.
 *   f:0.5  -> float      i:3 -> integer     s:hello -> string
 *   "two words"          -> string (quotes allow spaces)
 *   true / false         -> boolean (encoded according to the module config)
 *   1.5 -> float, 3 -> integer, anything else -> string
 */
export function parseArgString(input: string, boolType: 'int' | 'float'): OSCMetaArgument[] {
	const args: OSCMetaArgument[] = []
	const re = /([ifsb]:)?"([^"]*)"|(\S+)/g
	let match: RegExpExecArray | null
	while ((match = re.exec(input)) !== null) {
		if (match[2] !== undefined) {
			const prefix = match[1]
			if (prefix === 'i:' || prefix === 'f:' || prefix === 'b:') {
				args.push(typedArg(prefix[0], match[2], boolType))
			} else {
				args.push({ type: 's', value: match[2] })
			}
			continue
		}
		const token = match[3]
		const typed = /^([ifsb]):(.*)$/s.exec(token)
		if (typed) {
			args.push(typedArg(typed[1], typed[2], boolType))
			continue
		}
		if (/^(true|false)$/i.test(token)) {
			args.push(boolArg(token.toLowerCase() === 'true', boolType))
		} else if (/^[-+]?\d+$/.test(token)) {
			args.push({ type: 'i', value: parseInt(token, 10) })
		} else if (/^[-+]?(\d+\.\d*|\.\d+|\d+(\.\d*)?e[-+]?\d+)$/i.test(token)) {
			args.push({ type: 'f', value: parseFloat(token) })
		} else {
			args.push({ type: 's', value: token })
		}
	}
	return args
}

function typedArg(type: string, raw: string, boolType: 'int' | 'float'): OSCMetaArgument {
	switch (type) {
		case 'i':
			return { type: 'i', value: Math.round(Number(raw)) || 0 }
		case 'f':
			return { type: 'f', value: Number(raw) || 0 }
		case 'b':
			return boolArg(/^(1|true|on|yes)$/i.test(raw.trim()), boolType)
		default:
			return { type: 's', value: raw }
	}
}

export function boolArg(value: boolean, boolType: 'int' | 'float'): OSCMetaArgument {
	return boolType === 'float' ? { type: 'f', value: value ? 1 : 0 } : { type: 'i', value: value ? 1 : 0 }
}

/** Interpret any state value as a boolean */
export function isTruthy(value: JsonValue | undefined): boolean {
	if (Array.isArray(value)) return isTruthy(value[0])
	if (typeof value === 'boolean') return value
	if (typeof value === 'number') return value >= 0.5
	if (typeof value === 'string') return /^(1|true|on|yes)$/i.test(value.trim())
	return false
}
