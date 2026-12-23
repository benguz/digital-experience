// Keep four-character invites distinct from site routes such as /park.
// 0001…0999 refer to the public parks, including overflow rooms.
export const invitePath = /^\/([1-9][a-z0-9]{3}|0[0-9]{3})\/?$/i;

export function newRoom() {
  const alphabet = '23456789abcdefghjkmnpqrstuvwxyz';
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return String(2 + (bytes[0] % 8)) + Array.from(bytes.slice(1), (b) => alphabet[b % alphabet.length]).join('');
}

export function readRoom(url: URL) {
  const code = url.pathname.match(invitePath)?.[1].toLowerCase();
  if (code) {
    if (code.startsWith('0')) return Number(code) > 1 ? 'public-' + Number(code) : 'public';
    return code;
  }
  const legacy = url.searchParams.get('room');
  return legacy && /^[A-Za-z0-9_-]{1,48}$/.test(legacy) ? legacy : undefined;
}

export function roomLink(origin: string, room: string) {
  const number = room === 'public' ? 1 : Number(room.match(/^public-([1-9][0-9]{0,2})$/)?.[1]);
  if (room === 'public' || number > 1) return new URL('/' + String(number).padStart(4, '0'), origin);
  if (/^[1-9][a-z0-9]{3}$/.test(room)) return new URL('/' + room, origin);
  return new URL('/park/?room=' + encodeURIComponent(room), origin);
}
