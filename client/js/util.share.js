// Share links keep credentials in the URL fragment: browsers do not send
// fragments to servers, unlike query strings.

const SHARE_LINK_VERSION = '2';

export function buildShareUrl(origin, pathname, roomName, password = '') {
	const params = new URLSearchParams({ v: SHARE_LINK_VERSION, room: roomName });
	if (password) params.set('password', password);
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
	if (!params.has('v') && !params.has('room') && !params.has('password')) {
		return { kind: 'none' };
	}

	const roomName = params.get('room');
	if (params.get('v') !== SHARE_LINK_VERSION || !roomName || !roomName.trim()) {
		return { kind: 'invalid' };
	}

	return { kind: 'share', roomName: roomName.trim(), password: params.get('password') || '' };
}
