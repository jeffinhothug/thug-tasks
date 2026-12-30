import React, { useState, useEffect, useRef } from 'react';
import { signOut } from "firebase/auth";
import Sidebar from './components/Sidebar';
import TaskCard from './components/TaskCard';
import TaskForm from './components/TaskForm';
import CompleteModal from './components/CompleteModal';
import QuickAddInput from './components/QuickAddInput';
import StartupGuide from './components/StartupGuide';
import MobileMenu from './components/MobileMenu';
import Entrada from './components/Entrada';
import SettingsView from './components/SettingsView';
import NotificationMonitor from './components/NotificationMonitor';
import { APP_VERSION, MASTER_EMAIL } from './src/constants';
import { useRegisterSW } from 'virtual:pwa-register/react';

import {
  subscribeToPendingTasks,
  subscribeToCompletedTasks,
  addTask,
  completeTask,
  updateTask,
  groupTasksByDate,
  recalculateAllPriorities,
  deleteTask,
  parseDueDate
} from './services/taskLogic';
import { auth } from './services/firebase';
import { sendBroadcastNotification } from './services/messaging';
import { Task, NewTaskInput, TaskSaveAttempt } from './types';
import { Search, Info, Menu, LogOut } from 'lucide-react';
import dayjs from 'dayjs';
import 'dayjs/locale/pt-br';
import Toast from './components/Toast';

// Configuração global do idioma
dayjs.locale('pt-br');


const App: React.FC = () => {

  const [activeTab, setActiveTab] = useState<'pending' | 'completed' | 'settings'>('pending');
  const [searchTerm, setSearchTerm] = useState('');

  // Estado dos Dados
  const [pendingTasks, setPendingTasks] = useState<Task[]>([]);
  const [completedTasks, setCompletedTasks] = useState<Task[]>([]);
  const [loadedPending, setLoadedPending] = useState(false);
  const [loadedCompleted, setLoadedCompleted] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [subscriptionNonce, setSubscriptionNonce] = useState(0);

  // Estado da UI
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [formInitialData, setFormInitialData] = useState<Partial<NewTaskInput>>({});
  const [completeModalTask, setCompleteModalTask] = useState<Task | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  // null = ainda conferindo a sessão; '' = deslogado; uid = logado
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isStartupGuideOpen, setIsStartupGuideOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Travas por ação (toque duplo não duplica; uma ação não trava as outras)
  const submittingRef = useRef(false);
  const busyTaskIdsRef = useRef<Set<string>>(new Set());

  // PWA Update Logic
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({});

  const handleCheckForUpdates = () => {
    if (needRefresh) {
      updateServiceWorker(true);
    } else {
      // Força uma verificação manual se o navegador suportar
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistration().then(registration => {
          if (registration) {
            registration.update().then(() => {
              showToast("Verificando atualizações...");
            });
          }
        });
      } else {
        showToast("Verificando atualizações...");
      }
    }
  };

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch {
      showToast('Não foi possível sair agora. Tente de novo.', 'error');
      return;
    }
    // Limpa tudo da tela; a tela de entrada volta pelo monitor de sessão.
    setPendingTasks([]);
    setCompletedTasks([]);
    setLoadedPending(false);
    setLoadedCompleted(false);
    setSearchTerm('');
    setActiveTab('pending');
    setIsMobileMenuOpen(false);
    setIsFormOpen(false);
    setCompleteModalTask(null);
    showToast('Você saiu da conta.');
  };

  // 0. Monitor de Autenticação: dados só depois do login confirmado.
  useEffect(() => {
    const unsubscribeAuth = auth.onAuthStateChanged((user) => {
      setAuthChecked(true);
      if (user && user.email === MASTER_EMAIL) {
        setAuthUserId(user.uid);
      } else if (user) {
        // Conta que não é a do dono: desloga e não carrega nada.
        setAuthUserId('');
        signOut(auth).catch(() => {});
        showToast('Esta conta não tem acesso ao Thug Tasks.', 'error');
      } else {
        setAuthUserId('');
      }
    });
    return unsubscribeAuth;
  }, []);

  // 1. Inscrição nos dados + manutenção, só logado.
  // A limpeza de concluídas antigas NÃO roda aqui: apagar histórico exige
  // confirmação explícita (e backup exportado antes), nunca sozinha.
  useEffect(() => {
    if (!authUserId) return;

    setLoadedPending(false);
    setLoadedCompleted(false);
    setLoadError(null);

    const unsubscribePending = subscribeToPendingTasks(
      (tasks, offline) => {
        setPendingTasks(tasks);
        setIsOffline(offline);
        setLoadedPending(true);
      },
      () => {
        setLoadedPending(true);
        setLoadError('Não foi possível carregar suas tarefas. Confira a conexão e toque em Tentar de novo.');
      }
    );
    const unsubscribeCompleted = subscribeToCompletedTasks(
      (tasks) => {
        setCompletedTasks(tasks);
        setLoadedCompleted(true);
      },
      () => setLoadedCompleted(true)
    );

    recalculateAllPriorities().catch(() => {
      // Prioridade é recalculada na próxima abertura; não trava o uso.
    });

    return () => {
      unsubscribePending();
      unsubscribeCompleted();
    };
  }, [authUserId, subscriptionNonce]);

  // Auxiliar de Notificação: nunca pede permissão aqui.
  // Permissão só por gesto do usuário, no botão das Configurações.
  const sendNotification = async (title: string, options?: NotificationOptions) => {
    if (!('Notification' in window)) {
      showToast('Este navegador não suporta notificações.', 'error');
      return;
    }
    if (Notification.permission !== 'granted') {
      showToast('Ative as notificações em Configurações para receber lembretes neste aparelho.', 'error');
      return;
    }

    const enhancedOptions = {
      icon: '/icon.svg',
      badge: '/icon.svg',
      vibrate: [200, 100, 200],
      requireInteraction: true,
      ...options
    } as NotificationOptions;

    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration) {
        await registration.showNotification(title, enhancedOptions);
      } else {
        new Notification(title, enhancedOptions);
      }
    } catch {
      try {
        new Notification(title, enhancedOptions);
      } catch {
        showToast('Não foi possível mostrar a notificação neste aparelho.', 'error');
      }
    }
  };

  const handleTestNotification = () => {
    sendNotification("Thug Tasks: Teste", {
      body: "Se você viu isso, suas notificações estão funcionando! 🔥",
      tag: "test-notification"
    });
  };

  // Verificação de domínio (uma vez)
  useEffect(() => {
    const currentHost = window.location.hostname;
    const officialHost = 'thug-tasks-jeffinho.web.app';
    const isLocal = currentHost === 'localhost' || currentHost === '127.0.0.1';

    if (!isLocal && currentHost !== officialHost) {
      showToast(`⚠️ Você pode estar em um link antigo! O oficial é: ${officialHost}`, "error");
    }
  }, []);

  // Lembretes com o app aberto (push com app fechado não existe hoje).
  useEffect(() => {
    if (!authUserId || !loadedPending) return;

    const checkNotifications = () => {
      const now = dayjs();
      const hour = now.hour();
      const minute = now.minute();

      // 1. Lembretes de Tarefas Agendadas
      pendingTasks.forEach(task => {
        if (task.isCompleted) return;

        let shouldNotify = false;
        let message = '';
        const notifiedKey = `notified-${task.id}-${now.format('YYYY-MM-DD-HH')}`;

        if (localStorage.getItem(notifiedKey)) return;

        if (task.reminderTime) {
          const reminder = dayjs(task.reminderTime);
          const diffInMinutes = reminder.diff(now, 'minute');

          // Notifica se faltar entre 0 e 15 min
          if (diffInMinutes >= 0 && diffInMinutes <= 15) {
            shouldNotify = true;
            message = `⏰ Daqui a pouco: "${task.title}"`;
          }
        } else if (task.dueDate) {
          // Dia local, sem virar o dia anterior (erro 78)
          if (parseDueDate(task.dueDate).isSame(now, 'day') && hour === 8 && minute < 15) {
            shouldNotify = true;
            message = `📅 Missão de Hoje: "${task.title}"`;
          }
        }

        if (shouldNotify) {
          // dedupeId: PC e celular abertos geram um aviso só.
          // Só marca como avisado se gravou; se falhar, tenta no próximo ciclo.
          sendBroadcastNotification(
            'Thug Tasks Alert', message, authUserId, 'task',
            `task-${task.id}-${now.format('YYYY-MM-DD-HH')}`
          ).then(ok => {
            if (ok) localStorage.setItem(notifiedKey, 'true');
          });
        }
      });

      // 2. Lembrete de Engajamento Noturno (20h)
      if (hour === 20) {
        const engagementKey = `engagement-${now.format('YYYY-MM-DD')}`;
        if (!localStorage.getItem(engagementKey)) {
          let title = '';
          let body = '';

          if (pendingTasks.length > 0) {
            title = '⚠️ Revisão Noturna';
            body = `Você tem ${pendingTasks.length} missões pendentes. Vai encerrar o dia assim?`;
          } else {
            title = '🌙 Noite Livre?';
            body = 'Noite livre? Aproveite para revisar ou criar uma nova missão para amanhã.';
          }

          sendBroadcastNotification(
            title, body, authUserId, 'engagement',
            `engagement-${now.format('YYYY-MM-DD')}`
          ).then(ok => {
            if (ok) localStorage.setItem(engagementKey, 'true');
          });
        }
      }
    };

    const timer = setInterval(checkNotifications, 5 * 60 * 1000);
    checkNotifications();

    return () => clearInterval(timer);
  }, [pendingTasks, authUserId, loadedPending]);

  // Lógica de Filtro
  const filterTasks = (tasks: Task[]) => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return tasks;
    return tasks.filter(t =>
      t.title.toLowerCase().includes(term) ||
      t.description?.toLowerCase().includes(term)
    );
  };

  // Manipuladores (Handlers)
  const handleNewTask = () => {
    setEditingTaskId(null);
    setFormInitialData({});
    setIsFormOpen(true);
  };

  const handleEditTask = (task: Task) => {
    setEditingTaskId(task.id);
    setFormInitialData({
      title: task.title,
      description: task.description,
      dueDate: task.dueDate,
      reminderTime: task.reminderTime,
      isPinned: task.isPinned
    });
    setIsFormOpen(true);
  };

  // Erro sobe para o formulário, que fica aberto com o digitado.
  const handleSubmitTask = async (input: NewTaskInput, attempt: TaskSaveAttempt) => {
    if (submittingRef.current) throw new Error('Já está salvando. Aguarde a confirmação.');
    submittingRef.current = true;
    try {
      if (editingTaskId) {
        await updateTask(editingTaskId, input);
        showToast('Tarefa atualizada!');
      } else {
        await addTask(input, attempt);
        showToast('Tarefa salva com sucesso!');
      }
      setEditingTaskId(null);
    } finally {
      submittingRef.current = false;
    }
  };

  // Erro sobe para o campo rápido, que mantém o digitado.
  const handleQuickAdd = async (title: string, dueDate: string, attempt: TaskSaveAttempt) => {
    await addTask({ title, dueDate, isPinned: false }, attempt);
    showToast('Missão adicionada!');
  };

  const handlePin = async (id: string, isPinned: boolean) => {
    if (busyTaskIdsRef.current.has(id)) return;
    busyTaskIdsRef.current.add(id);
    try {
      await updateTask(id, { isPinned });
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Não foi possível fixar a tarefa.', 'error');
    } finally {
      busyTaskIdsRef.current.delete(id);
    }
  };

  const handleDeleteTask = async (id: string) => {
    if (busyTaskIdsRef.current.has(id)) return;
    if (!confirm('Tem certeza que deseja explodir essa missão?')) return;
    busyTaskIdsRef.current.add(id);
    try {
      await deleteTask(id);
      showToast('Missão abortada (deletada)!');
      if (editingTaskId === id) {
        setIsFormOpen(false);
        setEditingTaskId(null);
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Não foi possível excluir a tarefa.', 'error');
    } finally {
      busyTaskIdsRef.current.delete(id);
    }
  };

  // Concluir é direto, sem modal obrigatório. Depois abre a nota opcional;
  // fechar sem nota não perde nada (nota existente é preservada).
  const initiateComplete = async (task: Task) => {
    if (busyTaskIdsRef.current.has(task.id)) return;
    busyTaskIdsRef.current.add(task.id);
    try {
      await completeTask(task.id);
      showToast('Tarefa concluída!');
      if ('vibrate' in navigator) {
        navigator.vibrate([100]);
      }
      setCompleteModalTask(task);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Não foi possível concluir a tarefa.', 'error');
    } finally {
      busyTaskIdsRef.current.delete(task.id);
    }
  };

  // Nota/seguimento opcionais, depois de concluída. Erro sobe para o
  // modal, que fica aberto com a nota digitada.
  const saveCompletionNote = async (id: string, note: string, createFollowUp: boolean) => {
    const task = completeModalTask;
    if (note.trim() && note.trim() !== (task?.completionNote || '').trim()) {
      await updateTask(id, { completionNote: note.trim() });
      showToast('Nota salva!');
    }
    if (createFollowUp && task) {
      setEditingTaskId(null);
      setFormInitialData({
        title: `Seguimento: ${task.title}`,
        description: `Ref: ${task.title} concluída em ${dayjs().format('D MMM, YYYY')}. ${note}`,
        isPinned: true
      });
      setTimeout(() => setIsFormOpen(true), 100);
    }
  };

  const groupedCompleted = groupTasksByDate(filterTasks(completedTasks));
  const displayedPending = filterTasks(pendingTasks);

  // Conferindo a sessão: nada de piscar a tela de entrada nem "Tudo limpo".
  if (!authChecked) {
    return (
      <div className="min-h-screen bg-background text-zinc-100 flex items-center justify-center p-6" aria-busy="true">
        <p className="text-zinc-400 text-sm">Carregando…</p>
      </div>
    );
  }

  if (!authUserId) {
    return (
      <>
        {toast && (
          <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
        )}
        <Entrada onAuthenticated={(uid) => setAuthUserId(uid)} />
      </>
    );
  }

  const skeletonCards = (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" aria-busy="true" aria-label="Carregando tarefas">
      {[0, 1, 2, 3, 4, 5].map(i => (
        <div key={i} className="h-36 rounded-2xl bg-zinc-900 border border-zinc-800 animate-pulse" />
      ))}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-zinc-100 overflow-hidden">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      <NotificationMonitor userId={authUserId} />

      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onNewTask={handleNewTask}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        isOffline={isOffline}
        authUserId={authUserId}
        onManualLogin={() => setAuthUserId('')}
        onLogout={handleSignOut}
        onOpenStartupGuide={() => setIsStartupGuideOpen(true)}
        onTestNotification={handleTestNotification}
        onCheckUpdates={handleCheckForUpdates}
      />

      {/* Conteúdo Principal */}
      <main className="flex-1 h-screen overflow-y-auto relative pb-20 md:pb-0 md:pl-0">

        {/* Cabeçalho Mobile com Busca */}
        <div className="md:hidden p-4 border-b border-zinc-800 sticky top-0 bg-background/90 backdrop-blur-md z-10 flex flex-col gap-3">
          <div className="flex justify-between items-center">

            {/* Esquerda: Menu e Versão */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsMobileMenuOpen(true)}
                aria-label="Abrir menu"
                className="text-zinc-400 hover:text-white p-1 -ml-1 min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <Menu size={24} />
              </button>
              <div className="flex flex-col">
                <span className="text-[10px] font-bold font-mono text-zinc-300">v{APP_VERSION}</span>
                <span className="text-[10px] font-bold text-green-500">
                  {isOffline ? 'Sem rede agora' : 'Online'}
                </span>
              </div>
            </div>

            {/* Direita: sair da conta, sempre acessível */}
            <button
              onClick={handleSignOut}
              className="flex items-center gap-2 text-sm text-zinc-300 hover:text-white min-h-[44px] px-3 rounded-lg border border-zinc-800"
            >
              <LogOut size={16} /> Sair
            </button>
          </div>

          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              placeholder="Buscar..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-9 pr-4 py-2 text-sm text-zinc-200 focus:outline-none focus:border-zinc-600"
            />
          </div>
        </div>

        <div className="p-4 md:p-8 max-w-7xl mx-auto pb-32 relative">
          {/* Efeito de Gradiente UX Premium no topo (Desktop) */}
          <div className="hidden md:block absolute top-0 left-0 w-full h-8 bg-gradient-to-b from-background to-transparent z-10 pointer-events-none" />

          <header className="mb-8 flex items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">
                {activeTab === 'pending' ? 'Missões Pendentes' : activeTab === 'completed' ? 'Histórico' : 'Configurações'}
              </h1>
              <p className="text-zinc-500 mt-1">
                {activeTab === 'pending'
                  ? (loadedPending
                      ? `Você tem ${displayedPending.length} tarefas ativas.`
                      : 'Carregando suas tarefas…')
                  : 'Revise suas conquistas passadas.'
                }
              </p>
            </div>
            <button
              onClick={handleSignOut}
              className="hidden md:flex items-center gap-2 text-sm text-zinc-300 hover:text-white min-h-[44px] px-3 rounded-lg border border-zinc-800 shrink-0"
            >
              <LogOut size={16} /> Sair
            </button>
          </header>

          {activeTab === 'settings' ? (
            <SettingsView
              version={APP_VERSION}
              userId={authUserId}
              tasks={[...pendingTasks, ...completedTasks]}
              onLogout={handleSignOut}
              onTestNotification={handleTestNotification}
              onCheckUpdates={handleCheckForUpdates}
              onOpenStartupGuide={() => setIsStartupGuideOpen(true)}
            />
          ) : activeTab === 'pending' ? (
            <>
              <QuickAddInput onAdd={handleQuickAdd} />

              {loadError ? (
                <div role="alert" className="rounded-2xl border border-red-900 bg-red-950/50 p-6 text-center space-y-4">
                  <p className="text-red-200 text-sm">{loadError}</p>
                  <button
                    onClick={() => setSubscriptionNonce(n => n + 1)}
                    className="min-h-[48px] px-5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-sm font-bold"
                  >
                    Tentar de novo
                  </button>
                </div>
              ) : !loadedPending ? (
                skeletonCards
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {displayedPending.length > 0 ? (
                    displayedPending.map(task => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        onComplete={initiateComplete}
                        onPin={handlePin}
                        onEdit={handleEditTask}
                        onDelete={handleDeleteTask}
                      />
                    ))
                  ) : (
                    <div className="col-span-full py-20 text-center text-zinc-600">
                      {searchTerm.trim() ? 'Nenhuma tarefa encontrada.' : 'Tudo limpo. Descanse.'}
                    </div>
                  )}
                </div>
              )}
            </>
          ) : !loadedCompleted ? (
            <div className="space-y-3" aria-busy="true" aria-label="Carregando histórico">
              {[0, 1, 2, 3].map(i => (
                <div key={i} className="h-16 rounded-lg bg-zinc-900 border border-zinc-800 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="space-y-8">
              {Object.keys(groupedCompleted).sort((a, b) => Number(b) - Number(a)).map(year => (
                <div key={year}>
                  {Object.keys(groupedCompleted[year]).map(month => (
                    <div key={`${year}-${month}`} className="mb-8">
                      <h3 className="text-xl font-bold text-zinc-400 mb-4 sticky top-0 bg-background py-2 z-0 border-b border-zinc-800 w-fit pr-8 capitalize">
                        {month} {year}
                      </h3>
                      <div className="space-y-2">
                        {groupedCompleted[year][month].map(task => (
                          <div key={task.id} className="bg-surfaceHover/50 p-4 rounded-lg flex justify-between items-center border border-zinc-800">
                            <div>
                              <p className="font-medium text-zinc-300 line-through decoration-zinc-600">{task.title}</p>
                              {task.completionNote && (
                                <p className="text-sm text-zinc-500 mt-1 flex items-center gap-1">
                                  <Info size={12} /> Nota: {task.completionNote}
                                </p>
                              )}
                            </div>
                            <span className="text-xs text-zinc-600 font-mono capitalize">
                              {dayjs(task.completedAt).format('D MMM')}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
              {completedTasks.length === 0 && (
                <div className="py-20 text-center text-zinc-600">Sem histórico ainda.</div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Modais */}
      <TaskForm
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        onSubmit={handleSubmitTask}
        initialData={formInitialData}
        onDelete={() => editingTaskId && handleDeleteTask(editingTaskId)}
      />

      <CompleteModal
        isOpen={!!completeModalTask}
        task={completeModalTask}
        onClose={() => setCompleteModalTask(null)}
        onConfirm={saveCompletionNote}
      />

      <StartupGuide
        isOpen={isStartupGuideOpen}
        onClose={() => setIsStartupGuideOpen(false)}
      />

      <MobileMenu
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        authUserId={authUserId}
        isOffline={isOffline}
        onManualLogin={() => setAuthUserId('')}
        onLogout={handleSignOut}
        onOpenStartupGuide={() => setIsStartupGuideOpen(true)}
        onTestNotification={handleTestNotification}
        onCheckUpdates={handleCheckForUpdates}
        setActiveTab={setActiveTab}
      />

    </div>
  );
};

export default App;
