// 가족 연결 상태 한 줄 (설정·엄마 화면이 함께 씀)
const TEXT = {
  off: '아직 연결하지 않았어요',
  syncing: '맞추는 중이에요',
  offline: '인터넷이 없어요. 연결되면 저절로 맞춰요',
  signedOut: '로그인이 풀렸어요. 설정에서 다시 로그인해 주세요',
  denied: '이 계정은 가족으로 등록되지 않았어요. 서버 규칙을 확인해 주세요',
  full: '저장 공간이 부족해서 맞추지 못했어요',
  failed: '서버가 대답하지 않아요. 잠시 뒤 저절로 다시 해요',
};
export function SYNC_KO({ state = 'off', okAt = null } = {}) {
  if (state !== 'ok') return TEXT[state] ?? TEXT.failed;
  const d = new Date(okAt), p = n => String(n).padStart(2, '0');
  return `가족 저장소와 맞췄어요 (${p(d.getHours())}:${p(d.getMinutes())})`;
}

export const LOGIN_KO = {
  badLogin: '이메일이나 비밀번호가 달라요',
  tooMany: '너무 여러 번 틀렸어요. 조금 뒤에 다시 해 주세요',
  offline: '인터넷이 없어요. 연결한 뒤 다시 해 주세요',
  full: '저장 공간이 부족해요',
  failed: '서버가 대답하지 않아요. 조금 뒤에 다시 해 주세요',
};
