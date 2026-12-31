/**
 * Overlay completo do HUD, controles touch/PC e os 7 painéis de ajuste da Fase Cidade.
 * Extraído com 100% de fidelidade de `lia-preview/movimento/camera.html` (linhas 13–834),
 * preservando cada ID, slider, `data-*` e classe CSS necessária para `motorCidade.ts`,
 * `painelECache.ts`, `controlesEntrada.ts`, `npcEAudicao.ts`, `posProcesso.ts` e `poderes.js`.
 */

interface CidadeHudOverlayProps {
    emPartida: boolean;
    ocultarMenuDebug?: boolean;
    onAbrirPersonalizacao?: () => void;
}

const ESTILOS_CIDADE_HUD = `
.cidade-stage-root,
.cidade-stage-root * {
    box-sizing: border-box;
    user-select: none;
    -webkit-user-select: none;
}
.cidade-stage-root #renderCanvas,
.cidade-stage-root #leftTouchZone,
.cidade-stage-root #rightTouchZone {
    -webkit-touch-callout: none;
    touch-action: none;
}
.cidade-stage-root #renderCanvas {
    width: 100%;
    height: 100%;
    display: block;
    outline: none;
}
.cidade-stage-root #joystickBase.em-corrida {
    border-color: #f6cf7a;
    box-shadow: 0 0 14px #f6cf7a55;
}
.cidade-stage-root #joystickBase.em-corrida #joystickStick {
    background: linear-gradient(#ffe3a4, #d78e34);
}
.cidade-stage-root #sinalCorrida { visibility: hidden; }
.cidade-stage-root #joystickBase.em-corrida #sinalCorrida { visibility: visible; }
.cidade-stage-root #runSettingsPanel {
    position: absolute;
    top: 100%;
    right: 12px;
    max-width: calc(100vw - 24px);
}
@media (max-width: 620px) {
    .cidade-stage-root #topHudContainer { flex-direction: column; align-items: flex-end; }
    .cidade-stage-root #leftHudCard { align-self: flex-start; max-width: 100%; }
}
@media (hover: hover) and (pointer: fine) {
    .cidade-stage-root #leftTouchZone,
    .cidade-stage-root #rightTouchZone { display: none; }
}
@media (pointer: coarse) {
    .cidade-stage-root #fpsBadge { top: max(42px, calc(env(safe-area-inset-top) + 34px)); left: calc(50% + 112px); bottom: auto; }
    .cidade-stage-root #previewLinks { left: 50%; transform: translateX(-50%); white-space: nowrap; }
}
.cidade-stage-root #settingsJson,
.cidade-stage-root #copyModalTextarea {
    user-select: text;
    -webkit-user-select: text;
}
.cidade-stage-root #settingsJson[hidden] { display: none; }
.cidade-stage-root .glass-hud {
    background: rgba(12, 19, 36, 0.86);
    border: 1px solid rgba(148, 163, 184, 0.24);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
}
.cidade-stage-root .scrollable-menu {
    max-height: calc(100vh - 76px);
    max-height: calc(100dvh - 76px);
    overflow-y: auto;
    overscroll-behavior: contain;
    touch-action: pan-y;
    -webkit-overflow-scrolling: touch;
}
.cidade-stage-root .scrollable-menu * {
    touch-action: pan-y;
}
.cidade-stage-root .scrollable-menu input[type="range"] {
    touch-action: pan-x;
}
.cidade-stage-root .scrollable-menu::-webkit-scrollbar {
    width: 5px;
}
.cidade-stage-root .scrollable-menu::-webkit-scrollbar-track {
    background: rgba(15, 23, 42, 0.4);
    border-radius: 999px;
}
.cidade-stage-root .scrollable-menu::-webkit-scrollbar-thumb {
    background: rgba(56, 189, 248, 0.55);
    border-radius: 999px;
}
.cidade-stage-root input[type="range"] {
    -webkit-appearance: none;
    appearance: none;
    width: 100%;
    height: 6px;
    background: rgba(51, 65, 85, 0.9);
    border-radius: 999px;
    outline: none;
}
.cidade-stage-root input[type="range"]::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #38bdf8;
    border: 2px solid #ffffff;
    cursor: pointer;
}
.cidade-stage-root .game-btn-neutral {
    background: rgba(12, 19, 36, 0.64);
    border: 1.5px solid rgba(255, 255, 255, 0.34);
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.22);
}
.cidade-stage-root .game-btn-neutral:active {
    background: rgba(255, 255, 255, 0.20);
    border-color: rgba(255, 255, 255, 0.65);
    transform: scale(0.93);
}
@keyframes eventBannerIn {
    0% { opacity: 0; transform: translate(-50%, -14px) scale(0.92); filter: blur(4px); }
    100% { opacity: 1; transform: translate(-50%, 0) scale(1); filter: blur(0); }
}
@keyframes eventBannerOut {
    0% { opacity: 1; transform: translate(-50%, 0) scale(1); filter: blur(0); }
    100% { opacity: 0; transform: translate(-50%, -10px) scale(0.96); filter: blur(3px); }
}
.cidade-stage-root .event-banner-show {
    animation: eventBannerIn 0.34s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.cidade-stage-root .event-banner-hide {
    animation: eventBannerOut 0.42s ease-in forwards;
}
`;

export default function CidadeHudOverlay({
    emPartida,
    ocultarMenuDebug = false,
    onAbrirPersonalizacao,
}: CidadeHudOverlayProps) {
    return (
        <>
            <style>{ESTILOS_CIDADE_HUD}</style>

            <div id="previewLinks" className="fixed bottom-12 left-3 z-20 flex items-center gap-2 text-xs text-slate-100">
                {!emPartida && onAbrirPersonalizacao && (
                    <button type="button" onClick={onAbrirPersonalizacao} className="glass-hud px-3 py-2 rounded-xl">
                        Ver Lia e cores
                    </button>
                )}
                <span className="glass-hud px-3 py-2 rounded-xl hidden lg:inline">
                    Clique na praça · WASD · Shift · Espaço · Esc para soltar o mouse
                </span>
            </div>

            {/* Botão Flutuante Compacto (3 pauzinhos) — visível apenas em Playground e Asset Zoo */}
            <button
                id="restoreHudFloatingBtn"
                type="button"
                aria-label="Mostrar Menus"
                title="Mostrar Menus"
                className={`${ocultarMenuDebug ? 'hidden' : 'flex'} game-btn-neutral fixed top-3 right-3 z-30 w-[38px] h-[38px] rounded-[14px] text-white/90 hover:bg-white/15 active:scale-95 transition items-center justify-center shadow-lg`}
            >
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                    <path d="M4 7h16" />
                    <path d="M4 12h16" />
                    <path d="M4 17h16" />
                </svg>
            </button>

            {/* HUD OFICIAL DO JOGO (CANTO SUPERIOR ESQUERDO): VIDA (CORAÇÃO VERMELHO) + ESTAMINA */}
            <div id="gameStatusHud" className="fixed top-3 left-3 sm:top-4 sm:left-4 z-20 pointer-events-none flex flex-col gap-1.5 transition-all duration-200">
                <div className="flex items-center gap-2">
                    <svg viewBox="0 0 24 24" className="w-5 h-5 text-red-500 drop-shadow-[0_0_6px_rgba(239,68,68,0.65)] shrink-0" fill="currentColor" aria-hidden="true">
                        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                    </svg>
                    <div className="w-32 sm:w-40 h-2.5 rounded-full bg-slate-950/80 border border-white/20 overflow-hidden shadow">
                        <div id="lifeBarFill" className="h-full w-full rounded-full bg-gradient-to-r from-red-600 via-red-500 to-rose-400 transition-all duration-300" />
                    </div>
                </div>
                <div className="flex items-center gap-2 pl-0.5">
                    <svg viewBox="0 0 24 24" className="w-4 h-4 text-sky-400 drop-shadow-[0_0_5px_rgba(56,189,248,0.55)] shrink-0" fill="currentColor" aria-hidden="true">
                        <path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />
                    </svg>
                    <div className="w-28 sm:w-36 h-1.5 rounded-full bg-slate-950/80 border border-white/15 overflow-hidden">
                        <div id="staminaBarFill" className="h-full w-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-200" />
                    </div>
                </div>
            </div>

            {/* BANNER ANIMADO CENTRAL DE EVENTOS DO JOGO */}
            <div id="gameEventBanner" className="fixed top-[14%] left-1/2 -translate-x-1/2 z-30 pointer-events-none hidden" role="status" aria-live="polite">
                <div id="gameEventCard" className="relative px-7 py-2.5 rounded-2xl bg-slate-950/65 border border-white/20 backdrop-blur-md shadow-[0_10px_35px_rgba(0,0,0,0.55)] text-center overflow-hidden min-w-[220px] max-w-[84vw]">
                    <div id="gameEventLineTop" className="absolute top-0 left-4 right-4 h-[1.5px] bg-gradient-to-r from-transparent via-cyan-300/80 to-transparent" />
                    <div id="gameEventTitle" className="text-sm sm:text-base font-extrabold tracking-wider uppercase text-white drop-shadow">AVISO DO JOGO</div>
                    <div id="gameEventSub" className="text-[10px] sm:text-xs font-medium text-slate-200/85 mt-0.5">Mensagem de evento na tela</div>
                    <div id="gameEventLineBottom" className="absolute bottom-0 left-6 right-6 h-[1.5px] bg-gradient-to-r from-transparent via-cyan-300/60 to-transparent" />
                </div>
            </div>

            {/* MODAL RÁPIDO CASO O CELULAR BLOQUEIE CÓPIA AUTOMÁTICA */}
            <div
                id="copyModal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="copyModalTitle"
                className="fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-sm hidden items-center justify-center p-4"
            >
                <div className="glass-hud flex max-h-[calc(100dvh-2rem)] w-full max-w-md flex-col gap-2.5 rounded-2xl p-4">
                    <div className="flex shrink-0 items-center justify-between">
                        <span id="copyModalTitle" className="text-xs font-bold uppercase tracking-wider text-sky-300">📋 Todas as Configurações (JSON)</span>
                        <button id="closeCopyModalBtn" type="button" className="text-xs px-2.5 py-1 rounded-lg bg-white/10 text-slate-200">Fechar</button>
                    </div>
                    <textarea id="copyModalTextarea" readOnly rows={10} className="min-h-0 w-full resize-none touch-pan-y overscroll-contain rounded-xl bg-slate-950/90 border border-white/15 p-2.5 text-[11px] font-mono text-sky-100" />
                </div>
            </div>

            <span
                id="fpsBadge"
                className="fixed top-[42px] left-[calc(50%+112px)] z-30 pointer-events-none rounded-full border border-white/15 bg-[#0a0f1e]/75 px-2 py-0.5 text-[9px] font-extrabold tracking-wider text-sky-200 font-mono"
            >
                — FPS
            </span>

            {/* HUD Superior: Status da Câmera + Botões de Ajustes e Painéis Retráteis (inicia oculto!) */}
            <div id="topHudContainer" className="fixed top-0 left-0 right-0 z-20 p-3 sm:p-4 flex items-start justify-between gap-2 pointer-events-none transition-opacity duration-200 hidden text-slate-100">
                <div id="leftHudCard" className="glass-hud rounded-2xl px-3.5 py-2.5 pointer-events-auto max-w-[54%] sm:max-w-xs">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 truncate">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                            <span className="text-xs sm:text-sm font-bold text-white truncate">Câmera UE5 • Motion Blur</span>
                        </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span id="springRayBadge" className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300">
                            ✓ Câmera Livre (6.5m)
                        </span>
                        <span id="motionBlurBadge" className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300">
                            🎬 Foco Estável
                        </span>
                        <span id="npcStatusBadge" hidden className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300">
                            🕵️ NPC: Buscando...
                        </span>
                        <span id="hearingStatusBadge" hidden className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/25 border border-cyan-400/50 text-cyan-200">
                            👂 Audição: Silêncio
                        </span>
                    </div>
                </div>

                <div className="flex flex-col items-end gap-1.5 pointer-events-auto">
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button id="cleanScreenBtn" type="button" className="glass-hud px-2.5 py-2 rounded-2xl text-xs font-semibold text-slate-200 hover:bg-white/15 active:scale-95 transition flex items-center gap-1" title="Ocultar todos os menus superiores">
                            <span>🙈</span>
                            <span className="hidden sm:inline">Limpar Tela</span>
                        </button>
                        <button id="quickCopyAllBtn" type="button" className="glass-hud px-2.5 py-2 rounded-2xl text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20 active:scale-95 transition flex items-center gap-1" title="Copiar todas as configurações atuais para colar no chat">
                            <span>📋</span>
                            <span id="quickCopyAllLabel">Copiar Tudo</span>
                        </button>
                        <button id="restartGameBtn" type="button" className="glass-hud px-2.5 py-2 rounded-2xl text-xs font-semibold text-rose-300 hover:bg-rose-500/20 active:scale-95 transition flex items-center gap-1" title="Reiniciar partida com NPC longe">
                            <span>🔄</span>
                            <span>Reiniciar</span>
                        </button>
                        <button id="fullscreenBtn" type="button" className="glass-hud px-2.5 py-2 rounded-2xl text-xs font-semibold text-slate-200 hover:bg-white/15 active:scale-95 transition flex items-center gap-1" title="Alternar Tela Cheia">
                            <span id="fullscreenIcon">⛶</span>
                            <span id="fullscreenLabel" className="hidden sm:inline">Tela Cheia</span>
                        </button>
                        <button id="toggleQualityBtn" type="button" className="glass-hud px-2.5 py-2 rounded-2xl text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 active:scale-95 transition flex items-center gap-1">
                            <span>💎</span>
                            <span id="qualityBtnLabel">HD Nativo</span>
                        </button>
                        <button id="toggleHearingPanelBtn" type="button" className="glass-hud px-2.5 py-2 rounded-2xl text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 active:scale-95 transition flex items-center gap-1 border border-cyan-400/40">
                            <span>👂</span>
                            <span>Ver o Som</span>
                        </button>
                        <button id="toggleNpcEnabledBtn" type="button" aria-pressed="false" className="glass-hud px-2.5 py-2 rounded-2xl text-xs font-semibold text-slate-200 aria-pressed:text-amber-300 hover:bg-amber-500/20">
                            Buscador <span id="npcEnabledLabel">desligado</span>
                        </button>
                        <button id="toggleNpcPanelBtn" type="button" className="glass-hud px-2.5 py-2 rounded-2xl text-xs font-semibold text-amber-300 hover:bg-amber-500/20 active:scale-95 transition flex items-center gap-1">
                            <span>👁️</span>
                            <span>Visão NPC</span>
                        </button>
                        <button id="toggleFilterPanelBtn" type="button" className="glass-hud px-2.5 py-2 rounded-2xl text-xs font-semibold text-fuchsia-300 hover:bg-fuchsia-500/20 active:scale-95 transition flex items-center gap-1">
                            <span>🎨</span>
                            <span>Filtros</span>
                        </button>
                        <button id="toggleBotsBtn" type="button" aria-pressed="false" className="glass-hud px-2.5 py-2 rounded-2xl text-xs font-semibold text-sky-200 aria-pressed:text-emerald-300">Bots: 0</button>
                        <button id="endMatchBtn" type="button" className="glass-hud px-2.5 py-2 rounded-2xl text-xs font-semibold text-amber-200 hover:bg-amber-500/20 active:scale-95 transition" title="Encerrar partida e abrir os 2 modais de Ranking">🏁 Encerrar</button>
                        <button id="toggleSkyPanelBtn" type="button" className="glass-hud px-2.5 py-2 rounded-2xl text-xs font-semibold text-amber-200 hover:bg-amber-500/20 active:scale-95 transition flex items-center gap-1">
                            <span id="skyBtnIcon">☀️</span>
                            <span id="skyBtnLabel">Céu</span>
                        </button>
                        <button id="toggleAtmoPanelBtn" type="button" className="glass-hud px-2.5 py-2 rounded-2xl text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 active:scale-95 transition flex items-center gap-1">
                            <span>✨</span>
                            <span id="atmoBtnLabel">Atmosfera</span>
                        </button>
                        <button id="testEventBannerBtn" type="button" className="glass-hud px-2.5 py-2 rounded-2xl text-xs font-semibold text-slate-200 hover:bg-white/15 active:scale-95 transition flex items-center gap-1" title="Testar animação de aviso no centro da tela">
                            <span>📢</span>
                            <span>Aviso</span>
                        </button>
                        <button id="toggleDayShadowsBtn" type="button" aria-pressed="true" className="glass-hud px-2.5 py-2 rounded-2xl text-xs font-semibold text-sky-200">Sombras: ligadas</button>
                        <button id="toggleMotionBlurBtn" type="button" aria-pressed="true" className="glass-hud px-2.5 py-2 rounded-2xl text-xs font-semibold text-sky-200">Blur: ligado</button>
                        <button id="toggleRunPanelBtn" type="button" className="glass-hud px-3 py-2 rounded-2xl text-xs font-semibold text-sky-200">Corrida</button>
                        <button id="toggleCamPanelBtn" type="button" className="glass-hud px-3 py-2 rounded-2xl text-xs font-semibold text-sky-200 hover:bg-sky-500/20 active:scale-95 transition flex items-center gap-1.5">
                            <span>🎥</span>
                            <span>Lente UE5</span>
                        </button>
                    </div>

                    {/* 1. PAINEL DE CÉU */}
                    <div id="skySettingsPanel" className="glass-hud scrollable-menu rounded-2xl p-3 w-64 sm:w-72 space-y-2.5 hidden">
                        <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">☀️ Céu, Noite &amp; Becos</span>
                            <span id="skyModeTag" className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200">Dia</span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                            <button id="skyModeDayBtn" type="button" className="py-1.5 rounded-xl bg-amber-500/30 border border-amber-400/60 text-white font-semibold">☀️ Dia</button>
                            <button id="skyModeNightBtn" type="button" className="py-1.5 rounded-xl bg-slate-800/70 border border-white/10 text-slate-300 font-medium">🌙 Noite</button>
                        </div>
                        <div className="flex items-center justify-between pt-0.5">
                            <span className="text-[11px] text-slate-200">✨ Lens Flare do Sol</span>
                            <button id="toggleLensFlareBtn" type="button" aria-pressed="true" className="px-2.5 py-1 rounded-lg bg-amber-500/25 border border-amber-400/40 text-amber-200 text-[11px] font-semibold">ATIVO</button>
                        </div>
                        <div>
                            <div className="flex justify-between text-[11px] mb-1">
                                <span className="text-slate-200">Escuridão da Noite</span>
                                <span id="nightIntensityLabel" className="font-mono text-indigo-300">75%</span>
                            </div>
                            <input id="nightIntensitySlider" type="range" min="10" max="100" step="5" defaultValue="75" />
                        </div>
                        <div>
                            <div className="flex justify-between text-[11px] mb-1">
                                <span className="text-slate-200">Dessaturação Noturna</span>
                                <span id="nightDesatLabel" className="font-mono text-indigo-300">48%</span>
                            </div>
                            <input id="nightDesatSlider" type="range" min="0" max="85" step="5" defaultValue="48" />
                        </div>
                        <div className="border-t border-white/10 pt-2 space-y-2">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300">🕶️ Escurecimento em Becos</span>
                                <span id="alleyDarknessBadge" className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-sky-200">0%</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] text-slate-200">Sombra real no personagem</span>
                                <button id="toggleAlleyDarkBtn" type="button" aria-pressed="true" className="px-2.5 py-1 rounded-lg bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[11px] font-semibold">ATIVO</button>
                            </div>
                            <div>
                                <div className="flex justify-between text-[11px] mb-1">
                                    <span className="text-slate-200">Força do Escurecimento</span>
                                    <span id="alleyStrengthLabel" className="font-mono text-sky-300">75%</span>
                                </div>
                                <input id="alleyStrengthSlider" type="range" min="0" max="100" step="5" defaultValue="75" />
                            </div>
                            <div>
                                <div className="flex justify-between text-[11px] mb-1">
                                    <span className="text-slate-200">Alcance do Beco (Raio)</span>
                                    <span id="alleyRangeLabel" className="font-mono text-sky-300">3.6m</span>
                                </div>
                                <input id="alleyRangeSlider" type="range" min="1.2" max="7.0" step="0.2" defaultValue="3.6" />
                            </div>
                        </div>
                    </div>

                    {/* 2. PAINEL DE ATMOSFERA */}
                    <div id="atmoSettingsPanel" className="glass-hud scrollable-menu rounded-2xl p-3 w-64 sm:w-72 space-y-2.5 hidden">
                        <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">✨ Atmosfera &amp; Ar</span>
                            <button id="toggleAtmoMasterBtn" type="button" aria-pressed="true" className="px-2.5 py-0.5 rounded-lg bg-cyan-500/25 border border-cyan-400/50 text-cyan-200 text-[10px] font-bold">ATIVO</button>
                        </div>
                        <div className="grid grid-cols-3 gap-1 text-[10px]">
                            <button type="button" data-atmo-preset="diaSuave" className="atmo-preset-btn py-1.5 rounded-xl bg-cyan-500/30 border border-cyan-400/60 text-white font-semibold">☀️ Dia Suave</button>
                            <button type="button" data-atmo-preset="porDoSol" className="atmo-preset-btn py-1.5 rounded-xl bg-slate-800/70 border border-white/10 text-slate-300 font-medium">🌅 Dourado</button>
                            <button type="button" data-atmo-preset="floresta" className="atmo-preset-btn py-1.5 rounded-xl bg-slate-800/70 border border-white/10 text-slate-300 font-medium">🌲 Azul/Lar.</button>
                        </div>
                        <div className="border-t border-white/10 pt-2 space-y-1.5">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] text-slate-200">🌫️ Céu + Névoa Direcional</span>
                                <button id="toggleAtmoFogBtn" type="button" aria-pressed="true" className="px-2 py-0.5 rounded-lg bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[10px] font-semibold">ATIVO</button>
                            </div>
                            <div>
                                <div className="flex justify-between text-[11px] mb-1">
                                    <span className="text-slate-300">Intensidade da Névoa</span>
                                    <span id="atmoFogLabel" className="font-mono text-cyan-300">45%</span>
                                </div>
                                <input id="atmoFogSlider" type="range" min="0" max="100" step="5" defaultValue="45" />
                            </div>
                        </div>
                        <div className="border-t border-white/10 pt-2 space-y-1.5">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] text-slate-200">🎨 Color Grading (Filtro)</span>
                                <button id="toggleAtmoGradeBtn" type="button" aria-pressed="true" className="px-2 py-0.5 rounded-lg bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[10px] font-semibold">ATIVO</button>
                            </div>
                            <div>
                                <div className="flex justify-between text-[11px] mb-1">
                                    <span className="text-slate-300">Força do Filtro</span>
                                    <span id="atmoGradeLabel" className="font-mono text-amber-300">35%</span>
                                </div>
                                <input id="atmoGradeSlider" type="range" min="0" max="100" step="5" defaultValue="35" />
                            </div>
                        </div>
                        <div className="border-t border-white/10 pt-2 space-y-1.5">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] text-slate-200">✨ Poeira / Pólen no Ar</span>
                                <button id="toggleAtmoDustBtn" type="button" aria-pressed="true" className="px-2 py-0.5 rounded-lg bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[10px] font-semibold">ATIVO</button>
                            </div>
                            <div>
                                <div className="flex justify-between text-[11px] mb-1">
                                    <span className="text-slate-300">Brilho das Partículas</span>
                                    <span id="atmoDustLabel" className="font-mono text-amber-200">55%</span>
                                </div>
                                <input id="atmoDustSlider" type="range" min="0" max="100" step="5" defaultValue="55" />
                            </div>
                        </div>
                        <div className="border-t border-white/10 pt-2 space-y-1.5">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] text-slate-200">🌅 Luz Dourada (Cidade 3D)</span>
                                <button id="toggleAtmoSunBtn" type="button" aria-pressed="true" className="px-2 py-0.5 rounded-lg bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[10px] font-semibold">ATIVO</button>
                            </div>
                            <div>
                                <div className="flex justify-between text-[11px] mb-1">
                                    <span className="text-slate-300">Sol nos Prédios / Sombras</span>
                                    <span id="atmoSunLabel" className="font-mono text-amber-300">25%</span>
                                </div>
                                <input id="atmoSunSlider" type="range" min="0" max="100" step="5" defaultValue="25" />
                            </div>
                            <div>
                                <div className="flex justify-between text-[11px] mb-1">
                                    <span className="text-slate-300">Reflexo nos Vidros</span>
                                    <div className="flex items-center gap-1.5">
                                        <input id="atmoGlassColorInput" type="color" defaultValue="#ff8a2b" title="Cor do reflexo nos vidros" className="w-5 h-4 rounded border border-white/25 bg-transparent cursor-pointer p-0" />
                                        <span id="atmoGlassLabel" className="font-mono text-orange-300">35%</span>
                                    </div>
                                </div>
                                <input id="atmoGlassSlider" type="range" min="0" max="100" step="5" defaultValue="35" />
                            </div>
                            <div>
                                <div className="flex justify-between text-[11px] mb-1">
                                    <span className="text-slate-300">Brilho Quente na Rua</span>
                                    <span id="atmoRoadLabel" className="font-mono text-amber-200">20%</span>
                                </div>
                                <input id="atmoRoadSlider" type="range" min="0" max="100" step="5" defaultValue="20" />
                            </div>
                        </div>
                        <div className="border-t border-white/10 pt-2 space-y-1.5">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] text-slate-200">☀️ Raios de Sol (God Rays)</span>
                                <button id="toggleGodRaysBtn" type="button" aria-pressed="true" className="px-2 py-0.5 rounded-lg bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[10px] font-semibold">ATIVO</button>
                            </div>
                            <div className="grid grid-cols-3 gap-1 text-[10px]">
                                <button type="button" data-godrays-qual="leve" className="godrays-qual-btn py-1 rounded-lg bg-slate-800/70 border border-white/10 text-slate-300 font-medium">Leve</button>
                                <button type="button" data-godrays-qual="medio" className="godrays-qual-btn py-1 rounded-lg bg-amber-500/30 border border-amber-400/60 text-white font-semibold">Médio</button>
                                <button type="button" data-godrays-qual="alto" className="godrays-qual-btn py-1 rounded-lg bg-slate-800/70 border border-white/10 text-slate-300 font-medium">Alto</button>
                            </div>
                            <div>
                                <div className="flex justify-between text-[11px] mb-1">
                                    <span className="text-slate-300">Força / Brilho</span>
                                    <span id="atmoGodRaysPowerLabel" className="font-mono text-amber-300">35%</span>
                                </div>
                                <input id="atmoGodRaysPowerSlider" type="range" min="0" max="100" step="5" defaultValue="35" />
                            </div>
                            <div>
                                <div className="flex justify-between text-[11px] mb-1">
                                    <span className="text-slate-300">Alcance dos Feixes</span>
                                    <span id="atmoGodRaysDecayLabel" className="font-mono text-orange-300">62%</span>
                                </div>
                                <input id="atmoGodRaysDecaySlider" type="range" min="0" max="100" step="5" defaultValue="62" />
                            </div>
                            <div>
                                <div className="flex justify-between text-[11px] mb-1">
                                    <span className="text-slate-300">Densidade dos Raios</span>
                                    <span id="atmoGodRaysDensityLabel" className="font-mono text-amber-200">68%</span>
                                </div>
                                <input id="atmoGodRaysDensitySlider" type="range" min="0" max="100" step="5" defaultValue="68" />
                            </div>
                        </div>
                        <div className="border-t border-white/10 pt-2 space-y-1.5">
                            <div className="flex items-center justify-between">
                                <span className="text-[11px] text-slate-200">🌬️ Vento (Árvores &amp; Folhas)</span>
                                <button id="toggleWindBtn" type="button" aria-pressed="true" className="px-2 py-0.5 rounded-lg bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[10px] font-semibold">ATIVO</button>
                            </div>
                            <div>
                                <div className="flex justify-between text-[11px] mb-1">
                                    <span className="text-slate-300">Força do Vento</span>
                                    <span id="windStrengthLabel" className="font-mono text-sky-300">55%</span>
                                </div>
                                <input id="windStrengthSlider" type="range" min="0" max="100" step="5" defaultValue="55" />
                            </div>
                            <button id="triggerGustBtn" type="button" className="w-full py-1.5 rounded-xl bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/40 text-sky-100 text-[11px] font-semibold active:scale-95 transition">
                                💨 Testar Rajada Forte Agora
                            </button>
                        </div>
                        <div className="border-t border-white/10 pt-2 space-y-1.5">
                            <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-200">🫧 Bolha Secundária (LOD)</span>
                                <span id="detailBubbleLabel" className="font-mono text-amber-300">18m (+7m fade)</span>
                            </div>
                            <input id="detailBubbleSlider" type="range" min="8" max="36" step="1" defaultValue="18" />
                            <p className="text-[10px] leading-snug text-slate-400">
                                Além desta distância: esmaece e desliga sombra dos jogadores, cabelo, árvores/folhas e reduz animação para 15 FPS.
                            </p>
                        </div>
                    </div>

                    {/* 3. PAINEL DE CORRIDA E PULO */}
                    <div id="runSettingsPanel" className="glass-hud scrollable-menu rounded-2xl p-3 w-64 sm:w-72 space-y-2.5 hidden">
                        <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                            <strong className="text-xs text-sky-200">Corrida e pulo</strong>
                            <button type="button" className="text-xs underline">Restaurar padrão</button>
                        </div>
                        <label className="block text-xs">
                            <span className="flex justify-between">
                                Altura do segundo pulo <output id="alturaPuloValue" className="text-sky-200">60%</output>
                            </span>
                            <input id="alturaPuloSlider" type="range" min="20" max="100" step="5" defaultValue="60" />
                        </label>
                        <p className="text-[11px] text-slate-300">
                            Reduza o ritmo para alongar as passadas na mesma velocidade. Valores extremos podem fazer os pés deslizar.
                        </p>
                    </div>

                    {/* 4. PAINEL DE AUDIÇÃO ("VER O SOM") */}
                    <div id="hearingSettingsPanel" className="glass-hud scrollable-menu rounded-2xl p-3 w-64 sm:w-72 space-y-2.5 hidden">
                        <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">👂 Capacidade de Ouvir (3D)</span>
                            <span id="npcGaitTag" className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyan-500/25 text-cyan-200">Correndo</span>
                        </div>
                        <p className="text-[10px] text-slate-300 leading-tight">
                            Esconda-se atrás de um prédio! Quando o NPC <b>anda</b>, o chão distorce ondas de som. Quando ele <b>corre</b>, você vê a <b>sombra 3D + malha de grade vibrando no chão</b> através da parede!
                        </p>
                        <div>
                            <span className="block text-[10px] uppercase tracking-wider text-slate-400 mb-1">Passo do NPC (Teste de Ruído):</span>
                            <div className="grid grid-cols-3 gap-1 text-[10px]">
                                <button type="button" data-gait="RUN" className="npc-gait-btn py-1.5 rounded-xl bg-cyan-500/30 border border-cyan-400/60 text-white font-bold">🏃 Correr</button>
                                <button type="button" data-gait="WALK" className="npc-gait-btn py-1.5 rounded-xl bg-slate-800/70 border border-white/10 text-slate-300 font-medium">🚶 Andar</button>
                                <button type="button" data-gait="AUTO" className="npc-gait-btn py-1.5 rounded-xl bg-slate-800/70 border border-white/10 text-slate-300 font-medium">🤖 Auto</button>
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between text-[11px] mb-1">
                                <span className="text-slate-200">Raio de Audição (Alcance)</span>
                                <span id="hearingRangeLabel" className="font-mono text-cyan-300">28.0m</span>
                            </div>
                            <input id="hearingRangeSlider" type="range" min="10.0" max="48.0" step="1.0" defaultValue="28.0" />
                        </div>
                        <div>
                            <div className="flex justify-between text-[11px] mb-1">
                                <span className="text-slate-200">Distorção Sonora no Chão/Ar</span>
                                <span id="soundWaveStrengthLabel" className="font-mono text-cyan-300">1.4x</span>
                            </div>
                            <input id="soundWaveStrengthSlider" type="range" min="0.0" max="2.5" step="0.1" defaultValue="1.4" />
                        </div>
                        <div className="pt-1 flex items-center justify-between gap-1.5 border-t border-white/10">
                            <button id="toggleWallShadowBtn" type="button" className="flex-1 py-1.5 rounded-xl bg-cyan-500/25 border border-cyan-400/50 text-cyan-200 text-[10px] font-semibold">
                                👻 Sombra + Grade: ON
                            </button>
                            <button id="BringNpcNearWallBtn" type="button" className="px-2 py-1.5 rounded-xl bg-amber-500/25 border border-amber-400/50 text-amber-200 text-[10px] font-semibold" title="Coloca você atrás de um prédio e o NPC correndo do outro lado da parede para testar na hora!">
                                🧱 Testar Parede
                            </button>
                        </div>
                    </div>

                    {/* 5. PAINEL DO NPC */}
                    <div id="npcSettingsPanel" className="glass-hud scrollable-menu rounded-2xl p-3 w-64 sm:w-72 space-y-2.5 hidden">
                        <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">👁️ IA &amp; Cone de Visão (NPC)</span>
                            <span id="npcStateMiniTag" className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">Patrulha</span>
                        </div>
                        <p className="text-[10px] text-slate-300 leading-tight">
                            O cone no chão é cortado em tempo real pelas paredes dos prédios (Raycast). Esconda-se atrás das quinas!
                        </p>
                        <div>
                            <div className="flex justify-between text-[11px] mb-1">
                                <span className="text-slate-200">Raio / Distância da Visão</span>
                                <span id="npcRangeLabel" className="font-mono text-amber-300">18.0m</span>
                            </div>
                            <input id="npcRangeSlider" type="range" min="6.0" max="36.0" step="1.0" defaultValue="18.0" />
                        </div>
                        <div>
                            <div className="flex justify-between text-[11px] mb-1">
                                <span className="text-slate-200">Ângulo de Visão Frontal</span>
                                <span id="npcFovLabel" className="font-mono text-amber-300">75°</span>
                            </div>
                            <input id="npcFovSlider" type="range" min="30" max="150" step="5" defaultValue="75" />
                        </div>
                        <div>
                            <div className="flex justify-between text-[11px] mb-1">
                                <span className="text-slate-200">Velocidade do NPC</span>
                                <span id="npcSpeedLabel" className="font-mono text-amber-300">4.2 m/s</span>
                            </div>
                            <input id="npcSpeedSlider" type="range" min="0.0" max="7.5" step="0.3" defaultValue="4.2" />
                        </div>
                        <div className="pt-1 flex items-center justify-between gap-2 border-t border-white/10">
                            <button id="toggleConeVisBtn" type="button" className="flex-1 py-1.5 rounded-xl bg-amber-500/25 border border-amber-400/40 text-amber-200 text-[11px] font-semibold">
                                Cone no Chão: ON
                            </button>
                            <button id="respawnNpcBtn" type="button" className="px-2.5 py-1.5 rounded-xl bg-slate-800/80 border border-white/15 text-slate-200 text-[11px] hover:bg-white/10">
                                Reposicionar
                            </button>
                        </div>
                    </div>

                    {/* 6. PAINEL DE FILTROS DA LENTE */}
                    <div id="filterSettingsPanel" className="glass-hud scrollable-menu rounded-2xl p-3 w-64 sm:w-72 space-y-2.5 hidden">
                        <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-fuchsia-400">🎨 Painel de Filtros da Lente</span>
                            <span id="activeFilterTag" className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-200">Cromático</span>
                        </div>
                        <p className="text-[10px] text-slate-300 leading-tight">
                            Escolha qual efeito óptico acompanha o rastro de giro (Motion Blur) ou atua sobre a imagem:
                        </p>
                        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                            <button type="button" data-filter="1" className="filter-mode-btn px-2.5 py-2 rounded-xl bg-fuchsia-500/30 border border-fuchsia-400/60 text-white font-semibold text-left flex items-center gap-1.5 transition">
                                <span>🌈</span>
                                <span className="truncate">Aberração Crom.</span>
                            </button>
                            <button type="button" data-filter="2" className="filter-mode-btn px-2.5 py-2 rounded-xl bg-slate-800/60 border border-white/10 text-slate-300 font-medium text-left flex items-center gap-1.5 transition">
                                <span>🔍</span>
                                <span className="truncate">Zoom Radial</span>
                            </button>
                            <button type="button" data-filter="3" className="filter-mode-btn px-2.5 py-2 rounded-xl bg-slate-800/60 border border-white/10 text-slate-300 font-medium text-left flex items-center gap-1.5 transition">
                                <span>💠</span>
                                <span className="truncate">Anamórfico Cine</span>
                            </button>
                            <button type="button" data-filter="4" className="filter-mode-btn px-2.5 py-2 rounded-xl bg-slate-800/60 border border-white/10 text-slate-300 font-medium text-left flex items-center gap-1.5 transition">
                                <span>🎞️</span>
                                <span className="truncate">Filme 35mm</span>
                            </button>
                            <button type="button" data-filter="0" className="filter-mode-btn col-span-2 px-2.5 py-1.5 rounded-xl bg-slate-800/60 border border-white/10 text-slate-300 font-medium text-center flex items-center justify-center gap-1.5 transition">
                                <span>✨</span>
                                <span>Apenas Motion Blur Puro (Sem Filtro Extra)</span>
                            </button>
                        </div>
                        <div className="pt-1 border-t border-white/10">
                            <div className="flex justify-between text-[11px] mb-1">
                                <span className="text-slate-200">Intensidade do Filtro</span>
                                <span id="chromaValLabel" className="font-mono text-fuchsia-300">Sutil (0.6x)</span>
                            </div>
                            <input id="camChromaSlider" type="range" min="0.0" max="2.0" step="0.1" defaultValue="0.6" />
                        </div>
                    </div>

                    {/* 7. PAINEL PRINCIPAL DE CÂMERA UE5 E ILUMINAÇÃO */}
                    <div id="camSettingsPanel" className="glass-hud scrollable-menu rounded-2xl p-3 w-64 sm:w-72 space-y-2.5 hidden">
                        <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-sky-400">CineCamera UE5 &amp; Ajustes</span>
                            <button id="resetCamDefaultsBtn" type="button" className="text-[10px] text-slate-300 hover:text-white underline">Padrão</button>
                        </div>
                        <div>
                            <div className="flex justify-between text-[11px] mb-1">
                                <span className="text-slate-200">Rastro de Giro (Motion Blur)</span>
                                <span id="blurValLabel" className="font-mono text-indigo-300">Forte (1.3x)</span>
                            </div>
                            <input id="camBlurSlider" type="range" min="0.0" max="2.5" step="0.1" defaultValue="1.3" />
                        </div>
                        <div>
                            <div className="flex justify-between text-[11px] mb-1">
                                <span className="text-slate-200">Suavidade do Giro (Lente)</span>
                                <span id="rotSmoothLabel" className="font-mono text-sky-300">Cinema (8)</span>
                            </div>
                            <input id="camRotSmoothSlider" type="range" min="2.0" max="25.0" step="1.0" defaultValue="8.0" />
                        </div>
                        <div>
                            <div className="flex justify-between text-[11px] mb-1">
                                <span className="text-slate-200">Inércia / Ease-Out ao Andar</span>
                                <span id="lagValLabel" className="font-mono text-sky-300">Suave (6.5)</span>
                            </div>
                            <input id="camLagSlider" type="range" min="2.0" max="16.0" step="0.5" defaultValue="6.5" />
                        </div>
                        <div>
                            <div className="flex justify-between text-[11px] mb-1">
                                <span className="text-slate-200">Seguir nas Curvas (Auto-Giro)</span>
                                <span id="curveValLabel" className="font-mono text-sky-300">Médio (2.2)</span>
                            </div>
                            <input id="camCurveSlider" type="range" min="0.0" max="6.0" step="0.2" defaultValue="2.2" />
                        </div>
                        <div>
                            <div className="flex justify-between text-[11px] mb-1">
                                <span className="text-slate-200">Distância do Personagem</span>
                                <span id="distValLabel" className="font-mono text-sky-300">6.5m</span>
                            </div>
                            <input id="camDistSlider" type="range" min="3.5" max="11.0" step="0.1" aria-label="Distância do personagem" defaultValue="6.5" />
                        </div>
                        <label className="block text-[11px] text-slate-200">
                            <span className="flex justify-between gap-2">
                                Lente · Campo de visão <output id="camLensValue" className="font-mono text-sky-300" />
                            </span>
                            <input id="camLensSlider" type="range" min="20" max="45" step="1" defaultValue="25" />
                        </label>
                        <label className="block text-[11px] text-slate-200">
                            <span className="flex justify-between gap-2">
                                Inclinação da câmera <output id="camTiltValue" className="font-mono text-sky-300" />
                            </span>
                            <input id="camTiltSlider" type="range" min="8" max="28" step="1" defaultValue="17" />
                        </label>
                        <div className="pt-1 flex items-center justify-between border-t border-white/10">
                            <span className="text-[11px] text-slate-200">Anticolisão</span>
                            <button id="toggleSpringRayBtn" type="button" className="px-2.5 py-1 rounded-lg bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[11px] font-semibold">
                                ATIVO
                            </button>
                        </div>
                        <fieldset className="border-t border-white/10 pt-2 space-y-2 text-xs">
                            <legend className="text-sky-300">Iluminação</legend>
                            <label className="block">
                                Luz ambiente <output id="hemiLevel" />
                                <input id="hemiIntensity" type="range" min="0" max="2" step=".01" defaultValue=".54" />
                            </label>
                            <label className="block">
                                Sol <output id="sunLevel" />
                                <input id="sunIntensity" type="range" min="0" max="3" step=".01" defaultValue="1.36" />
                            </label>
                            <label className="block">
                                Névoa <output id="fogLevel" />
                                <input id="fogDensity" type="range" min="0" max=".05" step=".0005" defaultValue=".0065" />
                            </label>
                        </fieldset>
                        <div className="border-t border-white/10 pt-2 space-y-2">
                            <button id="copySettings" type="button" className="rounded-lg bg-sky-600 px-3 py-2 text-xs">Copiar JSON</button>
                            <span id="copyStatus" role="status" className="text-xs text-sky-200" />
                            <textarea id="settingsJson" hidden readOnly rows={7} aria-label="JSON de câmera, iluminação e corrida" className="w-full rounded-lg bg-slate-900 p-2 text-xs" />
                        </div>
                    </div>
                </div>
            </div>

            {/* CONTROLES TOUCH DE CELULAR (ESQUERDA: ANALÓGICO | DIREITA: OLHAR + PULO + 3 SLOTS) */}
            <div id="leftTouchZone" className="fixed bottom-0 left-0 w-1/2 h-[72%] z-10 flex items-end justify-start p-6 sm:p-8">
                <div id="joystickBase" className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-slate-900/60 border-[1.5px] border-white/28 flex items-center justify-center shadow-[0_8px_22px_rgba(0,0,0,0.45)]">
                    <span id="sinalCorrida" aria-hidden="true" className="pointer-events-none absolute -top-5 text-white/80 text-xs">▲▲▲</span>
                    <span className="absolute top-1.5 text-[8px] font-bold text-white/35">▲</span>
                    <span className="absolute bottom-1.5 text-[8px] font-bold text-white/35">▼</span>
                    <span className="absolute left-2 text-[8px] font-bold text-white/35">◀</span>
                    <span className="absolute right-2 text-[8px] font-bold text-white/35">▶</span>
                    <div id="joystickStick" className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br from-white/85 to-slate-300/70 border-2 border-white/90 shadow-lg flex items-center justify-center transition-transform duration-75">
                        <div className="w-4 h-4 rounded-full bg-white/50" />
                    </div>
                </div>
            </div>

            <div id="rightTouchZone" className="fixed bottom-0 right-0 w-1/2 h-[82%] z-10">
                <button
                    id="powerSlot1"
                    data-power-slot="1"
                    type="button"
                    aria-label="Espaço de poder 1"
                    className="game-btn-neutral pointer-events-auto absolute bottom-[36px] right-[117px] sm:bottom-[48px] sm:right-[131px] w-[49px] h-[49px] sm:w-[53px] sm:h-[53px] rounded-full flex items-center justify-center transition"
                >
                    <span className="w-8 h-8 rounded-full border border-white/15 pointer-events-none" />
                </button>
                <button
                    id="powerSlot2"
                    data-power-slot="2"
                    type="button"
                    aria-label="Espaço de poder 2"
                    className="game-btn-neutral pointer-events-auto absolute bottom-[100px] right-[100px] sm:bottom-[114px] sm:right-[112px] w-[49px] h-[49px] sm:w-[53px] sm:h-[53px] rounded-full flex items-center justify-center transition"
                >
                    <span className="w-8 h-8 rounded-full border border-white/15 pointer-events-none" />
                </button>
                <button
                    id="powerSlot3"
                    data-power-slot="3"
                    type="button"
                    aria-label="Espaço de poder 3"
                    className="game-btn-neutral pointer-events-auto absolute bottom-[121px] right-[38px] sm:bottom-[135px] sm:right-[50px] w-[49px] h-[49px] sm:w-[53px] sm:h-[53px] rounded-full flex items-center justify-center transition"
                >
                    <span className="w-8 h-8 rounded-full border border-white/15 pointer-events-none" />
                </button>

                <button
                    id="jumpBtn"
                    type="button"
                    aria-label="Pular"
                    className="game-btn-neutral pointer-events-auto absolute bottom-[38px] right-[34px] sm:bottom-[50px] sm:right-[46px] w-[72px] h-[72px] rounded-full text-white flex items-center justify-center transition"
                >
                    <svg viewBox="0 0 24 24" className="w-8 h-8 text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 18V6" />
                        <path d="M6.5 11.5L12 6l5.5 5.5" />
                        <path d="M7 20.5h10" strokeOpacity="0.65" />
                    </svg>
                </button>
            </div>
        </>
    );
}
