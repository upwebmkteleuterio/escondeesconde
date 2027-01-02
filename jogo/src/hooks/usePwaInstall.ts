import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let promptSalvo: BeforeInstallPromptEvent | null = null;
const ouvintes = new Set<() => void>();
let inicializado = false;

function estaEmModoApp(): boolean {
    if (typeof window === 'undefined') return false;
    return (
        window.matchMedia('(display-mode: fullscreen)').matches ||
        window.matchMedia('(display-mode: standalone)').matches ||
        Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
    );
}

/**
 * Registra o Service Worker e captura o evento nativo de instalação PWA no Android.
 */
export function inicializarPwa(): void {
    if (inicializado || typeof window === 'undefined') return;
    inicializado = true;

    window.addEventListener('beforeinstallprompt', event => {
        event.preventDefault();
        promptSalvo = event as BeforeInstallPromptEvent;
        ouvintes.forEach(fn => fn());
    });

    window.addEventListener('appinstalled', () => {
        promptSalvo = null;
        ouvintes.forEach(fn => fn());
    });

    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
                // Fallback caso esteja rodando em ambiente local sem /sw.js na raiz
                navigator.serviceWorker.register('/app/sw.js').catch(() => {});
            });
        });
    }
}

/**
 * Solicita tela cheia e trava na horizontal (Android Chrome / PWA).
 * Em navegadores sem suporte (ex.: iOS Safari), ignora silenciosamente.
 */
export async function travarHorizontalETelaCheia(): Promise<void> {
    try {
        const ehTouch = window.matchMedia('(pointer: coarse)').matches;
        if (!ehTouch) return;

        const docEl = document.documentElement;
        if (!document.fullscreenElement && docEl.requestFullscreen) {
            await docEl.requestFullscreen().catch(() => {});
        }
        const orient = screen.orientation as ScreenOrientation & {
            lock?: (orientation: 'landscape' | 'landscape-primary') => Promise<void>;
        };
        if (orient?.lock) {
            await orient.lock('landscape').catch(() => {});
        }
    } catch {
        // Alguns aparelhos exigem gesto direto ou não suportam orientation.lock
    }
}

export function usePwaInstall() {
    const [, setTick] = useState(0);
    const [jaInstalado, setJaInstalado] = useState(estaEmModoApp);

    useEffect(() => {
        inicializarPwa();
        const atualizar = () => {
            setJaInstalado(estaEmModoApp());
            setTick(t => t + 1);
        };
        ouvintes.add(atualizar);
        const mq = window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)');
        mq.addEventListener?.('change', atualizar);
        return () => {
            ouvintes.delete(atualizar);
            mq.removeEventListener?.('change', atualizar);
        };
    }, []);

    const ehIos =
        typeof navigator !== 'undefined' &&
        /iPad|iPhone|iPod/.test(navigator.userAgent);

    async function instalar(): Promise<'instalado' | 'cancelado' | 'manual'> {
        if (!promptSalvo) return 'manual';
        const ev = promptSalvo;
        promptSalvo = null;
        ouvintes.forEach(fn => fn());
        await ev.prompt();
        const escolha = await ev.userChoice;
        return escolha.outcome === 'accepted' ? 'instalado' : 'cancelado';
    }

    return {
        jaInstalado,
        temPromptNativo: Boolean(promptSalvo),
        ehIos,
        instalar,
    };
}

export async function atualizarJogo(): Promise<void> {
    try {
        if ('serviceWorker' in navigator) {
            const registro = await navigator.serviceWorker.getRegistration();
            await registro?.update();
        }
    } catch {
        // Recarrega também quando a atualização do service worker estiver indisponível.
    } finally {
        window.location.reload();
    }
}
