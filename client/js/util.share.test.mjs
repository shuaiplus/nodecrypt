import test from 'node:test';
import assert from 'node:assert/strict';
import { buildShareUrl, parseShareLink } from './util.share.js';

test('share credentials stay in the fragment and round-trip special characters', () => {
	const url = new URL(buildShareUrl('https://chat.example', '/', '房间 & 名称', 'p@ss word#?'));
	assert.equal(url.search, '');
	assert.equal(url.pathname, '/');
	assert.deepEqual(parseShareLink(url.search, url.hash), {
		kind: 'share',
		roomName: '房间 & 名称',
		password: 'p@ss word#?'
	});
});

test('a room without a password omits the password parameter', () => {
	const url = new URL(buildShareUrl('https://chat.example', '/app', 'room', ''));
	assert.equal(url.search, '');
	assert.equal(new URLSearchParams(url.hash.slice(1)).has('p'), false);
	assert.deepEqual(parseShareLink(url.search, url.hash), {
		kind: 'share',
		roomName: 'room',
		password: ''
	});
});

test('all legacy query formats are rejected without returning credentials', () => {
	for (const search of ['?r=abc&p=def', '?p=def', '?node=room&pwd=secret', '?node=room']) {
		assert.deepEqual(parseShareLink(search, ''), { kind: 'legacy' });
	}
});

test('a legacy query wins over any fragment', () => {
	assert.deepEqual(parseShareLink('?pwd=secret', '#v=2&room=room&password=pw'), { kind: 'legacy' });
});

test('invalid or unknown fragments do not return credentials', () => {
	assert.deepEqual(parseShareLink('', '#v=1&room=room&password=pw'), { kind: 'invalid' });
	assert.deepEqual(parseShareLink('', '#v=2&password=pw'), { kind: 'invalid' });
	assert.deepEqual(parseShareLink('', '#v=2&room=%20'), { kind: 'invalid' });
	assert.deepEqual(parseShareLink('', '#help'), { kind: 'none' });
	assert.deepEqual(parseShareLink('?utm=1', ''), { kind: 'none' });
});


test('V3 uses Base64 shifted by three in the fragment only', () => {
	const url = buildShareUrl('https://chat.example', '/', 'a', 'b');
	assert.equal(url, 'https://chat.example/#v=3&r=%5CT%40%40&p=%5Cj%40%40');
	assert.deepEqual(parseShareLink('?p=x', new URL(url).hash), { kind: 'legacy' });
});

test('reject V2 even with valid room and password or V3 fields', () => {
	for (const hash of ['#v=2&room=abc&password=a%2Bb', '#v=2&room=abc', '#v=2&r=%5CT%40%40']) {
		assert.deepEqual(parseShareLink('', hash), { kind: 'invalid' });
	}
});

test('V3 preserves Unicode and password whitespace', () => {
	const password = ' 🔒中文 +#&% ';
	const url = new URL(buildShareUrl('https://chat.example', '/', '房间', password));
	assert.equal(parseShareLink('', url.hash).password, password);
});

test('reject malformed, duplicate or mixed V3 fields', () => {
	for (const suffix of ['&p=!', '&p=', '&p=2z@@', '&password=x', '&r=x', '&v=2']) {
		assert.deepEqual(parseShareLink('', '#v=3&r=%5CT%40%40' + suffix), { kind: 'invalid' });
	}
});
