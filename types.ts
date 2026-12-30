export enum TaskPriority {
  HIGH = 'high',     // <= 3 days or overdue
  MEDIUM = 'medium', // 4-7 days
  LOW = 'low'        // > 7 days
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  // Data só-dia LOCAL no formato 'YYYY-MM-DD' (erro 78: nunca ISO UTC,
  // que no fuso de Brasília vira o dia anterior). Registros antigos podem
  // ter ISO completo; a leitura converte para o dia local.
  dueDate: string;
  reminderTime?: string; // ISO String (instante com hora) para notificação
  priority: TaskPriority;
  isPinned: boolean;
  isCompleted: boolean;
  completedAt?: string; // ISO String (instante)
  completionNote?: string;
  createdAt: string;
}

// reminderTime: string = lembrete ligado; null = desligar e APAGAR o
// lembrete antigo no Firestore (deleteField); undefined = não mexer.
export type NewTaskInput = Omit<Task, 'id' | 'createdAt' | 'isCompleted' | 'priority' | 'reminderTime'> & {
  reminderTime?: string | null;
};

// Identidade estável de uma tentativa de salvar: se der timeout e ele
// tocar Salvar de novo, grava no MESMO documento — nunca duplica.
export interface TaskSaveAttempt {
  id: string;
  createdAt: string;
}

export interface GroupedCompletedTasks {
  [year: string]: {
    [month: string]: Task[];
  };
}

export interface NotificationSettings {
  system: boolean;
  tasks: boolean;
  engagement: boolean;
  sounds: boolean;
  volume: number;
  lastUpdated: string;
}

export interface NotificationBroadcast {
  id: string;
  title: string;
  body: string;
  type: 'system' | 'task' | 'engagement';
  createdAt: any; // Firestore Timestamp
  senderId?: string;
  icon?: string;
  data?: Record<string, any>;
}
