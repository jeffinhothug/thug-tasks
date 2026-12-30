import React, { useEffect } from 'react';
import { X, BellRing, Monitor } from 'lucide-react';

interface StartupGuideProps {
    isOpen: boolean;
    onClose: () => void;
}

const StartupGuide: React.FC<StartupGuideProps> = ({ isOpen, onClose }) => {
    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="startup-guide-title"
                className="bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto relative animate-in"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="p-6 pb-4 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-purple-500/10 rounded-lg border border-purple-500/20">
                            <Monitor size={20} className="text-purple-400" aria-hidden />
                        </div>
                        <h2 id="startup-guide-title" className="text-xl font-bold text-zinc-100">Iniciar com Windows</h2>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Fechar guia"
                        className="w-11 h-11 -mr-2 flex items-center justify-center text-zinc-300 hover:text-white hover:bg-zinc-800 rounded-lg active:scale-95 transition"
                    >
                        <X size={20} aria-hidden />
                    </button>
                </div>

                <div className="p-6 space-y-6 text-zinc-300 text-sm leading-relaxed">
                    {/* Promessa honesta: lembrete só com o app aberto */}
                    <div className="bg-sky-950/50 p-4 rounded-lg border border-sky-900 text-sm text-sky-100 flex gap-3">
                        <BellRing size={18} className="shrink-0 mt-0.5 text-sky-300" aria-hidden />
                        <p>
                            O lembrete só chega <b>com o app aberto</b>. Com o app fechado, o aviso não chega.
                            Iniciar junto com o Windows ajuda porque o app já fica aberto desde que você liga o PC.
                        </p>
                    </div>

                    <p>
                        O navegador não deixa o site se configurar sozinho para iniciar com o sistema.
                        Você configura uma vez, em <b>3 passos</b>:
                    </p>

                    <ol className="space-y-4 list-decimal list-inside marker:text-purple-400 marker:font-bold">
                        <li className="pl-2">
                            <span className="font-semibold text-white">Instale o app:</span>
                            <br />
                            Procure o ícone de instalação <span className='inline-block border border-zinc-600 rounded px-1 text-xs text-zinc-200'>+</span> ou "Instalar Thug Tasks" na barra de endereço do navegador.
                        </li>

                        <li className="pl-2">
                            <span className="font-semibold text-white">Abra as configurações do app:</span>
                            <br />
                            Digite <code className="bg-zinc-950 px-2 py-1 rounded text-purple-300 select-all border border-zinc-800">chrome://apps</code> (ou <code className="bg-zinc-950 px-2 py-1 rounded text-purple-300 select-all border border-zinc-800">edge://apps</code>) na barra de endereço e dê Enter.
                        </li>

                        <li className="pl-2">
                            <span className="font-semibold text-white">Ative a inicialização:</span>
                            <br />
                            Clique com o botão direito no ícone do <b>Thug Tasks</b>, escolha <span className="text-white font-medium">"Configurações"</span> e marque <span className="text-green-300 font-medium">"Iniciar app ao fazer login"</span>.
                        </li>
                    </ol>
                </div>

                <div className="p-6 pt-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-full min-h-[48px] py-3 bg-zinc-100 text-zinc-900 font-bold rounded-lg hover:bg-zinc-200 active:scale-[0.98] transition"
                    >
                        Entendi
                    </button>
                </div>
            </div>
        </div>
    );
};

export default StartupGuide;
