import React, { useEffect } from 'react';
import { X, LogIn, LogOut, Wifi, WifiOff, Settings } from 'lucide-react';
import Logo from './Logo';
import { APP_VERSION } from '../src/constants';

interface MobileMenuProps {
    isOpen: boolean;
    onClose: () => void;
    authUserId: string | null;
    isOffline: boolean;
    onManualLogin: () => void;
    onOpenStartupGuide: () => void;
    onTestNotification: () => void;
    onCheckUpdates: () => void;
    setActiveTab: (tab: 'pending' | 'completed' | 'settings') => void;
    /** Novo: App passa signOut aqui. Sem a prop, o botão Sair não aparece. */
    onLogout?: () => void;
}

const MobileMenu: React.FC<MobileMenuProps> = ({
    isOpen,
    onClose,
    authUserId,
    isOffline,
    onManualLogin,
    setActiveTab,
    onLogout
}) => {
    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    return (
        <>
            <div
                className={`fixed inset-0 bg-black/80 backdrop-blur-sm z-50 transition-opacity duration-300 md:hidden ${isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                    }`}
                onClick={onClose}
                aria-hidden="true"
            />

            {/* Fechado = invisível de verdade: fora do toque e do Tab */}
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Menu"
                aria-hidden={!isOpen}
                className={`fixed top-0 left-0 w-3/4 max-w-xs h-full bg-zinc-900 border-r border-zinc-800 z-50 transform transition-transform duration-300 ease-in-out md:hidden flex flex-col ${isOpen ? 'translate-x-0 visible' : '-translate-x-full invisible'
                    }`}
            >
                <div className="p-4 border-b border-zinc-800 flex justify-between items-center bg-zinc-950/50">
                    <div className="flex items-center gap-3">
                        <Logo size={32} />
                        <span className="font-bold text-zinc-100 italic tracking-tight">Thug Tasks</span>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Fechar menu"
                        className="w-11 h-11 -mr-2 flex items-center justify-center rounded-lg text-zinc-300 hover:text-white hover:bg-zinc-800 active:scale-95 transition"
                    >
                        <X size={24} aria-hidden />
                    </button>
                </div>

                <div className="flex-1 p-4 space-y-6 overflow-y-auto">
                    {/* Status, sem UID na tela */}
                    <div className="bg-zinc-950 rounded-lg p-3 border border-zinc-800">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs text-zinc-400 font-mono">STATUS</span>
                            {isOffline ? (
                                <WifiOff size={16} className="text-orange-400" aria-hidden />
                            ) : (
                                <Wifi size={16} className="text-green-400" aria-hidden />
                            )}
                        </div>
                        <div className="flex items-center gap-2">
                            <div className={`w-2 h-2 rounded-full ${authUserId ? 'bg-green-400' : 'bg-red-400'}`} aria-hidden />
                            <span className="text-sm text-zinc-200 font-medium">
                                {authUserId ? (isOffline ? 'Conectado, sem rede agora' : 'Conectado') : 'Desconectado'}
                            </span>
                        </div>

                        {!authUserId && (
                            <button
                                type="button"
                                onClick={() => { onManualLogin(); onClose(); }}
                                className="mt-3 w-full min-h-[44px] py-2 bg-green-700/20 text-green-300 border border-green-700/50 rounded-lg flex items-center justify-center gap-2 text-sm font-bold hover:bg-green-700/30 active:scale-[0.98] transition"
                            >
                                <LogIn size={16} aria-hidden /> Tentar conexão
                            </button>
                        )}
                    </div>

                    <div className="space-y-2">
                        <span className="text-xs text-zinc-400 font-mono px-1">NAVEGAÇÃO</span>

                        <button
                            type="button"
                            onClick={() => { setActiveTab('settings'); onClose(); }}
                            className="w-full min-h-[52px] flex items-center gap-3 p-3 rounded-lg bg-zinc-800/50 text-zinc-100 hover:bg-zinc-800 border border-zinc-700/50 active:scale-[0.98] transition"
                        >
                            <div className="p-2 bg-sky-500/10 rounded-md text-sky-400">
                                <Settings size={18} aria-hidden />
                            </div>
                            <div className="flex flex-col items-start">
                                <span className="text-sm font-medium">Configurações</span>
                                <span className="text-xs text-zinc-400">Lembretes, backup e sair</span>
                            </div>
                        </button>

                        {authUserId && onLogout && (
                            <button
                                type="button"
                                onClick={() => { onClose(); onLogout(); }}
                                className="w-full min-h-[52px] flex items-center gap-3 p-3 rounded-lg bg-zinc-800/50 text-zinc-100 hover:bg-zinc-800 border border-zinc-700/50 active:scale-[0.98] transition"
                            >
                                <div className="p-2 bg-red-500/10 rounded-md text-red-300">
                                    <LogOut size={18} aria-hidden />
                                </div>
                                <span className="text-sm font-medium">Sair da conta</span>
                            </button>
                        )}
                    </div>
                </div>

                <div className="p-4 border-t border-zinc-800 text-center">
                    <span className="text-xs text-zinc-400 font-bold font-mono">v{APP_VERSION}</span>
                </div>
            </div>
        </>
    );
};

export default MobileMenu;
