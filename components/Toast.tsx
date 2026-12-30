import React, { useEffect, useRef } from 'react';
import { CheckCircle, XCircle, X } from 'lucide-react';

interface Props {
    message: string;
    type?: 'success' | 'error';
    onClose: () => void;
}

const Toast: React.FC<Props> = ({ message, type = 'success', onClose }) => {
    // Some sozinho; erro fica um pouco mais para dar tempo de ler.
    // onClose em ref: função nova a cada render do App não reinicia o relógio.
    const onCloseRef = useRef(onClose);
    onCloseRef.current = onClose;
    useEffect(() => {
        const timer = setTimeout(() => onCloseRef.current(), type === 'error' ? 6000 : 4000);
        return () => clearTimeout(timer);
    }, [message, type]);

    return (
        // Embaixo, acima da barra inferior do celular (h-16 + botão central),
        // e sem capturar toque: só o botão fechar recebe toque.
        // Assim nunca cobre o topo nem bloqueia botão atrás dele.
        <div className="fixed bottom-28 md:bottom-6 left-1/2 -translate-x-1/2 z-50 w-[calc(100vw-2rem)] max-w-md pointer-events-none">
            <div
                role={type === 'error' ? 'alert' : 'status'}
                aria-live={type === 'error' ? 'assertive' : 'polite'}
                className={`flex items-center gap-3 pl-4 pr-1 py-1 rounded-lg shadow-xl border backdrop-blur-md animate-in ${type === 'success'
                        ? 'bg-emerald-950/95 border-emerald-800 text-emerald-100'
                        : 'bg-red-950/95 border-red-800 text-red-100'
                    }`}
            >
                {type === 'success'
                    ? <CheckCircle size={18} className="shrink-0" aria-hidden />
                    : <XCircle size={18} className="shrink-0" aria-hidden />}
                <span className="flex-1 text-sm font-medium py-2 break-words">{message}</span>
                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Fechar aviso"
                    className="pointer-events-auto shrink-0 w-11 h-11 flex items-center justify-center rounded-lg text-zinc-100 hover:bg-white/10 active:scale-95 transition"
                >
                    <X size={18} aria-hidden />
                </button>
            </div>
        </div>
    );
};

export default Toast;
