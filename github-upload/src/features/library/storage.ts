import { INITIAL_FEN } from 'chessops/fen';
import { createAnalysis } from '../analysis/analysisState';
import { initialPosition } from '../editor/position';
import { editorPositionFromChess } from '../../services/chessPosition';
import {
  LIBRARY_KEY,
  SESSION_KEY,
  backupJson,
  parseBackup,
  restoreHistory,
  sharedFen,
  storageMessage,
  validateSession,
  type LibraryPosition,
  type WorkspaceSession,
} from './model';

export const readLibrary = (
  storage: Pick<Storage, 'getItem'>,
): LibraryPosition[] => {
  const raw = storage.getItem(LIBRARY_KEY);
  return raw === null ? [] : parseBackup(raw);
};
export function writeLibrary(
  storage: Pick<Storage, 'setItem'>,
  items: LibraryPosition[],
) {
  const raw = backupJson(items);
  parseBackup(raw);
  storage.setItem(LIBRARY_KEY, raw);
}
export function initialWorkspace(): {
  workspace: WorkspaceSession;
  error: string | null;
  blocked: boolean;
} {
  let workspace: WorkspaceSession = {
    version: 1,
    mode: 'editor',
    orientation: 'white',
    coordinates: true,
    editor: initialPosition(),
    history: {
      rootFen: INITIAL_FEN,
      cursor: 0,
      title: 'Análisis de posición',
      origin: 'position',
      nodes: [{ parent: null }],
    },
    name: '',
    notes: '',
    activeId: null,
    evaluation: null,
  };
  let error: string | null = null,
    blocked = false;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw !== null) workspace = validateSession(JSON.parse(raw));
  } catch (failure) {
    error = `No se pudo recuperar la sesión: ${storageMessage(failure)} La copia original no se sobrescribirá automáticamente.`;
    blocked = true;
  }
  try {
    const fen = sharedFen(location.hash);
    if (fen) {
      const analysis = createAnalysis(fen);
      workspace = {
        ...workspace,
        mode: 'analysis',
        editor: editorPositionFromChess(analysis.nodes[0].chess),
        history: {
          rootFen: analysis.nodes[0].fen,
          cursor: 0,
          title: 'Posición compartida',
          origin: 'position',
          nodes: [{ parent: null }],
        },
        name: 'Posición compartida',
        notes: '',
        activeId: null,
        evaluation: null,
      };
    }
  } catch (failure) {
    error = `Enlace inválido: ${storageMessage(failure)}`;
  }
  return { workspace, error, blocked };
}
export function download(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export const restoreWorkspaceAnalysis = (session: WorkspaceSession) =>
  restoreHistory(session.history);
