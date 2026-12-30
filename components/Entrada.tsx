import React, { useRef, useState } from 'react';
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../services/firebase";
import { Eye, EyeOff, ShieldCheck, ArrowRight } from 'lucide-react';
import Logo from './Logo';
import { APP_VERSION, MASTER_EMAIL } from '../src/constants';

interface EntradaProps {
    onAuthenticated: (uid: string) => void;
}

// Erro do Firebase traduzido para o que a pessoa precisa fazer, sem jargão
const mensagemDeErro = (code?: string): string => {
    switch (code) {
        case 'auth/invalid-credential':
        case 'auth/wrong-password':
        case 'auth/user-not-found':
            return 'Senha incorreta. Confira e tente de novo.';
        case 'auth/too-many-requests':
            return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
        case 'auth/network-request-failed':
            return 'Sem conexão com a internet. Confira a rede e tente de novo.';
        case 'auth/user-disabled':
            return 'Este acesso foi desativado.';
        default:
            return 'Não foi possível entrar agora. Tente de novo.';
    }
};

const Entrada: React.FC<EntradaProps> = ({ onAuthenticated }) => {
    const [senha, setSenha] = useState('');
    const [showSenha, setShowSenha] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const senhaRef = useRef<HTMLInputElement>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (loading) return;

        if (!senha) {
            setError('Digite a senha para entrar.');
            senhaRef.current?.focus();
            return;
        }

        // Botão responde na hora (regra dos 0,1s): "Entrando…" e trava toque duplo
        setLoading(true);
        setError(null);

        try {
            const email = MASTER_EMAIL;
            const userCredential = await signInWithEmailAndPassword(auth, email, senha);
            onAuthenticated(userCredential.user.uid);
        } catch (err: any) {
            setError(mensagemDeErro(err?.code));
            if ('vibrate' in navigator) {
                navigator.vibrate([50, 50, 50]);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-black flex items-center justify-center p-6 font-sans selection:bg-zinc-800 selection:text-white">
            <div className="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden>
                <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-zinc-900/40 rounded-full blur-[120px]" />
                <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-zinc-900/20 rounded-full blur-[120px]" />
            </div>

            <div className="w-full max-w-sm z-10 animate-in">
                <div className="text-center mb-10">
                    <div className="inline-flex items-center justify-center mb-6 drop-shadow-[0_0_15px_rgba(56,189,248,0.3)]">
                        <Logo size={80} />
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight text-zinc-100 mb-1 italic">Thug Tasks</h1>
                    <p className="text-zinc-400 text-sm">Suas tarefas, sem distração.</p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                    {/* Campo de usuário oculto para o navegador reconhecer e oferecer salvar a senha */}
                    <input
                        type="email"
                        name="username"
                        value={MASTER_EMAIL}
                        readOnly
                        className="hidden"
                        autoComplete="username"
                        aria-hidden="true"
                        tabIndex={-1}
                    />

                    <div>
                        <label htmlFor="entrada-senha" className="sr-only">Senha</label>
                        <div className="relative group">
                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none" aria-hidden>
                                <ShieldCheck size={18} className="text-zinc-400 group-focus-within:text-sky-300 transition-colors" />
                            </div>
                            <input
                                ref={senhaRef}
                                id="entrada-senha"
                                type={showSenha ? "text" : "password"}
                                name="password"
                                value={senha}
                                onChange={(e) => { setSenha(e.target.value); if (error) setError(null); }}
                                placeholder="Sua senha"
                                autoComplete="current-password"
                                aria-invalid={!!error}
                                aria-describedby={error ? 'entrada-erro' : undefined}
                                className="w-full min-h-[52px] bg-zinc-900/50 border border-zinc-700 rounded-xl pl-11 pr-14 py-4 text-base text-white placeholder-zinc-400 focus:outline-none focus:border-sky-500 focus:bg-zinc-900 transition-colors"
                            />
                            <button
                                type="button"
                                onClick={() => setShowSenha(!showSenha)}
                                aria-label={showSenha ? 'Ocultar senha' : 'Mostrar senha'}
                                aria-pressed={showSenha}
                                className="absolute right-1 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-100 active:scale-95 transition"
                            >
                                {showSenha ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
                            </button>
                        </div>
                    </div>

                    {error && (
                        <div
                            id="entrada-erro"
                            role="alert"
                            className="text-red-200 text-sm text-center font-medium bg-red-950/60 border border-red-900 rounded-xl px-4 py-3 animate-in"
                        >
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        aria-busy={loading}
                        className="w-full min-h-[52px] bg-white text-black font-bold py-4 rounded-xl flex items-center justify-center gap-2 transition hover:bg-zinc-200 active:scale-[0.98] disabled:opacity-60 disabled:active:scale-100 shadow-xl"
                    >
                        {loading ? (
                            <>
                                <span className="w-5 h-5 border-2 border-black/20 border-t-black rounded-full animate-spin" aria-hidden />
                                Entrando…
                            </>
                        ) : (
                            <>
                                Entrar
                                <ArrowRight size={18} aria-hidden />
                            </>
                        )}
                    </button>
                </form>

                <footer className="mt-12 text-center">
                    <p className="text-xs font-mono text-zinc-400">Thug Tasks v{APP_VERSION}</p>
                </footer>
            </div>
        </div>
    );
};

export default Entrada;
