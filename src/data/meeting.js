// 디자인 회의 웹(meeting.html)의 층 가운데 결정 카드에 없는 것: 새 기능 후보, 카드마다 보여 줄 장면, 말하기 예시.
export const SCENES = { home: '첫 화면', today: '오늘 운동', play: '운동 중', rest: '쉬는 시간', next: '넘어갈 때', hard: '힘들 때', finish: '끝난 뒤' };

// 카드(또는 새 기능)를 열면 미리보기에 뜨는 장면
export const SCENE_OF = {
  look: 'today', light: 'today', color: 'today', busy: 'today', friend: 'today', home: 'home', menu: 'home', list: 'today', order: 'today', button: 'today',
  big: 'play', tone: 'play', time: 'play', next: 'next', hard: 'hard', rest: 'rest', finish: 'finish',
};

// 고른 보기의 차이가 보이는 장면이 카드 기본 장면과 다를 때
const SCENE_BY = { light: { D: 'play' }, friend: { C: 'play', D: 'rest', E: 'play' }, next: { E: 'play' } };
export const sceneOf = (id, k) => SCENE_BY[id]?.[k] ?? SCENE_OF[id];

export const FEATURE_MAX = 3;
// 지금 앱에 없는 것만 둔다. 앱에 만들어지면 여기서 뺀다.
export const FEATURES = [
  { id: 'music', scene: 'play', name: '내가 고른 음악 틀기', desc: '운동할 때 좋아하는 음악이 나와요.' },
  { id: 'voice', scene: 'next', name: '말로 넘기기', desc: '멀리서 "다음"이라고 말하면 넘어가요.' },
  { id: 'myset', scene: 'today', name: '내 운동 묶음 만들기', desc: '좋아하는 동작을 모아 이름을 붙여요.' },
  { id: 'dday', scene: 'home', name: '기다리는 날까지 며칠', desc: '중요한 날을 적으면 남은 날을 세 줘요.' },
  { id: 'duo', scene: 'play', name: '둘이 번갈아 하기', desc: '가족과 한 동작씩 차례로 해요.' },
  { id: 'month', scene: 'finish', name: '한 달 동안 달라진 점', desc: '늘어난 기록을 그래프로 보여 줘요.' },
];

export const SAY_EXAMPLES = {
  feel: ['글씨가 더 컸으면 좋겠어요. 멀리서도 읽고 싶어서요.', '이 색은 좋은데 조금 더 연했으면 좋겠어요.'],
  screen: ['A와 B를 섞고 싶어요. 하나는 모양이 좋고, 하나는 쓰기 쉬워서요.', '이 단추는 더 아래에 있으면 좋겠어요.'],
  use: ['숨이 찰 때는 화면을 안 만지고 싶어요.', '세 번째 세트가 제일 힘들어서 그때 도와주면 좋겠어요.'],
  detail: ['말투는 짧은 게 좋은데 칭찬은 길어도 돼요.', '끝나기 3초 전에 색이 바뀌면 좋겠어요.'],
  new: ['스핀을 몇 바퀴 돌았는지 적어 두고 싶어요. 늘어나는 걸 보고 싶어서요.', '운동하기 싫은 날에는 아주 짧은 운동을 골라 주면 좋겠어요.'],
  done: ['다 좋은데 시작 단추만 조금 작게 해 주세요.', '운동 중 화면이 제일 마음에 들어요. 그건 바꾸지 마세요.'],
};
