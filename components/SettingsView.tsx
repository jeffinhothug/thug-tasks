import React, { useEffect, useRef, useState } from 'react';
import {
    Bell,
    RefreshCw,
    Monitor,
    Download,
    FileDown,
    Copy,
    LogOut,
    Volume2,
    ListTodo,
} from 'lucide-react';
import { requestNotificationPermission } from '../services/messaging';
import { db } from '../services/firebase';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { NotificationSettings, Task } from '../types';

interface SettingsViewProps {
    version: string;
    userId: string;
    onTestNotification: () => void;
    onCheckUpdates: () => void;
    onOpenStartupGuide: () => void;
    /** Novo: App passa pendentes + concluídas. Sem a prop, o backup não aparece (nada de botão morto). */
    tasks?: Task[];
    /** Novo: App passa signOut aqui. Sem a prop, o botão Sair não aparece. */
    onLogout?: () => void;
}

const card = 'bg-zinc-900/50 border border-zinc-800 rounded-2xl p-5';
const primaryBtn = 'w-full min-h-[48px] bg-sky-700 hover:bg-sky-600 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-60';
const ghostBtn = 'w-full min-h-[48px] bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition active:scale-[0.98] border border-zinc-700 disabled:opacity-60';
const errorBox = 'text-red-200 text-sm bg-red-950/60 border border-red-900 rounded-xl px-4 py-3';

const SettingsView: React.FC<SettingsViewProps> = ({
    version,
    userId,
    onTestNotification,
    onCheckUpdates,
    onOpenStartupGuide,
    tasks,
    onLogout,
}) => {
    const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
    const [permission, setPermission] = useState<NotificationPermission>(
        'Notification' in window ? Notification.permission : 'denied'
    );
    const [enabling, setEnabling] = useState(false);
    const [notifError, setNotifError] = useState<string | null>(null);
    const [settings, setSettings] = useState<NotificationSettings>({
        system: true,
        tasks: true,
        engagement: true,
        sounds: true,
        volume: 0.8,
        lastUpdated: '',
    });
    const [settingsError, setSettingsError] = useState<string | null>(null);
    const [savingKey, setSavingKey] = useState<'tasks' | 'sounds' | null>(null);
    const [checkingUpdate, setCheckingUpdate] = useState(false);
    const [exportFile, setExportFile] = useState<{ url: string; name: string; count: number; json: string } | null>(null);
    const [exportMsg, setExportMsg] = useState<string | null>(null);
    const exportUrlRef = useRef<string | null>(null);

    useEffect(() => {
        // Preferências salvas; erro de leitura aparece na tela, não finge sucesso
        const unsub = onSnapshot(
            doc(db, 'users', userId),
            (snap) => {
                if (snap.exists() && snap.data().notificationSettings) {
                    setSettings(snap.data().notificationSettings);
                }
            },
            () => setSettingsError('Não consegui ler suas preferências salvas. Confira a conexão e recarregue a página.')
        );

        const onInstallPrompt = (e: any) => {
            e.preventDefault();
            setDeferredPrompt(e);
        };
        window.addEventListener('beforeinstallprompt', onInstallPrompt);

        return () => {
            unsub();
            window.removeEventListener('beforeinstallprompt', onInstallPrompt);
            if (exportUrlRef.current) URL.revokeObjectURL(exportUrlRef.current);
        };
    }, [userId]);

    const handleEnableNotifications = async () => {
        if (enabling) return;
        setEnabling(true); // responde na hora
        setNotifError(null);
        try {
            const token = await requestNotificationPermission(userId);
            const current = 'Notification' in window ? Notification.permission : 'denied';
            setPermission(current);
            if (!token) {
                // Permissão liberada mas token não salvou também é erro visível
                setNotifError(
                    current === 'denied'
                        ? 'Permissão negada. Libere as notificações nas configurações do navegador e tente de novo.'
                        : current === 'granted'
                            ? 'Permissão liberada, mas não salvou neste aparelho. Confira a conexão e toque em Ativar de novo.'
                            : 'Permissão não ativada. Toque em Ativar e aceite o pedido do navegador.'
                );
            }
        } finally {
            setEnabling(false);
        }
    };

    const toggleSetting = async (key: 'tasks' | 'sounds') => {
        if (savingKey) return;
        const previous = settings;
        const next: NotificationSettings = {
            ...settings,
            [key]: !settings[key],
            lastUpdated: new Date().toISOString(),
        };
        setSettings(next);
        setSavingKey(key);
        setSettingsError(null);
        try {
            // setDoc com merge: cria o documento se ainda não existir
            // (updateDoc falhava em silêncio e a preferência nunca salvava)
            await setDoc(doc(db, 'users', userId), { notificationSettings: next }, { merge: true });
        } catch {
            setSettings(previous); // volta atrás: não finge que salvou
            setSettingsError('Não salvou. Confira a conexão e tente de novo.');
        } finally {
            setSavingKey(null);
        }
    };

    const handleInstall = async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') setDeferredPrompt(null);
    };

    const handleCheckUpdates = () => {
        if (checkingUpdate) return;
        setCheckingUpdate(true);
        onCheckUpdates();
        window.setTimeout(() => setCheckingUpdate(false), 3000);
    };

    // Backup JSON (erro 20): gera o arquivo, tenta baixar e deixa
    // botão visível de reserva com o nome do arquivo. Nunca avisa
    // sucesso sem o arquivo estar na tela para tocar.
    const handleExport = () => {
        if (!tasks) return;
        const now = new Date();
        const pad = (n: number) => String(n).padStart(2, '0');
        const name = `thug-tasks-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
        const json = JSON.stringify(
            { app: 'Thug Tasks', versao: version, exportadoEm: now.toISOString(), tarefas: tasks },
            null,
            2
        );
        if (exportUrlRef.current) URL.revokeObjectURL(exportUrlRef.current);
        const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        exportUrlRef.current = url; // URL viva até o próximo backup ou sair da tela
        setExportFile({ url, name, count: tasks.length, json });
        setExportMsg(null);

        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
    };

    const handleCopyExport = async () => {
        if (!exportFile) return;
        try {
            await navigator.clipboard.writeText(exportFile.json);
            setExportMsg('Conteúdo copiado. Cole onde quiser guardar.');
        } catch {
            setExportMsg('Não consegui copiar aqui. Use o botão "Baixar o arquivo" acima.');
        }
    };

    const toggleRow = (key: 'tasks' | 'sounds', label: string, hint: string, Icon: typeof Bell) => (
        <button
            type="button"
            onClick={() => toggleSetting(key)}
            disabled={savingKey !== null}
            aria-pressed={settings[key]}
            className="w-full min-h-[52px] flex items-center justify-between gap-3 p-3 rounded-xl border border-zinc-800 bg-black/20 text-left active:scale-[0.99] transition disabled:opacity-60"
        >
            <span className="flex items-center gap-3 min-w-0">
                <Icon size={18} className="text-sky-400 shrink-0" aria-hidden />
                <span>
                    <span className="block text-sm font-bold text-zinc-100">
                        {label}{savingKey === key ? ' — salvando…' : ''}
                    </span>
                    <span className="block text-xs text-zinc-400">{hint}</span>
                </span>
            </span>
            <span
                aria-hidden
                className={`w-11 h-6 shrink-0 rounded-full relative transition-colors ${settings[key] ? 'bg-sky-600' : 'bg-zinc-700'}`}
            >
                <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full transition-all ${settings[key] ? 'right-0.5' : 'left-0.5'}`} />
            </span>
        </button>
    );

    return (
        <div className="max-w-3xl mx-auto space-y-4 animate-in">
            <p className="text-zinc-400 text-sm">Lembretes, backup das tarefas e o app neste aparelho.</p>

            {/* Lembretes: promessa honesta, só com o app aberto */}
            <section className={card} aria-labelledby="cfg-lembretes">
                <h3 id="cfg-lembretes" className="text-lg font-bold text-zinc-100 flex items-center gap-2 mb-1">
                    <Bell size={20} className="text-emerald-400" aria-hidden /> Lembretes
                </h3>
                <p className="text-sm text-zinc-300 mb-4">
                    O lembrete chega <b>com o app aberto</b> neste aparelho.
                    Com o app fechado, o aviso não chega.
                </p>

                <p className="text-sm mb-4">
                    <span className="text-zinc-400">Neste aparelho: </span>
                    <span className={permission === 'granted' ? 'text-emerald-300 font-bold' : 'text-zinc-200 font-bold'}>
                        {permission === 'granted' ? 'permitido' : permission === 'denied' ? 'bloqueado no navegador' : 'ainda não ativado'}
                    </span>
                </p>

                {notifError && <div role="alert" className={`${errorBox} mb-4`}>{notifError}</div>}
                {settingsError && <div role="alert" className={`${errorBox} mb-4`}>{settingsError}</div>}

                <div className="space-y-3">
                    {permission !== 'granted' ? (
                        <button type="button" onClick={handleEnableNotifications} disabled={enabling} aria-busy={enabling} className={primaryBtn}>
                            <Bell size={18} aria-hidden />
                            {enabling ? 'Ativando…' : 'Ativar lembrete neste aparelho'}
                        </button>
                    ) : (
                        <button type="button" onClick={onTestNotification} className={ghostBtn}>
                            <Bell size={18} aria-hidden /> Testar lembrete neste aparelho
                        </button>
                    )}

                    {toggleRow('tasks', 'Lembrete de tarefa', 'Avisa no horário marcado, com o app aberto', ListTodo)}
                    {toggleRow('sounds', 'Som do lembrete', 'Toca um som junto com o aviso', Volume2)}
                </div>
            </section>

            {/* Backup: só aparece se o App passar as tarefas */}
            {tasks && (
                <section className={card} aria-labelledby="cfg-backup">
                    <h3 id="cfg-backup" className="text-lg font-bold text-zinc-100 flex items-center gap-2 mb-1">
                        <FileDown size={20} className="text-sky-400" aria-hidden /> Backup das tarefas
                    </h3>
                    <p className="text-sm text-zinc-300 mb-4">
                        Baixa um arquivo JSON com suas {tasks.length} {tasks.length === 1 ? 'tarefa' : 'tarefas'} (pendentes e concluídas).
                        Guarde onde quiser.
                    </p>
                    <button type="button" onClick={handleExport} className={primaryBtn}>
                        <Download size={18} aria-hidden /> Gerar backup JSON
                    </button>

                    {exportFile && (
                        <div className="mt-4 space-y-3 bg-black/30 border border-zinc-800 rounded-xl p-4">
                            <p className="text-sm text-zinc-200">
                                Arquivo pronto: <b className="break-all">{exportFile.name}</b> ({exportFile.count}{' '}
                                {exportFile.count === 1 ? 'tarefa' : 'tarefas'}).
                                Se o download não começar sozinho, toque no botão abaixo.
                            </p>
                            {/* Link-botão com cor própria (erro 75), alvo 48px */}
                            <a
                                href={exportFile.url}
                                download={exportFile.name}
                                className="w-full min-h-[48px] bg-emerald-700 hover:bg-emerald-600 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition active:scale-[0.98]"
                            >
                                <Download size={18} aria-hidden /> Baixar o arquivo
                            </a>
                            <button type="button" onClick={handleCopyExport} className={ghostBtn}>
                                <Copy size={18} aria-hidden /> Copiar o conteúdo
                            </button>
                            {exportMsg && <p role="status" className="text-sm text-zinc-200">{exportMsg}</p>}
                        </div>
                    )}
                </section>
            )}

            {/* App neste aparelho */}
            <section className={card} aria-labelledby="cfg-app">
                <h3 id="cfg-app" className="text-lg font-bold text-zinc-100 flex items-center gap-2 mb-1">
                    <RefreshCw size={20} className="text-sky-400" aria-hidden /> App neste aparelho
                </h3>
                <p className="text-sm text-zinc-300 mb-4">
                    Versão instalada: <span className="font-mono font-bold text-zinc-100">v{version}</span>.
                    A busca confere se há versão nova; se houver, o app atualiza.
                </p>
                <div className="space-y-3">
                    {deferredPrompt ? (
                        <button type="button" onClick={handleInstall} className={primaryBtn}>
                            <Download size={18} aria-hidden /> Instalar o app neste aparelho
                        </button>
                    ) : (
                        <p className="text-sm text-zinc-400">
                            Para instalar, use o menu do navegador: "Instalar app" ou "Adicionar à tela inicial".
                        </p>
                    )}
                    <button type="button" onClick={handleCheckUpdates} disabled={checkingUpdate} aria-busy={checkingUpdate} className={ghostBtn}>
                        <RefreshCw size={18} className={checkingUpdate ? 'animate-spin' : ''} aria-hidden />
                        {checkingUpdate ? 'Verificando…' : 'Buscar atualização'}
                    </button>
                    <div className="hidden md:block">
                        <button type="button" onClick={onOpenStartupGuide} className={ghostBtn}>
                            <Monitor size={18} className="text-purple-400" aria-hidden /> Iniciar junto com o Windows
                        </button>
                    </div>
                </div>
            </section>

            {/* Conta */}
            {onLogout && (
                <section className={card} aria-labelledby="cfg-conta">
                    <h3 id="cfg-conta" className="text-lg font-bold text-zinc-100 mb-4">Conta</h3>
                    <button
                        type="button"
                        onClick={onLogout}
                        className="w-full min-h-[48px] bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 transition active:scale-[0.98] border border-red-900"
                    >
                        <LogOut size={18} className="text-red-300" aria-hidden /> Sair da conta
                    </button>
                </section>
            )}

            <p className="text-center text-xs font-mono text-zinc-400 pt-2">Thug Tasks v{version}</p>
        </div>
    );
};

export default SettingsView;
