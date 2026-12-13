import { useEffect, useRef, useState } from 'react';
import {
  SESSION_KEY,
  storageMessage,
  type WorkspaceSession,
} from '../features/library/model';
export function useWorkspacePersistence(
  workspace: WorkspaceSession,
  blocked: boolean,
) {
  const latest = useRef(workspace);
  latest.current = workspace;
  const last = useRef('');
  const allowed = useRef(!blocked);
  const [error, setError] = useState<string | null>(null);
  const flush = (force = false) => {
    if (force) allowed.current = true;
    if (!allowed.current) return false;
    try {
      const raw = JSON.stringify(latest.current);
      if (raw === last.current && !force) return true;
      localStorage.setItem(SESSION_KEY, raw);
      last.current = raw;
      setError(null);
      return true;
    } catch (failure) {
      setError(storageMessage(failure));
      return false;
    }
  };
  useEffect(() => {
    const timer = setInterval(() => flush(), 700);
    const hide = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    const exit = () => flush();
    addEventListener('pagehide', exit);
    document.addEventListener('visibilitychange', hide);
    return () => {
      clearInterval(timer);
      removeEventListener('pagehide', exit);
      document.removeEventListener('visibilitychange', hide);
      flush();
    };
  }, []);
  return { error, saveNow: () => flush(true) };
}
