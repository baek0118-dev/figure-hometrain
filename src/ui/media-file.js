// 고른 영상·음악 파일의 크기와 길이
export const MB = 1024 * 1024;
export const WARN_MB = 100, MAX_MB = 300;
export const fmtMB = b => `${(b / MB).toFixed(b < 10 * MB ? 1 : 0)}MB`;

export function videoDuration(blob) {
  return new Promise(res => {
    const v = document.createElement('video');
    v.preload = 'metadata';
    let timer;
    const done = d => { clearTimeout(timer); v.onloadedmetadata = v.onerror = null; URL.revokeObjectURL(v.src); v.removeAttribute('src'); v.load(); res(d); };
    v.onloadedmetadata = () => done(Number.isFinite(v.duration) ? v.duration : null);
    v.onerror = () => done(null);
    timer = setTimeout(() => done(null), 5000); // 사파리가 메타데이터를 안 줄 때 멈추지 않게, 붙잡은 영상도 놓는다
    v.src = URL.createObjectURL(blob);
  });
}
