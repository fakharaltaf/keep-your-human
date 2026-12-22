// localStorage can throw (private mode, quota), so every access is guarded.
const KEY = 'kyh-save-v1';

export function loadSave(): unknown {
  try {
    const s = localStorage.getItem(KEY);
    return s ? JSON.parse(s) : null;
  } catch {
    return null;
  }
}

export function writeSave(data: unknown) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage full or blocked: keep playing */
  }
}
