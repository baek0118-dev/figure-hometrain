// 기록 보관 — 설계 2026-12-27-daily-log-design §3 A. 요약·메뉴·설정이 같이 쓴다.
// 공유 창 → '파일에 저장'(iCloud Drive). 웹앱은 iCloud 에 혼자 저장할 수 없어 사람이 한 번 골라야 한다. 안 되면 내려받기.

export const BACKUP_HINT = "뜨는 창에서 '파일에 저장' → iCloud Drive";

export const BACKUP_MSG = {
  shared: "'파일에 저장'을 골랐으면 보관 끝!",
  downloaded: '이 기기에 내려받았어요. 클라우드로 옮겨 두면 더 안전해요',
  cancelled: '아직 보관 전이에요. 다시 눌러도 돼요',
  busy: '공유 창이 이미 열려 있어요. 안 보이면 앱을 껐다 켜 주세요',
  failed: '보관하지 못했어요. 잠시 뒤 다시 눌러 주세요',
};

function downloadFile(file) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export function createBackup({ repo, today, nav = globalThis.navigator, download = downloadFile }) {
  const markDone = result => { repo.saveSettings({ lastBackupAt: today() }); return result; };

  // 'shared' | 'downloaded' | 'cancelled' | 'busy' | 'failed'
  // 공유 창에서 무엇을 골랐는지(파일·에어드롭 등)는 웹앱이 알 수 없다 → 안내 글로 확인하게 한다.
  async function run() {
    try {
      const file = new File([JSON.stringify(repo.exportJson(), null, 1)], `yuha-backup-${today()}.json`, { type: 'application/json' });
      const data = { files: [file] };
      if (!(nav.share && nav.canShare?.(data))) {
        download(file);
        return markDone('downloaded');
      }
      await nav.share(data); // 사파리는 누른 순간에서 떨어지면 공유 창을 막는다 → 이 앞에 await 를 두지 말 것
      return markDone('shared');
    } catch (e) {
      return { AbortError: 'cancelled', InvalidStateError: 'busy' }[e?.name] ?? 'failed';
    }
  }

  return { run };
}
