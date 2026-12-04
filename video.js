// MP4 全螢幕預覽（擴充功能頁面，一般 extension CSP）。
// dev.azure.com 的 CSP（media-src http: https:）擋 blob:，所以全螢幕改在這個不受 ADO CSP 限制的頁面播放：
// 開啟者（content script）抓完整份檔案後以 postMessage 轉移 ArrayBuffer 過來，這裡包成 video/mp4 的 blob 交給 <video>。
// 整份資料都在本機，伺服器不支援 Range 也能自由跳轉。
// 只接受 Azure DevOps（https://dev.azure.com）送來的資料；內容只會被當成媒體解碼，不會執行。

(() => {
  const msg = document.getElementById('msg');
  const v = document.getElementById('v');
  const opener = window.opener;
  if (!opener) { msg.textContent = '動画データがありません。Azure DevOps に戻り、もう一度「MP4 プレビュー (全画面)」をクリックしてください。'; return; }

  let received = false;
  window.addEventListener('message', (ev) => {
    if (received || ev.source !== opener || ev.origin !== 'https://dev.azure.com') return;
    const d = ev.data;
    if (d?.type !== 'ado-video-data' || !(d.buffer instanceof ArrayBuffer)) return;
    received = true;
    if (typeof d.title === 'string') document.title = d.title;
    const mime = /^video\/[\w.+-]+$/.test(d.mime || '') ? d.mime : 'video/mp4';
    // blob URL 在視窗關閉前都要用，不 revoke
    v.src = URL.createObjectURL(new Blob([d.buffer], { type: mime }));
    v.hidden = false;
    msg.hidden = true;
    v.addEventListener('error', () => {
      v.hidden = true;
      msg.hidden = false;
      msg.textContent = v.error?.code === 4
        ? 'この動画を再生できません：ブラウザーが対応していない形式・コーデックです。'
        : `この動画を再生できません（エラーコード ${v.error?.code ?? '不明'}）。`;
    });
  });
  // 通知開啟者（ADO 分頁）已就緒；對方等「檔案抓完」與「ready」都到齊才送資料
  opener.postMessage({ type: 'ado-video-ready' }, 'https://dev.azure.com');
})();
