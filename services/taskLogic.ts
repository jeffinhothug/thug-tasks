import {
  collection,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  doc,
  query,
  where,
  getDocs,
  onSnapshot,
  writeBatch
} from "firebase/firestore";
import { db, auth } from "./firebase";
export { auth }; // Re-export for App usage
import { Task, TaskPriority, NewTaskInput, GroupedCompletedTasks, TaskSaveAttempt } from "../types";
import dayjs from "dayjs";

const COLLECTION_NAME = "tasks";

// --- Datas só-dia (erro 78) ---
// dueDate é dia local 'YYYY-MM-DD'. Ler com new Date()/toISOString() vira
// meia-noite UTC e mostra o dia anterior em Brasília. Registros antigos
// com ISO completo são convertidos para o dia local na leitura.
const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export const parseDueDate = (value: string) =>
  DAY_ONLY.test(value) ? dayjs(`${value}T12:00:00`) : dayjs(value);

export const toDayOnly = (value: string): string =>
  DAY_ONLY.test(value) ? value : dayjs(value).format('YYYY-MM-DD');

// --- Salvar sem perder nem duplicar ---
// A escrita só é considerada salva quando o Firestore confirma (a promise
// resolve). Se demorar demais, NÃO é erro definitivo: com o cache
// persistente a escrita fica enfileirada no aparelho e sincroniza quando
// a rede voltar. A mensagem diz isso e o formulário fica aberto com o
// digitado; tocar Salvar de novo grava no mesmo id, sem duplicar.
const SAVE_TIMEOUT_MS = 20000;

export class SaveTimeoutError extends Error {
  constructor() {
    super("Ainda sem confirmação do servidor. A tarefa pode estar enfileirada neste aparelho e sincronizar quando a rede voltar. Toque em Salvar de novo para conferir — não duplica.");
    this.name = "SaveTimeoutError";
  }
}

const withTimeout = <T>(promise: Promise<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new SaveTimeoutError()), SAVE_TIMEOUT_MS);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

// Erro do Firestore vira mensagem em PT, sem detalhe interno na tela.
const friendlyError = (error: unknown, action: string): Error => {
  if (error instanceof SaveTimeoutError) return error;
  const code = (error as { code?: string })?.code;
  if (code === 'permission-denied') {
    return new Error(`Sem permissão para ${action}. Saia e entre de novo com a sua conta.`);
  }
  return new Error(`Não foi possível ${action}. Confira a conexão e tente de novo — nada do que você digitou foi apagado.`);
};

export const calculatePriority = (dueDate: string): TaskPriority => {
  const diffDays = parseDueDate(dueDate).startOf('day').diff(dayjs().startOf('day'), 'day');
  if (diffDays <= 3) return TaskPriority.HIGH;
  if (diffDays <= 7) return TaskPriority.MEDIUM;
  return TaskPriority.LOW;
};

// Nova tentativa de criação com id estável (ver TaskSaveAttempt).
export const newSaveAttempt = (): TaskSaveAttempt => ({
  id: doc(collection(db, COLLECTION_NAME)).id,
  createdAt: new Date().toISOString()
});

// --- CRUD ---

export const addTask = async (input: NewTaskInput, attempt?: TaskSaveAttempt): Promise<string> => {
  const { id, createdAt } = attempt ?? newSaveAttempt();
  const { reminderTime, ...rest } = input;

  const newTask: Record<string, unknown> = {};
  // Firestore não aceita undefined
  Object.entries(rest).forEach(([key, value]) => {
    if (value !== undefined) newTask[key] = value;
  });
  Object.assign(newTask, {
    dueDate: toDayOnly(input.dueDate),
    priority: calculatePriority(input.dueDate),
    isPinned: input.isPinned || false,
    isCompleted: false,
    createdAt
  });
  if (reminderTime) newTask.reminderTime = reminderTime;

  try {
    // setDoc num id fixo: repetir a mesma tentativa sobrescreve o mesmo
    // documento em vez de criar outra tarefa.
    await withTimeout(setDoc(doc(db, COLLECTION_NAME, id), newTask));
  } catch (error) {
    throw friendlyError(error, 'salvar a tarefa');
  }
  return id;
};

export const updateTask = async (id: string, updates: Omit<Partial<Task>, 'reminderTime'> & { reminderTime?: string | null }) => {
  const { reminderTime, ...rest } = updates;
  const safeUpdates: Record<string, unknown> = {};

  Object.entries(rest).forEach(([key, value]) => {
    if (value !== undefined) safeUpdates[key] = value;
  });

  if (updates.dueDate) {
    safeUpdates.dueDate = toDayOnly(updates.dueDate);
    safeUpdates.priority = calculatePriority(updates.dueDate);
  }
  // Desligar a hora apaga o lembrete antigo; sem isso ele continuava tocando.
  if (reminderTime === null) safeUpdates.reminderTime = deleteField();
  else if (reminderTime !== undefined) safeUpdates.reminderTime = reminderTime;

  try {
    await withTimeout(updateDoc(doc(db, COLLECTION_NAME, id), safeUpdates));
  } catch (error) {
    throw friendlyError(error, 'atualizar a tarefa');
  }
};

// Nota é opcional: concluir sem nota NÃO apaga uma nota que já exista.
export const completeTask = async (id: string, note?: string) => {
  const updates: Record<string, unknown> = {
    isCompleted: true,
    completedAt: new Date().toISOString()
  };
  if (note && note.trim()) updates.completionNote = note.trim();

  try {
    await withTimeout(updateDoc(doc(db, COLLECTION_NAME, id), updates));
  } catch (error) {
    throw friendlyError(error, 'concluir a tarefa');
  }
};

export const deleteTask = async (id: string) => {
  try {
    await withTimeout(deleteDoc(doc(db, COLLECTION_NAME, id)));
  } catch (error) {
    throw friendlyError(error, 'excluir a tarefa');
  }
};

// --- Subscriptions ---

export const subscribeToPendingTasks = (callback: (tasks: Task[], isOffline: boolean) => void, onError?: (error: Error) => void) => {
  const q = query(
    collection(db, COLLECTION_NAME),
    where("isCompleted", "==", false)
  );

  return onSnapshot(q, (snapshot) => {
    const tasks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));
    const isOffline = snapshot.metadata.fromCache;

    // Client-side sorting: Pinned first, then by Due Date asc
    tasks.sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return parseDueDate(a.dueDate).unix() - parseDueDate(b.dueDate).unix();
    });

    callback(tasks, isOffline);
  }, (error) => {
    if (onError) onError(error);
  });
};

export const subscribeToCompletedTasks = (callback: (tasks: Task[]) => void, onError?: (error: Error) => void) => {
  const q = query(
    collection(db, COLLECTION_NAME),
    where("isCompleted", "==", true)
  );

  return onSnapshot(q, (snapshot) => {
    const tasks = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Task));
    // Sort by completedAt desc
    tasks.sort((a, b) => dayjs(b.completedAt).unix() - dayjs(a.completedAt).unix());
    callback(tasks);
  }, (error) => {
    if (onError) onError(error);
  });
};

// --- Helpers ---

export const groupTasksByDate = (tasks: Task[]): GroupedCompletedTasks => {
  const groups: GroupedCompletedTasks = {};

  tasks.forEach(task => {
    if (!task.completedAt) return;
    const date = dayjs(task.completedAt);
    const year = date.format('YYYY');
    // MMMM will be in Portuguese thanks to locale setting in App.tsx
    const month = date.format('MMMM');

    if (!groups[year]) groups[year] = {};
    if (!groups[year][month]) groups[year][month] = [];

    groups[year][month].push(task);
  });

  return groups;
};

// --- Automation ---

export const recalculateAllPriorities = async () => {
  const q = query(collection(db, COLLECTION_NAME), where("isCompleted", "==", false));
  const snapshot = await getDocs(q);

  const batch = writeBatch(db);
  let hasUpdates = false;

  snapshot.docs.forEach(docSnap => {
    const task = docSnap.data() as Task;
    const currentPriority = task.priority;
    const correctPriority = calculatePriority(task.dueDate);

    if (currentPriority !== correctPriority) {
      batch.update(docSnap.ref, { priority: correctPriority });
      hasUpdates = true;
    }
  });

  if (hasUpdates) await batch.commit();
};

// Limpeza de concluídas antigas: NUNCA roda sozinha. Só apaga com
// confirmação explícita de quem chamou (depois de exportar o backup).
// O App não chama isto na abertura.
export const cleanupOldTasks = async (
  options: { confirmed: boolean }
): Promise<{ deleted: number; skipped: boolean }> => {
  if (!options.confirmed) return { deleted: 0, skipped: true };

  const sixMonthsAgo = dayjs().subtract(6, 'month').toISOString();

  const q = query(
    collection(db, COLLECTION_NAME),
    where("isCompleted", "==", true),
    where("completedAt", "<", sixMonthsAgo)
  );

  const snapshot = await getDocs(q);
  if (snapshot.empty) return { deleted: 0, skipped: false };

  // Lotes de até 500 (limite do writeBatch)
  for (let i = 0; i < snapshot.docs.length; i += 500) {
    const batch = writeBatch(db);
    snapshot.docs.slice(i, i + 500).forEach(docSnap => batch.delete(docSnap.ref));
    await batch.commit();
  }

  return { deleted: snapshot.docs.length, skipped: false };
};
