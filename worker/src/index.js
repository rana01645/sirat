// The family streak: a family's streak goes on as long as somebody in it learns each day.
//
//   POST   /api/families        {name}        → start a family
//   POST   /api/families/join   {name, code}  → join one
//   GET    /api/family                        → its state
//   POST   /api/family/days     {day}         → I learned on this day
//   DELETE /api/family                        → leave it
//
// The first two return a token, sent as `Authorization: Bearer …` with the others.

const CODE_LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // none that look alike
const CODE_LENGTH = 8;
const MAX_MEMBERS = 15;
const MAX_NAME_LENGTH = 30;
const MAX_STREAK = 1000; // days looked back
const DAY_MS = 24 * 60 * 60 * 1000;

class ApiError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

const randomCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(CODE_LENGTH * 4)))
    .filter((n) => n < 256 - (256 % CODE_LETTERS.length)) // keeps every letter equally likely
    .slice(0, CODE_LENGTH)
    .map((n) => CODE_LETTERS[n % CODE_LETTERS.length])
    .join('');

const hex = (bytes) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
const hash = async (text) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

function readName(value) {
  const name = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  if (!name || name.length > MAX_NAME_LENGTH) throw new ApiError(400, 'bad_name');
  return name;
}

/** Everybody's "today" is within a day of UTC's; yesterday may still be waiting to be sent. */
function readDay(value) {
  const time = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(value) : NaN;
  if (!(Math.abs(time - Date.now()) <= 3 * DAY_MS)) throw new ApiError(400, 'bad_day');
  return value;
}

async function readBody(request) {
  try {
    const body = await request.json();
    if (body && typeof body === 'object') return body;
  } catch {
    // falls through
  }
  throw new ApiError(400, 'bad_json');
}

async function limit(request, env) {
  const { success } = await env.JOIN_LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'local' });
  if (!success) throw new ApiError(429, 'slow_down');
}

async function addMember(env, familyId, name) {
  const token = hex(crypto.getRandomValues(new Uint8Array(24)));
  // In one statement, so that two people joining at once can't go over the limit
  const added = await env.DB.prepare(
    `INSERT INTO members (family_id, name, token_hash)
     SELECT ?1, ?2, ?3 WHERE (SELECT COUNT(*) FROM members WHERE family_id = ?1) < ?4`
  ).bind(familyId, name, await hash(token), MAX_MEMBERS).run();
  if (added.meta.changes === 0) throw new ApiError(409, 'family_full');
  return token;
}

async function startFamily(request, env) {
  await limit(request, env);
  const name = readName((await readBody(request)).name);
  const family = await env.DB.prepare('INSERT INTO families (code) VALUES (?) RETURNING id')
    .bind(randomCode()).first();
  return { token: await addMember(env, family.id, name) };
}

async function joinFamily(request, env) {
  await limit(request, env);
  const body = await readBody(request);
  const name = readName(body.name);
  const code = String(body.code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const family = await env.DB.prepare('SELECT id FROM families WHERE code = ?').bind(code).first();
  if (!family) throw new ApiError(404, 'no_such_family');
  return { token: await addMember(env, family.id, name) };
}

async function whoIs(request, env) {
  const token = /^Bearer ([0-9a-f]{48})$/.exec(request.headers.get('Authorization') ?? '')?.[1];
  const member = token && await env.DB.prepare('SELECT id, family_id FROM members WHERE token_hash = ?')
    .bind(await hash(token)).first();
  if (!member) throw new ApiError(401, 'not_a_member');
  return member;
}

/** Days in a row, ending with the latest one. The app decides whether that is recent enough. */
function streakOf(days) {
  let streak = 0;
  while (streak < days.length && Date.parse(days[0]) - Date.parse(days[streak]) === streak * DAY_MS) streak++;
  return streak;
}

async function familyState(env, member) {
  const [family, members, days] = await env.DB.batch([
    env.DB.prepare('SELECT code FROM families WHERE id = ?').bind(member.family_id),
    env.DB.prepare('SELECT id, name, last_day FROM members WHERE family_id = ? ORDER BY id').bind(member.family_id),
    env.DB.prepare('SELECT day FROM family_days WHERE family_id = ? ORDER BY day DESC LIMIT ?')
      .bind(member.family_id, MAX_STREAK),
  ]);
  const list = days.results.map((r) => r.day);
  return {
    code: family.results[0].code,
    streak: streakOf(list),
    lastDay: list[0] ?? null,
    members: members.results.map((m) => ({ name: m.name, lastDay: m.last_day, isMe: m.id === member.id })),
  };
}

async function addDay(request, env, member) {
  const day = readDay((await readBody(request)).day);
  await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO family_days (family_id, day) VALUES (?, ?)').bind(member.family_id, day),
    env.DB.prepare("UPDATE members SET last_day = MAX(COALESCE(last_day, ''), ?) WHERE id = ?").bind(day, member.id),
  ]);
  return familyState(env, member);
}

async function leaveFamily(env, member) {
  const empty = '(SELECT COUNT(*) FROM members WHERE family_id = ?1) = 0';
  await env.DB.batch([
    env.DB.prepare('DELETE FROM members WHERE id = ?').bind(member.id),
    env.DB.prepare(`DELETE FROM family_days WHERE family_id = ?1 AND ${empty}`).bind(member.family_id),
    env.DB.prepare(`DELETE FROM families WHERE id = ?1 AND ${empty}`).bind(member.family_id),
  ]);
  return { left: true };
}

async function route(request, env) {
  switch (`${request.method} ${new URL(request.url).pathname}`) {
    case 'POST /api/families': return startFamily(request, env);
    case 'POST /api/families/join': return joinFamily(request, env);
    case 'GET /api/family': return familyState(env, await whoIs(request, env));
    case 'POST /api/family/days': return addDay(request, env, await whoIs(request, env));
    case 'DELETE /api/family': return leaveFamily(env, await whoIs(request, env));
    default: throw new ApiError(404, 'not_found');
  }
}

export default {
  async fetch(request, env) {
    const headers = { 'Cache-Control': 'no-store' };
    // On sirat.bd the app and this API share an origin; only local development needs CORS
    if (env.ALLOWED_ORIGIN) {
      headers['Access-Control-Allow-Origin'] = env.ALLOWED_ORIGIN;
      headers['Access-Control-Allow-Headers'] = 'Authorization, Content-Type';
      headers['Access-Control-Allow-Methods'] = 'GET, POST, DELETE';
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    }
    try {
      return Response.json(await route(request, env), { headers });
    } catch (err) {
      if (err instanceof ApiError) return Response.json({ error: err.message }, { status: err.status, headers });
      console.error(err);
      return Response.json({ error: 'server_error' }, { status: 500, headers });
    }
  },
};
