import React, { useRef, useState } from 'react';
import { Plus, CornerDownLeft } from 'lucide-react';
import dayjs from 'dayjs';
import { TaskSaveAttempt } from '../types';
import { newSaveAttempt } from '../services/taskLogic';

interface Props {
    onAdd: (title: string, dueDate: string, attempt: TaskSaveAttempt) => Promise<void>;
}

const QuickAddInput: React.FC<Props> = ({ onAdd }) => {
    const [title, setTitle] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // Mesma tentativa até salvar: tentar de novo após erro/timeout não duplica.
    const attemptRef = useRef<TaskSaveAttempt | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim() || loading) return;

        setLoading(true);
        setError(null);
        if (!attemptRef.current) attemptRef.current = newSaveAttempt();
        try {
            // Prazo padrão: amanhã, como dia local (erro 78: sem toISOString)
            const tomorrow = dayjs().add(1, 'day').format('YYYY-MM-DD');
            await onAdd(title.trim(), tomorrow, attemptRef.current);
            // Só limpa depois da confirmação do Firestore.
            setTitle('');
            attemptRef.current = null;
        } catch (err) {
            // Mantém o digitado para tentar de novo sem redigitar.
            setError(err instanceof Error ? err.message : 'Não foi possível salvar. Tente de novo.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="mb-6">
            <div className="relative group">
                <div className={`absolute inset-y-0 left-4 flex items-center transition-colors ${loading ? 'text-sky-500' : 'text-zinc-500 group-focus-within:text-sky-400'}`}>
                    <Plus size={20} className={loading ? 'animate-spin' : ''} />
                </div>

                <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    disabled={loading}
                    placeholder="Adicionar nova missão rápida..."
                    aria-label="Adicionar nova missão rápida"
                    className="w-full bg-surface border border-zinc-800 rounded-xl py-4 pl-12 pr-12 text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-sky-500/50 focus:ring-1 focus:ring-sky-500/50 focus:bg-surfaceHover transition-all shadow-lg shadow-black/20"
                />

                <div className="absolute inset-y-0 right-4 flex items-center pointer-events-none">
                    <span className="text-xs font-mono text-zinc-600 border border-zinc-800 rounded px-1.5 py-0.5 bg-zinc-900/50 opacity-0 group-focus-within:opacity-100 transition-opacity flex items-center gap-1">
                        ENTER <CornerDownLeft size={10} />
                    </span>
                </div>
            </div>
            {error && (
                <p role="alert" className="mt-2 text-sm text-red-300 bg-red-950/60 border border-red-900 rounded-lg px-3 py-2">
                    {error}
                </p>
            )}
        </form>
    );
};

export default QuickAddInput;
