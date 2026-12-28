// 구글 서버와 말하기 — SDK 없이 REST 로 로그인·받기·올리기만. docs/plans/2026-12-27-family-sync-plan.md 3
// 비밀번호와 이메일은 저장하지 않는다. 갱신 토큰만 이 기기에(local 'sync.auth'), 백업 파일에는 넣지 않는다.
const AUTH = 'sync.auth'; // { uid, refreshToken(로그인이 풀리면 null), role: 'admin' | 'kid' | null }
const TIMEOUT_MS = 20000;
const OVERLAP_MS = 120000; // 서버가 쓰는 중이던 기록을 놓치지 않게 이만큼 겹쳐 받음

const fail = code => Object.assign(new Error(code), { code });

export function createCloud({ config, local, fetch = (...a) => globalThis.fetch(...a), now = () => Date.now() }) {
  const DB = `projects/${config.projectId}/databases/(default)/documents`;
  const STORE = `https://firestore.googleapis.com/v1/${DB}`;
  const record = id => `${DB}/families/main/records/${id}`;
  let token = null; // { id, until } 한 시간짜리 — 기억만 하고 저장하지 않음

  const account = () => local.get(AUTH);
  const signedIn = () => !!account()?.refreshToken;

  async function call(url, { body, headers = {}, method = body ? 'POST' : 'GET' } = {}) {
    let res;
    try {
      res = await fetch(url, { method, headers, body, signal: globalThis.AbortSignal?.timeout?.(TIMEOUT_MS) });
      return { status: res.status, ok: res.ok, data: await res.json() };
    } catch {
      throw fail(res && !res.ok ? 'failed' : 'offline');
    }
  }
  const json = (url, data, headers) => call(url, { body: JSON.stringify(data), headers: { 'content-type': 'application/json', ...headers } });

  async function signIn(email, password) {
    try {
      const r = await json(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${config.apiKey}`, { email, password, returnSecureToken: true });
      if (!r.ok) {
        const m = r.data?.error?.message ?? '';
        return { error: /TOO_MANY/.test(m) ? 'tooMany' : /INVALID|NOT_FOUND|MISSING|DISABLED/.test(m) ? 'badLogin' : 'failed' };
      }
      const saved = local.set(AUTH, { uid: r.data.localId, refreshToken: r.data.refreshToken, role: null });
      if (!saved.ok) return { error: 'full' };
      token = { id: r.data.idToken, until: now() + Number(r.data.expiresIn) * 1000 };
      return { ok: true };
    } catch (e) { return { error: e.code ?? 'failed' }; }
  }

  function signOut() { token = null; local.remove(AUTH); }

  async function idToken() {
    if (token && token.until - now() > 60000) return token.id;
    const mine = account();
    if (!mine?.refreshToken) throw fail('signedOut');
    const r = await call(`https://securetoken.googleapis.com/v1/token?key=${config.apiKey}`, {
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: mine.refreshToken }).toString(),
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    if (account()?.refreshToken !== mine.refreshToken) throw fail('signedOut'); // 기다리는 사이 로그아웃·다른 로그인
    if (!r.ok) {
      if (!/TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|INVALID_REFRESH_TOKEN|INVALID_GRANT/.test(r.data?.error?.message ?? '')) throw fail('failed');
      token = null;
      local.set(AUTH, { ...mine, refreshToken: null });
      throw fail('signedOut');
    }
    local.set(AUTH, { ...mine, refreshToken: r.data.refresh_token });
    token = { id: r.data.id_token, until: now() + Number(r.data.expires_in) * 1000 };
    return token.id;
  }

  async function store(path, data) {
    for (let again = false; ; again = true) {
      const auth = { authorization: `Bearer ${await idToken()}` };
      const r = data ? await json(STORE + path, data, auth) : await call(STORE + path, { headers: auth });
      if (r.status !== 401 || again) return r;
      token = null;
    }
  }
  const errorOf = r => {
    const e = (Array.isArray(r.data) ? r.data[0] : r.data)?.error;
    if (r.status === 403) return fail('denied');
    return fail(r.status === 409 || r.status === 404 || e?.status === 'FAILED_PRECONDITION' ? 'conflict' : 'failed');
  };

  // since 뒤에 바뀐 기록 전부 → { docs: [{ id, json, rev }], at: 다음에 쓸 since }
  async function pull(since) {
    const r = await store('/families/main:runQuery', { structuredQuery: {
      from: [{ collectionId: 'records' }],
      ...(since ? { where: { fieldFilter: { field: { fieldPath: 'at' }, op: 'GREATER_THAN_OR_EQUAL', value: { timestampValue: since } } } } : {}),
    } });
    if (!r.ok) throw errorOf(r);
    const read = Math.min(...r.data.filter(x => x.readTime).map(x => Date.parse(x.readTime)));
    if (!Number.isFinite(read)) throw fail('failed');
    return {
      docs: r.data.filter(x => x.document).map(({ document: d }) => ({ id: d.name.split('/').at(-1), json: d.fields?.json?.stringValue ?? '', rev: d.updateTime })),
      at: new Date(read - OVERLAP_MS).toISOString(),
    };
  }

  // [{ id, json, rev }] 한꺼번에(하나라도 안 맞으면 전부 안 씀) → 새 rev 들. 내가 본 뒤 바뀌었으면 'conflict'
  async function push(list) {
    const r = await store(':commit', { writes: list.map(w => ({
      update: { name: record(w.id), fields: { json: { stringValue: w.json } } },
      updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }],
      currentDocument: w.rev ? { updateTime: w.rev } : { exists: false },
    })) });
    if (!r.ok) throw errorOf(r);
    return r.data.writeResults.map(x => x.updateTime);
  }

  // 관리자만 읽을 수 있는 칸을 읽어 보고 안다(있든 없든 읽히면 관리자)
  async function checkRole() {
    const asked = account()?.uid;
    const r = await store('/families/main/admin/role');
    if (!r.ok && r.status !== 403 && r.status !== 404) throw fail('failed');
    const role = r.status === 403 ? 'kid' : 'admin';
    const mine = account();
    if (mine && mine.uid === asked && mine.role !== role) local.set(AUTH, { ...mine, role }); // 묻는 사이 계정이 바뀌었으면 버림
  }

  return { signIn, signOut, signedIn, account, idToken, pull, push, checkRole };
}
