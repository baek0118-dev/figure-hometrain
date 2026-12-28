// 여러 영상 파일 이름 → 동작 번호 짝짓기. 'W01_이름.mp4' 꼴. '_대안_' 은 따로 고를 영상이라 건너뜀.
// 결과는 index(파일 순서)만 돌려준다 — File 은 화면 쪽이 쥐고 있다.
export function matchClipFiles(names, ids) {
  const byEx = new Map(), skipped = [];
  names.forEach((name, index) => {
    if (/_대안_/.test(name.normalize('NFC'))) return skipped.push({ index, reason: 'alt' });
    const exId = /^([A-Za-z]\d{2})_/.exec(name)?.[1].toUpperCase();
    if (!exId || !ids.has(exId)) return skipped.push({ index, reason: 'noid' });
    if (byEx.has(exId)) skipped.push({ index: byEx.get(exId), reason: 'dup' });
    byEx.set(exId, index);
  });
  return { matched: [...byEx].map(([exId, index]) => ({ index, exId })).sort((a, b) => a.index - b.index), skipped };
}
