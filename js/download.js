// ダウンロード: claude.ai Artifact 内では downloads 機能で保存を依頼し、それ以外では通常のリンクで保存する
window.DSB = window.DSB || {};
(function () {
  const MIME = {
    md: 'text/markdown', json: 'application/json', css: 'text/css', html: 'text/html', tps: 'application/xml',
    txt: 'text/plain', png: 'image/png', pdf: 'application/pdf', svg: 'image/svg+xml',
  };
  const extOf = (name) => (String(name).split('.').pop() || '').toLowerCase();

  let capabilityPromise = null;
  function capability() {
    if (capabilityPromise) return capabilityPromise;
    capabilityPromise = (async () => {
      try {
        if (window.claude && typeof window.claude.use === 'function') return await window.claude.use('downloads');
      } catch (e) { /* 利用不可 */ }
      return null;
    })();
    return capabilityPromise;
  }

  function anchorSave(filename, data) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: MIME[extOf(filename)] || 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  // 戻り値: 'saved' | 'declined' | 'unavailable'
  async function save(filename, data) {
    const dl = await capability();
    if (dl) {
      try {
        await dl.save({ filename, data });
        return 'saved';
      } catch (e) {
        if (e && e.code === 'declined') return 'declined';
        if (e && (e.code === 'rejected_extension' || e.code === 'extension_not_enabled' || e.code === 'too_large')) return 'unavailable';
        // それ以外は通常のリンクにフォールバック
      }
    }
    try { anchorSave(filename, data); return 'saved'; } catch (e) { return 'unavailable'; }
  }

  // 書き出し先フォルダ（File System Access API。Chrome / Edge。選んだフォルダに直接書き込む）
  let dirHandle = null;
  const canPickFolder = () => typeof window.showDirectoryPicker === 'function' && window.self === window.top;
  async function pickFolder() {
    if (!canPickFolder()) return null;
    try {
      dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
      return dirHandle;
    } catch (e) { return null; }
  }
  function clearFolder() { dirHandle = null; }
  const folderName = () => (dirHandle ? dirHandle.name : '');
  let lastError = '';
  async function writeToFolder(filename, data) {
    if (!dirHandle) return false;
    lastError = '';
    try {
      let perm = await dirHandle.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted') perm = await dirHandle.requestPermission({ mode: 'readwrite' });
      if (perm !== 'granted') { lastError = 'フォルダへの書き込みが許可されていません'; return false; }
      const fh = await dirHandle.getFileHandle(filename, { create: true });
      const w = await fh.createWritable();
      await w.write(data instanceof Blob ? data : new Blob([data]));
      await w.close();
      return true;
    } catch (e) {
      lastError = `${e && e.name ? e.name + ': ' : ''}${e && e.message ? e.message : String(e)}`;
      console.error('フォルダ書き込みに失敗', filename, e);
      return false;
    }
  }

  // 保存先フォルダがあればそこへ、無ければ通常の保存。フォルダに書けなかったときは通常の保存に切り替える
  async function saveSmart(filename, data) {
    if (dirHandle) {
      if (await writeToFolder(filename, data)) return 'folder';
      const r = await save(filename, data);
      return r === 'saved' ? 'fallback' : r;
    }
    return save(filename, data);
  }

  // 複数ファイルを ZIP にまとめて保存（JSZip。読み込めていなければ 1 つずつ保存）
  async function saveZip(zipName, files) {
    if (typeof JSZip !== 'function') {
      let last = 'saved';
      for (const f of files) { last = await save(f.name, f.data); if (last === 'declined') break; }
      return last;
    }
    const zip = new JSZip();
    files.forEach((f) => zip.file(f.name, f.data));
    const blob = await zip.generateAsync({ type: 'blob' });
    return save(zipName, blob);
  }

  DSB.download = { save, saveSmart, saveZip, pickFolder, clearFolder, folderName, canPickFolder, lastError: () => lastError, isArtifact: () => !!(window.claude && typeof window.claude.use === 'function') };
})();
