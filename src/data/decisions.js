// 디자인 결정 카드 — docs/specs/2026-12-28-design-cards-design.md
// 카드를 더하려면 CARDS 에 한 덩어리를 더한다. id 는 저장된 결정과 이어지니 바꾸지 않는다.
// 그림은 테마 색으로 그리는 작은 화면(가로 20em × 세로 14em). 고객 글이 섞이지 않는 고정 글이라 이스케이프하지 않는다.
export const LEVELS = [
  { id: 'feel', name: '앱 느낌', desc: '앱을 처음 열었을 때의 기분이에요' },
  { id: 'screen', name: '화면과 메뉴', desc: '무엇을 어디에 둘지 정해요' },
  { id: 'use', name: '쓰는 방법', desc: '누르면 어떻게 움직일지 정해요' },
  { id: 'detail', name: '작은 것', desc: '작지만 매일 보는 것들이에요' },
];

export const MOCK_CSS = `
.mk{container-type:inline-size;width:100%;aspect-ratio:10/7;overflow:hidden;border-radius:14px;border:1px solid var(--line)}
.mk *{box-sizing:border-box}
.mk>div{font-size:5cqw;width:20em;height:14em;padding:1em;display:flex;flex-direction:column;gap:.6em;background:var(--bg);color:var(--text);text-align:left;line-height:1.25;font-weight:600;white-space:nowrap}
.mk .r{display:flex;gap:.6em;align-items:center}.mk .g{flex:1;min-width:0;min-height:0}.mk .mid{justify-content:center;align-items:center;text-align:center}
.mk .col{display:flex;flex-direction:column;gap:.5em}
.mk .c{background:var(--surface);border-radius:.7em;padding:.6em .7em}
.mk .p{background:var(--accent);color:var(--on-phase);border-radius:.7em;padding:.6em .8em;text-align:center}
.mk .m{color:var(--muted);font-size:.8em}.mk .h{font-size:1.4em;font-weight:730}.mk .a{color:var(--accent)}
.mk .bar{height:.7em;border-radius:1em;background:var(--line);overflow:hidden}.mk .bar i{display:block;height:100%;background:var(--accent);border-radius:1em}
.mk .o{display:flex;align-items:center;justify-content:center;border-radius:50%}
.mk svg{display:block}
@media (prefers-reduced-motion:no-preference){.mk .breathe{animation:mk-b 6s ease-in-out infinite}.mk .fill{animation:mk-f 3s linear infinite}@keyframes mk-b{50%{transform:scale(.72)}}@keyframes mk-f{from{width:0}}}`;

export const NIGHT = '--bg:#101113;--surface:#1c1d21;--text:#ece7df;--muted:#9a958c;--line:#2e2f35;--accent:#f0a35e;--on-phase:#101113';
export const DAY = '--bg:#f2f4f6;--surface:#fff;--text:#191f28;--muted:#6b7684;--line:#e5e8eb;--accent:#3182f6;--on-phase:#fff';
// 한 발로 서서 뒷다리를 든 사람(스파이럴)
const skater = size => `<svg viewBox="0 0 100 100" style="width:${size}em;height:${size}em;flex:none" fill="none" stroke="var(--accent)" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="24" cy="25" r="8" fill="var(--accent)" stroke="none"/><path d="M33 34L55 44L90 26M55 44L52 68L54 90M36 36L14 48M38 36L52 20"/></svg>`;
const mock = (inner, style = '', cls = '') => `<div class="${cls}" style="${style}">${inner}</div>`;
const item = (name, amount) => `<div class="c r"><span class="g">${name}</span><span class="m">${amount}</span></div>`;
const today = style => mock(`<div class="h">오늘 운동</div>${item('점프 준비', '10번')}${item('균형 잡기', '30초')}<div class="g"></div><div class="p">시작하기</div>`, style);
const play = inner => mock(inner, '', 'mid');
const moves = ['줄넘기', '점프 준비', '스핀 자세', '균형 잡기'];

export const CARDS = [
  // 1층: 앱 느낌
  { id: 'light', level: 'feel', q: '앱 바탕은 밝을까, 어두울까?', when: '낮에 거실에서도 쓰고, 저녁에 불을 낮추고 쓸 때도 있어요.', options: [
    { k: 'A', name: '늘 밝게', art: today(DAY), change: '언제 열어도 하얀 바탕이에요.', good: '글씨가 또렷하고 깨끗해 보여요.', but: '밤에는 눈이 부실 수 있어요.' },
    { k: 'B', name: '늘 어둡게', art: today(NIGHT), change: '언제 열어도 검은 바탕이에요.', good: '경기장 조명처럼 화면 속 동작이 돋보여요.', but: '햇빛이 밝은 곳에서는 잘 안 보여요.' },
    { k: 'C', name: '시간 따라 바뀌게', now: true, art: mock(`<div style="${DAY};width:50%;height:100%;background:var(--bg);color:var(--text);padding:1em" class="col"><div class="h">낮</div>${item('줄넘기', '')}<div class="g"></div><div class="p">시작</div></div><div style="${NIGHT};width:50%;height:100%;background:var(--bg);color:var(--text);padding:1em" class="col"><div class="h">밤</div>${item('줄넘기', '')}<div class="g"></div><div class="p">시작</div></div>`, 'flex-direction:row;padding:0;gap:0'), change: '낮에는 밝고, 밤이 되면 저절로 어두워져요.', good: '언제 봐도 눈이 편해요.', but: '앱 모습이 하나로 딱 정해지지 않아요.' } ] },
  { id: 'color', level: 'feel', q: '앱의 대표 색은 무엇으로 할까?', when: '앱을 떠올리면 생각나는 색이에요. 지금 낮 화면은 작은 단추만 파란색이고, 시작 단추는 검은색이에요.', options: [
    { k: 'A', name: '파랑', art: today(DAY), change: '시작 단추까지 파란색이 돼요.', good: '시원하고 또렷해요.', but: '다른 앱에서도 많이 쓰는 색이에요.' },
    { k: 'B', name: '짙은 보라', art: today(`${DAY};--accent:#6d4bd8`), change: '시작 단추까지 보라색이 돼요.', good: '경기 의상처럼 우아한 느낌이에요.', but: '파랑보다 조금 무거워 보여요.' },
    { k: 'C', name: '청록', art: today(`${DAY};--accent:#0b7f86`), change: '시작 단추까지 청록색이 돼요.', good: '얼음 밑 물빛 같아서 차분해요.', but: '눈에 확 띄는 힘은 조금 약해요.' } ] },
  { id: 'busy', level: 'feel', q: '한 화면에 얼마나 많이 보여 줄까?', when: '운동하려고 앱을 막 열었어요. 화면에 글이 몇 개쯤 있으면 좋을까요?', options: [
    { k: 'A', name: '딱 하나만', art: mock(`${skater(5)}<div class="h">점프 준비</div><div class="p" style="width:9em">시작</div>`, '', 'mid'), change: '지금 할 것 하나만 크게 보여요.', good: '무엇을 눌러야 할지 바로 알아요.', but: '다른 것은 한 번 더 눌러야 보여요.' },
    { k: 'B', name: '중요한 것 세 개쯤', art: today(), change: '오늘 할 것과 시작 단추가 보여요.', good: '전체를 알면서도 복잡하지 않아요.', but: '글씨가 A보다 작아져요.' },
    { k: 'C', name: '한눈에 전부', art: mock(`<div class="r"><div class="h g">오늘</div><span class="m">이번 주 3번</span></div><div class="g" style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:.4em">${['줄넘기', '점프', '스핀', '균형', '유연성', '기록'].map(n => `<div class="c" style="padding:.35em .6em"><div>${n}</div><div class="m">${n === '기록' ? '26초' : '3세트'}</div></div>`).join('')}</div><div class="p">시작하기</div>`), change: '운동, 기록, 횟수가 한 화면에 다 있어요.', good: '찾으러 다니지 않아도 돼요.', but: '글씨가 작고 복잡해 보여요.' } ] },
  { id: 'friend', level: 'feel', q: '운동하는 사람 그림은 얼마나 자주 나올까?', when: '앱에는 동작을 보여 주는 사람 그림이 있어요. 어디까지 나오면 좋을까요?', options: [
    { k: 'A', name: '첫 화면부터 크게', art: mock(`<div class="r g">${skater(9)}<div class="g col"><div class="h">오늘 운동</div><div class="m">6가지</div><div class="p">시작</div></div></div>`), change: '앱을 열면 그림이 먼저 반겨요.', good: '피겨 앱이라는 걸 바로 알 수 있어요.', but: '운동 목록이 들어갈 자리가 줄어요.' },
    { k: 'B', name: '목록 옆에 작게', art: mock(`<div class="h">오늘 운동</div>${['점프 준비', '균형 잡기', '스핀 자세'].map(n => `<div class="c r" style="padding:.2em .7em">${skater(2.4)}<span>${n}</span></div>`).join('')}`), change: '운동 이름 옆마다 작은 그림이 붙어요.', good: '이름을 몰라도 그림으로 알아봐요.', but: '화면에 그림이 많아져요.' },
    { k: 'C', name: '운동할 때만', now: true, art: mock(`<div class="m">목록에는 글씨만</div>${item('균형 잡기', '30초')}<div class="g r" style="justify-content:center">${skater(6)}<div><div class="m">운동 중에</div><div class="h">그림이 나와요</div></div></div>`), change: '목록은 글씨만, 운동을 시작하면 그림이 나와요.', good: '첫 화면이 깔끔해요.', but: '시작하기 전에는 동작을 미리 볼 수 없어요.' } ] },
  // 2층: 화면과 메뉴
  { id: 'home', level: 'screen', q: '시작 화면 다음에 무엇이 먼저 보일까?', when: '학교에서 돌아와 앱을 열고, 인사 화면에서 시작을 눌렀어요. 가장 먼저 보고 싶은 것은?', options: [
    { k: 'A', name: '오늘 할 운동', now: true, art: today(), change: '오늘 할 운동 목록이 먼저 나와요.', good: '무엇을 할지 알고 시작해요.', but: '지난 기록은 따로 눌러야 보여요.' },
    { k: 'B', name: '이번 주 달력', art: mock(`<div class="h">이번 주</div><div class="r" style="justify-content:space-between">${['월', '화', '수', '목', '금', '토'].map((d, i) => `<div class="col" style="align-items:center"><span class="m">${d}</span><span class="o" style="width:2.2em;height:2.2em;background:${i < 3 ? 'var(--accent)' : 'var(--line)'}"></span></div>`).join('')}</div><div class="m">3일 했어요</div><div class="g"></div><div class="p">오늘 운동 보기</div>`), change: '며칠 운동했는지 달력으로 먼저 봐요.', good: '꾸준히 한 게 눈에 보여요.', but: '운동을 시작하려면 한 번 더 눌러요.' },
    { k: 'C', name: '지금 연습하는 목표', art: mock(`<div class="m">지금 목표</div><div class="h">흔들리지 않고 30초</div><div class="bar"><i style="width:65%"></i></div><div class="m">지난번 20초</div><div class="g"></div><div class="p">목표 연습 시작</div>`), change: '요즘 연습하는 목표와 지난 기록이 먼저 나와요.', good: '왜 이 운동을 하는지 알 수 있어요.', but: '목표를 미리 정해 두어야 해요.' } ] },
  { id: 'menu', level: 'screen', q: '메뉴 단추는 어디에 둘까?', when: '기록이나 설정을 보러 갈 때 누르는 단추예요. 아이패드를 바닥이나 책상에 세워 두고 쓰는 걸 떠올려 보세요.', options: [
    { k: 'A', name: '위쪽', now: true, art: mock(`<div class="r"><div class="h g">오늘</div>${['기록', '설정'].map(n => `<span class="c a">${n}</span>`).join('')}</div>${item('줄넘기', '1분')}${item('스핀 자세', '3번')}<div class="g"></div><div class="p">시작하기</div>`), change: '오른쪽 위에 작은 단추로 있어요.', good: '운동 목록이 넓게 보여요.', but: '손을 위까지 뻗어야 해요.' },
    { k: 'B', name: '아래쪽', art: mock(`<div class="h">오늘</div>${item('줄넘기', '1분')}<div class="g"></div><div class="p">시작하기</div><div class="r" style="justify-content:space-around"><span class="a">운동</span><span class="m">기록</span><span class="m">쿠폰</span><span class="m">설정</span></div>`), change: '아래에 한 줄로 늘 보여요.', good: '손이 가깝고 어디에 있는지 바로 알아요.', but: '시작 단추 옆이라 잘못 누를 수 있어요.' },
    { k: 'C', name: '왼쪽', art: mock(`<div class="col c" style="width:5em;height:100%;border-radius:0;padding:1.2em .8em;gap:1.2em"><span class="a">운동</span><span class="m">기록</span><span class="m">쿠폰</span><span class="m">설정</span></div><div class="g col" style="padding:1em"><div class="h">오늘</div>${item('줄넘기', '1분')}${item('스핀 자세', '3번')}<div class="g"></div><div class="p">시작하기</div></div>`, 'flex-direction:row;padding:0;gap:0'), change: '왼쪽에 세로로 늘 보여요.', good: '가로로 넓은 아이패드에 잘 맞아요.', but: '휴대폰에서는 자리가 좁아서 아래로 가야 해요.' } ] },
  { id: 'list', level: 'screen', q: '오늘 운동은 어떤 모양으로 늘어놓을까?', when: '오늘 할 운동이 여섯 가지 있어요. 지금은 점프, 스핀처럼 종류별로 묶여 있어요. 어떻게 보여야 알아보기 쉬울까요?', options: [
    { k: 'A', name: '네모 카드', art: mock(`<div class="h">오늘 운동</div><div class="g" style="display:grid;grid-template-columns:1fr 1fr;gap:.6em">${moves.map(n => `<div class="c"><div>${n}</div><div class="m">3세트</div></div>`).join('')}</div>`), change: '운동마다 네모 칸이 하나씩 있어요.', good: '칸이 커서 누르기 쉬워요.', but: '어떤 순서인지 조금 헷갈려요.' },
    { k: 'B', name: '한 줄씩', art: mock(`<div class="h">오늘 운동</div>${moves.map((n, i) => `<div class="r" style="border-top:1px solid var(--line);padding-top:.45em"><span class="a">${i + 1}</span><span class="g">${n}</span><span class="m">3세트</span></div>`).join('')}`), change: '위에서 아래로 한 줄씩 있어요.', good: '순서가 가장 잘 보여요.', but: '그림을 크게 넣기 어려워요.' },
    { k: 'C', name: '이어진 길', art: mock(`<div class="h">오늘 운동</div><div class="r g" style="gap:0;align-items:center">${moves.map((n, i) => `${i ? `<span style="flex:1;height:.3em;background:${i < 2 ? 'var(--accent)' : 'var(--line)'}"></span>` : ''}<span class="o" style="width:3.4em;height:3.4em;${i < 2 ? 'background:var(--accent);color:var(--on-phase)' : 'background:var(--surface)'}">${i + 1}</span>`).join('')}</div><div class="r"><span class="g">다음: 스핀 자세</span><span class="m">2개 끝</span></div>`), change: '첫 운동부터 마지막까지 길로 이어져요.', good: '어디까지 왔는지 보여요.', but: '운동 이름은 한 번에 하나만 보여요.' } ] },
  { id: 'big', level: 'screen', q: '운동하는 동안 가장 크게 보일 것은?', when: '아이패드를 세워 두고 두세 걸음 떨어져서 운동하고 있어요.', options: [
    { k: 'A', name: '동작 그림', art: play(`<div class="r">${skater(10)}<div><div class="m">균형 잡기</div><div class="h">18초</div></div></div>`), change: '화면의 반 넘게 동작 그림이에요.', good: '자세를 보면서 따라 할 수 있어요.', but: '남은 시간이 작게 보여요.' },
    { k: 'B', name: '남은 시간', art: play(`<div class="m">균형 잡기</div><div class="a" style="font-size:6em;line-height:1;font-weight:730">18</div><div class="bar" style="width:14em"><i style="width:60%"></i></div>`), change: '숫자가 화면을 거의 다 채워요.', good: '멀리서도 몇 초 남았는지 보여요.', but: '동작을 잊어버리면 그림을 찾아야 해요.' },
    { k: 'C', name: '조심할 점 한 줄', art: play(`<div class="r">${skater(4)}<span class="m">18초</span></div><div class="h" style="font-size:1.9em">무릎을 펴고<br>앞을 봐요</div>`), change: '지금 신경 쓸 것 한 줄이 크게 나와요.', good: '선생님이 옆에서 말해 주는 것 같아요.', but: '운동하면서 글을 읽어야 해요.' } ] },
  // 3층: 쓰는 방법
  { id: 'next', level: 'use', q: '시간을 재는 동작이 끝나면 어떻게 넘어갈까?', when: '땀이 나고 숨이 차요. 아이패드는 두 걸음 앞에 있어요.', options: [
    { k: 'A', name: '바로 저절로', art: play(`<div class="m">줄넘기 끝</div><div class="h">균형 잡기 시작</div>${skater(5)}`), change: '끝나자마자 다음 동작이 시작돼요.', good: '아이패드를 안 만져도 돼요.', but: '준비가 안 됐는데 시작할 수 있어요.' },
    { k: 'B', name: '숫자를 세고 저절로', now: true, art: play(`<div class="m">다음은 균형 잡기</div><div class="a" style="font-size:4.5em;line-height:1">3</div><div class="bar" style="width:12em"><i class="fill"></i></div>`), change: '몇 초 센 다음 저절로 시작돼요.', good: '자세를 잡을 시간이 있어요.', but: '물을 마시기에는 짧아요.' },
    { k: 'C', name: '내가 누르면', art: play(`<div class="m">줄넘기 끝</div><div class="h">준비되면 눌러요</div><div class="p h" style="width:11em">다음 동작</div>`), change: '단추를 누를 때까지 기다려 줘요.', good: '내 속도대로 할 수 있어요.', but: '매번 아이패드까지 가야 해요.' } ] },
  { id: 'order', level: 'use', q: '운동 순서는 누가 정할까?', when: '오늘은 스핀 연습을 먼저 하고 싶은 날이에요. 몸풀기는 언제나 맨 처음이에요.', options: [
    { k: 'A', name: '앱이 정해 줘요', art: mock(`<div class="h">오늘 순서</div>${moves.slice(0, 3).map((n, i) => item(`${i + 1}. ${n}`, '')).join('')}`), change: '앱이 정한 순서대로 해요.', good: '고민하지 않고 바로 시작해요.', but: '하고 싶은 것을 먼저 할 수 없어요.' },
    { k: 'B', name: '내가 옮겨요', art: mock(`<div class="h">끌어서 옮겨요</div>${item('스핀 자세', '위아래')}<div class="c r" style="margin-left:1.5em;margin-right:-.5em;outline:.15em solid var(--accent)"><span class="g">줄넘기</span><span class="a">옮기는 중</span></div>${item('균형 잡기', '위아래')}`), change: '운동을 위아래로 끌어서 순서를 바꿔요.', good: '그날 하고 싶은 대로 할 수 있어요.', but: '시작하기 전에 시간이 조금 걸려요.' },
    { k: 'C', name: '세 가지 중 골라요', art: mock(`<div class="h">오늘은 어떤 날?</div>${['점프 먼저', '스핀 먼저', '균형 먼저'].map((n, i) => `<div class="${i === 1 ? 'p' : 'c'}" style="text-align:left">${n}</div>`).join('')}`), change: '앱이 만든 순서 세 가지 중 하나를 골라요.', good: '빨리 고르고, 내 마음도 들어가요.', but: '하나하나 바꿀 수는 없어요.' } ] },
  { id: 'hard', level: 'use', q: '동작이 너무 어려우면 어떻게 할까?', when: '세 번째 세트인데 오늘은 다리가 많이 힘들어요. 아프면 언제든 멈추고 어른에게 말하는 것은 똑같아요.', options: [
    { k: 'A', name: '쉬운 동작으로', art: mock(`<div class="h">바꿔 볼까요?</div><div class="r g"><div class="c g"><div class="m">지금</div>한 발로 서기</div><span class="a">▶</span><div class="p g"><div>벽 짚고<br>한 발로 서기</div></div></div>`), change: '같은 연습의 쉬운 동작을 보여 줘요.', good: '멈추지 않고 계속할 수 있어요.', but: '원래 동작은 다음에 다시 해야 해요.' },
    { k: 'B', name: '횟수를 줄여서', art: mock(`<div class="h">몇 번 할까요?</div><div class="r g" style="justify-content:center"><span class="c h">−</span><span class="h a" style="font-size:3em">6</span><span class="c h">+</span></div><div class="m">원래는 10번이에요</div>`), change: '동작은 그대로, 횟수만 줄여요.', good: '연습하던 동작을 이어서 해요.', but: '힘들 때는 적어도 어려울 수 있어요.' },
    { k: 'C', name: '넘기고 나중에', art: mock(`<div class="h">나중에 다시</div>${item('균형 잡기', '지금')}${item('유연성', '')}<div class="c r" style="border:.12em dashed var(--accent)"><span class="g">한 발로 서기</span><span class="a">맨 뒤로</span></div>`), change: '어려운 동작이 맨 뒤로 가요.', good: '쉬었다가 다시 해 볼 수 있어요.', but: '마지막에 힘든 것이 남아요.' } ] },
  { id: 'finish', level: 'use', q: '운동이 다 끝나면 무엇을 할까?', when: '마지막 동작까지 해냈어요. 화면에 무엇이 나오면 좋을까요?', options: [
    { k: 'A', name: '오늘 한 것 보기', art: mock(`<div class="h">오늘 끝</div>${item('운동한 시간', '32분')}${item('한 동작', '6가지')}${item('세트', '14번')}`), change: '시간과 횟수를 정리해서 보여 줘요.', good: '얼마나 했는지 숫자로 알 수 있어요.', but: '어떤 느낌이었는지는 안 남아요.' },
    { k: 'B', name: '한 줄 일기 쓰기', art: mock(`<div class="h">오늘 어땠어요?</div><div class="c g"><span class="m">균형 잡기가 어제보다 덜 흔들렸다</span></div><div class="r"><span class="c g">말로 하기</span><span class="p g">남기기</span></div>`), change: '잘된 점이나 어려운 점을 한 줄 남겨요.', good: '나중에 읽으면 달라진 게 보여요.', but: '지친 날에는 귀찮을 수 있어요.' },
    { k: 'C', name: '지난번과 비교', art: mock(`<div class="h">한 발로 서기</div><div class="m">지난번 20초</div><div class="bar" style="height:1.4em"><i style="width:60%;opacity:.45"></i></div><div class="a">오늘 26초</div><div class="bar" style="height:1.4em"><i style="width:78%"></i></div>`), change: '지난번 기록과 오늘 기록을 나란히 보여 줘요.', good: '늘어난 게 바로 보여요.', but: '지난번보다 적은 날도 보여요.' } ] },
  // 4층: 작은 것
  { id: 'button', level: 'detail', q: '시작 단추는 어떤 모양일까?', when: '하루에 한 번은 꼭 누르는, 앱에서 가장 중요한 단추예요.', options: [
    { k: 'A', name: '넓은 네모', now: true, art: mock(`<div class="p h" style="width:100%;padding:1em">시작하기</div>`, '', 'mid'), change: '화면 아래를 가로로 꽉 채워요.', good: '아무 데나 눌러도 잘 눌려요.', but: '자리를 많이 차지해요.' },
    { k: 'B', name: '둥근 알약', art: mock(`<div class="p h" style="border-radius:3em;padding:.8em 1.6em">시작하기</div>`, '', 'mid'), change: '양쪽 끝이 둥글고 가운데에 있어요.', good: '부드럽고 가벼워 보여요.', but: 'A보다 누르는 자리가 좁아요.' },
    { k: 'C', name: '큰 동그라미', art: mock(`<div class="o p" style="width:8em;height:8em;border-radius:50%;padding:0"><svg viewBox="0 0 24 24" style="width:4em;height:4em" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5z"/></svg></div>`, '', 'mid'), change: '음악 재생 단추처럼 그림만 있어요.', good: '글을 안 읽어도 알 수 있어요.', but: '무엇이 시작되는지는 안 적혀 있어요.' } ] },
  { id: 'tone', level: 'detail', q: '앱은 어떤 말투로 말할까?', when: '균형 잡기를 30초 할 차례예요. 화면에 뭐라고 나오면 좋을까요?', options: [
    { k: 'A', name: '짧고 정확하게', art: mock('<div class="m">균형 잡기</div><div class="h" style="font-size:2em">한 발로 30초</div>', '', 'mid'), change: '꼭 필요한 말만 나와요.', good: '운동하면서도 빨리 읽어요.', but: '조금 딱딱하게 느껴져요.' },
    { k: 'B', name: '선생님처럼', art: mock('<div class="m">균형 잡기</div><div class="h" style="font-size:1.6em">배에 힘을 주고<br>30초 버텨 볼게요</div>', '', 'mid'), change: '어떻게 하는지 함께 말해 줘요.', good: '자세를 놓치지 않아요.', but: '글이 조금 길어요.' },
    { k: 'C', name: '같이 하는 친구처럼', art: mock('<div class="m">균형 잡기</div><div class="h" style="font-size:1.6em">이번엔 30초야<br>같이 해 보자</div>', '', 'mid'), change: '편한 말로 함께 하자고 해요.', good: '혼자 하는 느낌이 덜해요.', but: '매일 보면 싫증 날 수 있어요.' } ] },
  { id: 'rest', level: 'detail', q: '쉬는 시간에는 무엇이 보일까?', when: '동작과 동작 사이에 잠깐 쉬어요. 숨을 고르면서 화면을 봐요.', options: [
    { k: 'A', name: '숨쉬기 동그라미', art: play(`<div class="o breathe" style="width:8em;height:8em;background:var(--rest);color:var(--on-phase)">천천히</div><div class="m">커지면 들이쉬고, 작아지면 내쉬어요</div>`), change: '동그라미를 따라 숨을 쉬어요.', good: '몸이 편안해져요.', but: '다음 동작은 시작할 때 알게 돼요.' },
    { k: 'B', name: '다음 동작 미리 보기', art: play(`<div class="m">다음 동작</div>${skater(6)}<div class="h">스파이럴 자세</div>`), change: '다음에 할 동작을 미리 보여 줘요.', good: '마음의 준비를 할 수 있어요.', but: '쉬는 동안에도 생각하게 돼요.' },
    { k: 'C', name: '피겨 이야기 한 줄', art: play(`<div class="m">쉬면서 읽기</div><div class="h" style="line-height:1.4">악셀은 여섯 점프 중<br>앞으로 뛰는<br>하나뿐인 점프예요</div>`), change: '피겨 이야기가 한 줄씩 나와요.', good: '쉬는 시간이 기다려져요.', but: '이야기가 많이 필요해요.' } ] },
  { id: 'time', level: 'detail', q: '남은 시간은 어떻게 보여 줄까?', when: '한 발로 서서 버티는 중이에요. 고개를 많이 돌리지 않고 봐야 해요. 지금은 숫자와 줄어드는 동그라미가 같이 나와요.', options: [
    { k: 'A', name: '숫자', art: play('<div class="a" style="font-size:6em;line-height:1">12</div>'), change: '남은 초가 숫자로 나와요.', good: '몇 초 남았는지 정확해요.', but: '숫자를 자꾸 세게 돼요.' },
    { k: 'B', name: '줄어드는 동그라미', art: play('<div class="o" style="width:10em;height:10em;background:conic-gradient(var(--accent) 60%,var(--line) 0)"><div class="o" style="width:7.6em;height:7.6em;background:var(--bg)"></div></div>'), change: '동그라미가 조금씩 줄어들어요.', good: '슬쩍 봐도 얼마나 남았는지 느껴져요.', but: '정확히 몇 초인지는 몰라요.' },
    { k: 'C', name: '화면이 채워져요', art: play('<div class="h">균형 잡기</div>').replace('style=""', 'style="background:linear-gradient(to top,color-mix(in srgb,var(--accent) 45%,var(--bg)) 60%,var(--bg) 0)"'), change: '물이 차오르듯 화면 색이 올라와요.', good: '멀리서도, 옆눈으로도 보여요.', but: '색이 많이 바뀌어서 눈에 거슬릴 수 있어요.' } ] },
];

export const WHYS = ['예뻐서', '잘 보여서', '쓰기 쉬워서', '빨리 할 수 있어서', '재미있어서'];
// 그림 셋 말고도 답이 되는 것
export const OTHER = [{ k: '?', name: '잘 모르겠어요' }, { k: '+', name: '다른 생각이 있어요' }];
