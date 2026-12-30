import React, { useEffect, useState } from 'react';
import { Task } from '../types';
import { CheckCircle, ArrowRight } from 'lucide-react';

interface Props {
  task: Task | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (id: string, note: string, createFollowUp: boolean) => Promise<void>;
}

// A tarefa JÁ foi concluída antes deste modal abrir (concluir é direto).
// Aqui a nota e o seguimento são opcionais: fechar em "Agora não" não
// perde nada, e uma nota que já existia vem preenchida e é preservada.
const CompleteModal: React.FC<Props> = ({ task, isOpen, onClose, onConfirm }) => {
  const [note, setNote] = useState('');
  const [createFollowUp, setCreateFollowUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && task) {
      setNote(task.completionNote || '');
      setCreateFollowUp(false);
      setError(null);
    }
  }, [isOpen, task]);

  const handleConfirm = async () => {
    if (!task || loading) return;
    setLoading(true);
    setError(null);
    try {
      await onConfirm(task.id, note, createFollowUp);
      onClose();
    } catch (err) {
      // Modal continua aberto com a nota digitada.
      setError(err instanceof Error ? err.message : 'Não foi possível salvar a nota. Tente de novo.');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !task) return null;

  const nothingToSave = !createFollowUp && note.trim() === (task.completionNote || '').trim();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm bg-zinc-900 border border-sky-500/30 rounded-2xl shadow-2xl p-6 text-center">

        <div className="mx-auto w-12 h-12 bg-sky-500/10 rounded-full flex items-center justify-center mb-4 text-sky-500">
          <CheckCircle size={24} />
        </div>

        <h3 className="text-xl font-bold text-white mb-2">Tarefa concluída!</h3>
        <p className="text-zinc-400 text-sm mb-1 truncate px-4">"{task.title}"</p>
        <p className="text-zinc-500 text-xs mb-6">Já está salva no histórico. Nota e seguimento são opcionais.</p>

        <div className="text-left space-y-4 mb-6">
          <div>
            <label className="block text-xs font-bold uppercase text-zinc-600 mb-1">Nota de conclusão (opcional)</label>
            <input
              type="text"
              placeholder="Como foi?"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-3 text-sm text-zinc-100 focus:border-sky-500 focus:outline-none"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={loading}
            />
          </div>

          <label className="flex items-center gap-3 p-3 bg-zinc-950 border border-zinc-800 rounded-lg cursor-pointer hover:border-zinc-700 transition-colors">
            <div className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${createFollowUp ? 'bg-sky-600 border-sky-600' : 'border-zinc-600'}`}>
              {createFollowUp && <CheckCircle size={12} className="text-white" />}
            </div>
            <input
              type="checkbox"
              className="hidden"
              checked={createFollowUp}
              onChange={(e) => setCreateFollowUp(e.target.checked)}
              disabled={loading}
            />
            <div className="text-left">
              <span className="block text-sm font-medium text-zinc-200">Criar seguimento</span>
              <span className="block text-[10px] text-zinc-500">Abre novo formulário imediatamente</span>
            </div>
          </label>

          {error && (
            <p role="alert" className="text-sm text-red-300 bg-red-950/60 border border-red-900 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
        </div>

        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={loading}
            className="flex-1 min-h-[48px] py-3 text-sm font-medium text-zinc-400 hover:text-white transition-colors disabled:opacity-50"
          >
            Agora não
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading || nothingToSave}
            className="flex-1 min-h-[48px] py-3 bg-sky-600 hover:bg-sky-500 text-white rounded-lg font-bold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? 'Salvando...' : createFollowUp ? 'Salvar e seguir' : 'Salvar nota'} <ArrowRight size={16} />
          </button>
        </div>

      </div>
    </div>
  );
};

export default CompleteModal;
