// 새 의견의 번호만 중계에 알린다. 중계가 가족 서버에서 글을 읽어 비공개 저장소 Issue 로 올린다(relay/worker.js /v1/opinions).
// 실패한 것은 'new' 로 남아 다음 맞추기 때 다시 간다. 던지지 않는다.
export function createOpinionPost({ repo, cloud, relay, fetch = (...a) => globalThis.fetch(...a) }) {
  let running = null;
  async function run() {
    try {
      const ids = repo.opinions().filter(q => q.status === 'new').map(q => q.id);
      if (!ids.length) return;
      const headers = { authorization: `Bearer ${await cloud.idToken()}`, 'content-type': 'application/json' };
      for (const id of ids) {
        const r = await fetch(`${relay}/v1/opinions`, { method: 'POST', headers, body: JSON.stringify({ id }), signal: AbortSignal.timeout(15000) });
        if (r.status === 404) continue; // 아직 서버에 안 올라간 글
        if (!r.ok) return;
        if (repo.opinions().find(q => q.id === id)?.status === 'new') repo.markOpinions([id], 'sent'); // 그사이 '반영됐어요'가 됐으면 그대로
      }
    } catch { /* 끊김·로그아웃: 다음 맞추기 때 */ }
  }
  return () => (running ??= run().finally(() => { running = null; }));
}
