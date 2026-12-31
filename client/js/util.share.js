// Share links keep credentials in the URL fragment: browsers do not send
// fragments to servers, unlike query strings.

// Visual obfuscation only. Treat the complete link as a credential.
function shift(text, delta) {
	return text.replace(/[\s\S]/g, c => String.fromCharCode(c.charCodeAt(0) + delta));
}

function encodeField(value) {
	const bytes = new TextEncoder().encode(value);
	return shift(btoa(Array.from(bytes, b => String.fromCharCode(b)).join('')), 3);
}

function decodeField(value) {
	const binary = atob(shift(value, -3));
	if (shift(btoa(binary), 3) !== value) throw new Error('Invalid share field');
	return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
		.decode(Uint8Array.from(binary, c => c.charCodeAt(0)));
}

export function buildShareUrl(origin, pathname, roomName, password = '') {
	const params = new URLSearchParams({ v: '3', r: encodeField(roomName) });
	if (password) params.set('p', encodeField(password));
	return `${origin}${pathname}#${params.toString()}`;
}

export function parseShareLink(search = '', hash = '') {
	const query = new URLSearchParams(search);
	// Old links put the password in the query string; never auto-fill them.
	if (query.has('r') || query.has('p') || query.has('node') || query.has('pwd')) {
		return { kind: 'legacy' };
	}

	const fragment = hash.replace(/^#/, '');
	if (!fragment) return { kind: 'none' };

	const params = new URLSearchParams(fragment);
	const keys = ['v', 'room', 'password', 'r', 'p'];
	if (!keys.some(key => params.has(key))) return { kind: 'none' };
	const invalid = { kind: 'invalid' };
	if (keys.some(key => params.getAll(key).length > 1)) return invalid;

	let roomName, password;
	if (params.get('v') === '3' && !params.has('room') && !params.has('password')) {
		if (!params.get('r') || params.get('p') === '') return invalid;
		try {
			roomName = decodeField(params.get('r'));
			password = params.has('p') ? decodeField(params.get('p')) : '';
		} catch {
			return invalid;
		}
	} else if (params.get('v') === '2' && !params.has('r') && !params.has('p')) {
		roomName = params.get('room');
		password = params.get('password') || '';
	} else {
		return invalid;
	}

	if (!roomName?.trim()) return invalid;
	return { kind: 'share', roomName: roomName.trim(), password };
}
