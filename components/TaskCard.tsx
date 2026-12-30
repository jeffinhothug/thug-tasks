import React from 'react';
import { Task, TaskPriority } from '../types';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import { Pin, Calendar, Check } from 'lucide-react';

dayjs.extend(relativeTime);

interface Props {
  task: Task;
  onComplete: (task: Task) => void;
  onPin: (id: string, isPinned: boolean) => void;
  onEdit: (task: Task) => void;
  onDelete: (id: string) => void;
}

const TaskCard: React.FC<Props> = ({ task, onComplete, onPin, onEdit }) => {

  const priorityColors = {
    [TaskPriority.HIGH]: 'border-red-500/50 hover:border-red-500 shadow-red-900/10',
    [TaskPriority.MEDIUM]: 'border-yellow-500/50 hover:border-yellow-500 shadow-yellow-900/10',
    [TaskPriority.LOW]: 'border-blue-500/50 hover:border-blue-500 shadow-blue-900/10'
  };

  // Selos: *-400 sobre surface zinc-900 = 6,4:1 a 11,6:1 (aprovado)
  const priorityBadge = {
    [TaskPriority.HIGH]: 'text-red-400 bg-red-400/10',
    [TaskPriority.MEDIUM]: 'text-yellow-400 bg-yellow-400/10',
    [TaskPriority.LOW]: 'text-blue-400 bg-blue-400/10'
  };

  const [, setTick] = React.useState(0);
  React.useEffect(() => {
    const timer = setInterval(() => setTick(t => t + 1), 60000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div
      onClick={() => onEdit(task)}
      className={`relative bg-surface border ${priorityColors[task.priority]} rounded-xl p-4 transition-shadow duration-300 hover:shadow-lg flex flex-col justify-between h-full cursor-pointer`}
    >
      {/* Header: selo + fixar sempre visível (celular não tem hover), alvo 44px */}
      <div className="flex justify-between items-center mb-2 -mr-2">
        <span className={`text-[11px] font-bold uppercase tracking-wider px-2 py-1 rounded-full ${priorityBadge[task.priority]}`}>
          {task.priority === TaskPriority.HIGH ? 'ALTA' : task.priority === TaskPriority.MEDIUM ? 'MÉDIA' : 'BAIXA'}
        </span>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onPin(task.id, !task.isPinned); }}
          aria-label={task.isPinned ? "Desafixar tarefa" : "Fixar tarefa"}
          aria-pressed={task.isPinned}
          title={task.isPinned ? "Desafixar" : "Fixar no topo"}
          className={`w-11 h-11 shrink-0 flex items-center justify-center rounded-full transition-colors active:scale-95 ${task.isPinned
            ? 'text-sky-400 bg-sky-400/10'
            : 'text-zinc-400 hover:text-sky-300 hover:bg-zinc-800'}`}
        >
          <Pin size={18} className={task.isPinned ? 'fill-sky-400' : ''} aria-hidden />
        </button>
      </div>

      {/* Content: apoio em zinc-400 (6,9:1 sobre o card), nunca zinc-500/600 */}
      <div className="mb-4 flex-1">
        <h3 className="text-zinc-100 font-semibold mb-1 leading-snug">{task.title}</h3>
        {task.description && (
          <p className="text-zinc-400 text-sm line-clamp-2">{task.description}</p>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800">
        <div className="flex items-center flex-wrap gap-x-1.5 gap-y-1 text-zinc-400 text-xs min-w-0">
          <Calendar size={14} aria-hidden />
          <span>{dayjs(task.dueDate).format('D MMM')}</span>
          <span aria-hidden>•</span>
          <span className={task.priority === TaskPriority.HIGH ? 'text-red-400 font-medium' : ''}>
            {dayjs(task.dueDate).fromNow(true)} restantes
          </span>
          {task.reminderTime && (
            <span className="text-[11px] bg-zinc-800 px-1.5 py-0.5 rounded text-zinc-300">
              lembrete {dayjs(task.reminderTime).format('HH:mm')}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onComplete(task); }}
          aria-label="Concluir tarefa"
          title="Concluir tarefa"
          className="w-11 h-11 shrink-0 rounded-full border border-zinc-500 flex items-center justify-center text-zinc-300 hover:bg-sky-700 hover:border-sky-700 hover:text-white active:scale-95 transition-colors"
        >
          <Check size={18} aria-hidden />
        </button>
      </div>
    </div>
  );
};

export default TaskCard;
