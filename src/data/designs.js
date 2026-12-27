// 디자인 회의 시안 — 새 시안은 DESIGN_ROUNDS 끝에 한 덩어리 더하면 된다(화면엔 마지막 것). 그림: designs/<id>/<k>_<view>.jpg
export const DESIGN_VIEWS = { today: '오늘 화면', play: '운동 중' };
export const DESIGN_ROUNDS = [{ id: 'r1', title: '오늘 화면·운동 중 화면', options: [
  { k: 'A', name: '링크 나이트', desc: '어두운 경기장, 트랙 모양 시간' },
  { k: 'B', name: '아이스 에디토리얼', desc: '흰 얼음, 큰 글씨 프로그램표' },
  { k: 'C', name: '성장 여정', desc: '이번 주 기록과 다음 급수' },
  { k: 'D', name: '경기 중계', desc: 'TV 중계처럼 전광판 점수표' },
  { k: 'E', name: '오늘의 플레이리스트', desc: '음악 재생목록처럼' },
  { k: 'F', name: '연습 노트', desc: '손글씨 연습 노트와 사진' } ] }];
export const designImg = (round, k, view) => `designs/${round.id}/${k}_${view}.jpg`;
