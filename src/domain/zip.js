// zip 묶음 → 안에 든 영상 목록. 목록만 먼저 읽고 영상은 open() 할 때 하나씩 꺼내, 큰 묶음도 메모리에 다 올리지 않는다.
const VIDEO = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };
const FULL = 0xffffffff; // 이 값이면 진짜 숫자는 zip64 칸에 있다

const view = async (blob, from, to) => new DataView(await blob.slice(from, to).arrayBuffer());
const u64 = (v, at) => Number(v.getBigUint64(at, true));
const need = ok => { if (!ok) throw new Error('zip 을 읽을 수 없음'); };

function decodeName(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('euc-kr').decode(bytes); } // 윈도우 기본 압축
}

async function directory(blob) {
  const base = Math.max(0, blob.size - 65557); // 끝 표시 22바이트 + 메모 최대 65535
  const v = await view(blob, base, blob.size);
  let at = v.byteLength - 22;
  while (at >= 0 && v.getUint32(at, true) !== 0x06054b50) at--;
  need(at >= 0);
  let count = v.getUint16(at + 10, true), size = v.getUint32(at + 12, true), start = v.getUint32(at + 16, true);
  if (at >= 20 && v.getUint32(at - 20, true) === 0x07064b50) {
    const end = u64(v, at - 12), e = await view(blob, end, end + 56);
    need(e.byteLength === 56 && e.getUint32(0, true) === 0x06064b50);
    count = u64(e, 32); size = u64(e, 40); start = u64(e, 48);
  }
  need(start + size <= blob.size);
  return { count, dir: await view(blob, start, start + size) };
}

export async function listZip(blob) {
  const { count, dir } = await directory(blob), out = [];
  for (let i = 0, p = 0; i < count; i++) {
    need(p + 46 <= dir.byteLength && dir.getUint32(p, true) === 0x02014b50);
    const method = dir.getUint16(p + 10, true), nameLen = dir.getUint16(p + 28, true), extraLen = dir.getUint16(p + 30, true);
    let packed = dir.getUint32(p + 20, true), size = dir.getUint32(p + 24, true), offset = dir.getUint32(p + 42, true);
    const path = decodeName(new Uint8Array(dir.buffer, p + 46, nameLen));
    const extraEnd = p + 46 + nameLen + extraLen;
    for (let x = p + 46 + nameLen; x + 4 <= extraEnd; x += 4 + dir.getUint16(x + 2, true)) {
      if (dir.getUint16(x, true) !== 1) continue;
      let q = x + 4;
      if (size === FULL) { size = u64(dir, q); q += 8; }
      if (packed === FULL) { packed = u64(dir, q); q += 8; }
      if (offset === FULL) offset = u64(dir, q);
      break;
    }
    p = extraEnd + dir.getUint16(p + 32, true);

    const name = path.split(/[\\/]/).pop();
    const type = VIDEO[/\.(\w+)$/.exec(name)?.[1].toLowerCase()];
    if (!type || name.startsWith('._') || path.startsWith('__MACOSX/')) continue;
    out.push({ name, size, open: () => extract(blob, { method, packed, size, offset, type }) });
  }
  return out;
}

async function extract(blob, { method, packed, size, offset, type }) {
  const h = await view(blob, offset, offset + 30);
  need(h.byteLength === 30 && h.getUint32(0, true) === 0x04034b50 && (method === 0 || method === 8));
  const from = offset + 30 + h.getUint16(26, true) + h.getUint16(28, true);
  const raw = blob.slice(from, from + packed);
  const data = await (method ? new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))) : raw).arrayBuffer();
  need(data.byteLength === size); // 받다 만 묶음의 반쪽 영상을 저장하지 않게
  return new Blob([data], { type });
}
