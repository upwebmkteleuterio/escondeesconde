/**
 * Módulo de Painéis Interativos de Configuração + Persistência Automática em Cache (`localStorage`).
 * Extraído 100% fielmente das Seções 7 e 8 de camera.html — preserva todas as chaves
 * (`lia_camera_settings_v1`), todos os sliders/toggles/presets e limpa todos os listeners em `dispose()`.
 */

export interface ContextoPainelECache {
    scene: any;
    camera: any;
    hemiLight: any;
    dirLight: any;
    playerRoot: any;
    playerState: any;
    camConfig: any;
    enquadramentoPadrao: { lenteMm: number; inclinacaoGraus: number; distancia: number };
    radianos: (graus: number) => number;
    calcularFov: (lenteMm: number) => number;
    salto: any;
    seguimento: any;
    corrida: any;
    configurarCorrida: (playerState: any, onSave: () => void) => (dados: any) => void;
    clima: any;
    escuridao: any;
    atmosfera: any;
    vento: any;
    sombras: any;
    definirSombras: (ativo: boolean) => void;
    renovarNuvens: () => void;
    npcCtrl: any;
    posProcesso: any;
    controles: any;
    QUALITY_MODES: Array<{ id: string; label: string; dpr: number }>;
    getQualityModeIdx: () => number;
    getIsHighQuality: () => boolean;
    applyGraphicsQuality: (modeOrBool: any) => { id: string; label: string };
}

export interface ControladorPainelECache {
    bolhaSecundaria: { raio: number; fade: number; raioXAtivo?: boolean };
    atualizarUIAtmosfera: () => void;
    atualizarUIClima: () => void;
    saveSettingsToCache: () => void;
    loadSettingsFromCache: () => void;
    resetGameMatch: () => void;
    mostrarEventoTela: (titulo: string, subtitulo?: string, tipo?: string, duracaoMs?: number) => void;
    dispose: () => void;
}

export function criarPainelECache(ctx: ContextoPainelECache): ControladorPainelECache {
    const {
        scene,
        camera,
        hemiLight,
        dirLight,
        playerRoot,
        playerState,
        camConfig,
        enquadramentoPadrao,
        radianos,
        calcularFov,
        salto,
        seguimento,
        corrida,
        configurarCorrida,
        clima,
        escuridao,
        atmosfera,
        vento,
        sombras,
        definirSombras,
        renovarNuvens,
        npcCtrl,
        posProcesso,
        controles,
        QUALITY_MODES,
        getQualityModeIdx,
        getIsHighQuality,
        applyGraphicsQuality,
    } = ctx;

    const { npcState, npcRoot } = npcCtrl;
    const cleanups: Array<() => void> = [];
    const on = <K extends keyof WindowEventMap>(
        target: EventTarget | null | undefined,
        ev: string,
        fn: EventListenerOrEventListenerObject,
        opts?: AddEventListenerOptions | boolean
    ) => {
        if (!target) return;
        target.addEventListener(ev, fn, opts);
        cleanups.push(() => target.removeEventListener(ev, fn, opts));
    };

    const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;

    const runSettingsPanel = $('runSettingsPanel');
    const camSettingsPanel = $('camSettingsPanel');
    const filterSettingsPanel = $('filterSettingsPanel');
    const npcSettingsPanel = $('npcSettingsPanel');
    const hearingSettingsPanel = $('hearingSettingsPanel');
    const skySettingsPanel = $('skySettingsPanel');
    const atmoSettingsPanel = $('atmoSettingsPanel');

    const TODOS_PAINEIS = [
        runSettingsPanel,
        camSettingsPanel,
        filterSettingsPanel,
        npcSettingsPanel,
        hearingSettingsPanel,
        skySettingsPanel,
        atmoSettingsPanel,
    ];

    function ajustarAlturaPainel(panel: HTMLElement | null) {
        if (!panel || panel.classList.contains('hidden')) return;
        const topo = panel.getBoundingClientRect().top;
        const alturaDisp = Math.max(120, Math.floor(window.innerHeight - topo - 12));
        panel.style.maxHeight = `${alturaDisp}px`;
    }

    function ajustarAlturaPaineisAbertos() {
        TODOS_PAINEIS.forEach(ajustarAlturaPainel);
    }

    function closeAllPanelsExcept(keepPanel: HTMLElement | null) {
        TODOS_PAINEIS.forEach(p => {
            if (p && p !== keepPanel) p.classList.add('hidden');
        });
        if (keepPanel) requestAnimationFrame(() => ajustarAlturaPainel(keepPanel));
    }

    on($('toggleRunPanelBtn'), 'click', () => {
        if (!runSettingsPanel) return;
        if (!runSettingsPanel.classList.toggle('hidden')) closeAllPanelsExcept(runSettingsPanel);
        runSettingsPanel.style.maxHeight = `${Math.max(95, window.innerHeight - runSettingsPanel.getBoundingClientRect().top - 12)}px`;
    });

    // Qualidade gráfica
    const toggleQualityBtn = $('toggleQualityBtn');
    const qualityBtnLabel = $('qualityBtnLabel');
    on(toggleQualityBtn, 'click', () => {
        const mode = applyGraphicsQuality(getQualityModeIdx() + 1);
        if (qualityBtnLabel) qualityBtnLabel.textContent = mode.label;
    });

    // Atmosfera, God Rays, Vento e Bolha Secundária
    const atmoBtnLabel = $('atmoBtnLabel');
    const toggleAtmoMasterBtn = $('toggleAtmoMasterBtn');
    const toggleAtmoFogBtn = $('toggleAtmoFogBtn');
    const atmoFogSlider = $<HTMLInputElement>('atmoFogSlider');
    const atmoFogLabel = $('atmoFogLabel');
    const toggleAtmoGradeBtn = $('toggleAtmoGradeBtn');
    const atmoGradeSlider = $<HTMLInputElement>('atmoGradeSlider');
    const atmoGradeLabel = $('atmoGradeLabel');
    const toggleAtmoDustBtn = $('toggleAtmoDustBtn');
    const atmoDustSlider = $<HTMLInputElement>('atmoDustSlider');
    const atmoDustLabel = $('atmoDustLabel');
    const toggleAtmoSunBtn = $('toggleAtmoSunBtn');
    const atmoSunSlider = $<HTMLInputElement>('atmoSunSlider');
    const atmoSunLabel = $('atmoSunLabel');
    const atmoGlassSlider = $<HTMLInputElement>('atmoGlassSlider');
    const atmoGlassLabel = $('atmoGlassLabel');
    const atmoGlassColorInput = $<HTMLInputElement>('atmoGlassColorInput');
    const atmoRoadSlider = $<HTMLInputElement>('atmoRoadSlider');
    const atmoRoadLabel = $('atmoRoadLabel');
    const toggleGodRaysBtn = $('toggleGodRaysBtn');
    const atmoGodRaysPowerSlider = $<HTMLInputElement>('atmoGodRaysPowerSlider');
    const atmoGodRaysPowerLabel = $('atmoGodRaysPowerLabel');
    const atmoGodRaysDecaySlider = $<HTMLInputElement>('atmoGodRaysDecaySlider');
    const atmoGodRaysDecayLabel = $('atmoGodRaysDecayLabel');
    const atmoGodRaysDensitySlider = $<HTMLInputElement>('atmoGodRaysDensitySlider');
    const atmoGodRaysDensityLabel = $('atmoGodRaysDensityLabel');
    const godRaysQualBtns = Array.from(document.querySelectorAll<HTMLElement>('.godrays-qual-btn'));
    const toggleWindBtn = $('toggleWindBtn');
    const windStrengthSlider = $<HTMLInputElement>('windStrengthSlider');
    const windStrengthLabel = $('windStrengthLabel');
    const triggerGustBtn = $('triggerGustBtn');
    const bolhaSecundaria = { raio: 18, fade: 7, raioXAtivo: false };
    const detailBubbleSlider = $<HTMLInputElement>('detailBubbleSlider');
    const detailBubbleLabel = $('detailBubbleLabel');
    const atmoPresetBtns = Array.from(document.querySelectorAll<HTMLElement>('.atmo-preset-btn'));

    function estilizarToggleAtmo(btn: HTMLElement | null, ligado: boolean) {
        if (!btn) return;
        btn.setAttribute('aria-pressed', String(ligado));
        btn.textContent = ligado ? 'ATIVO' : 'OFF';
        btn.className = ligado
            ? 'px-2 py-0.5 rounded-lg bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[10px] font-semibold'
            : 'px-2 py-0.5 rounded-lg bg-slate-800/70 border border-white/10 text-slate-400 text-[10px] font-semibold';
    }

    function atualizarUIAtmosfera() {
        const e = atmosfera.estado;
        if (atmoBtnLabel) atmoBtnLabel.textContent = e.ativo ? 'Atmosfera' : 'Atmo: OFF';
        if (toggleAtmoMasterBtn) {
            toggleAtmoMasterBtn.setAttribute('aria-pressed', String(e.ativo));
            toggleAtmoMasterBtn.textContent = e.ativo ? 'ATIVO' : 'DESLIGADO';
            toggleAtmoMasterBtn.className = e.ativo
                ? 'px-2.5 py-0.5 rounded-lg bg-cyan-500/25 border border-cyan-400/50 text-cyan-200 text-[10px] font-bold'
                : 'px-2.5 py-0.5 rounded-lg bg-slate-800/70 border border-white/10 text-slate-400 text-[10px] font-bold';
        }
        atmoPresetBtns.forEach(b => {
            const ativo = b.dataset.atmoPreset === e.preset;
            b.className = ativo
                ? 'atmo-preset-btn py-1.5 rounded-xl bg-cyan-500/30 border border-cyan-400/60 text-white font-semibold'
                : 'atmo-preset-btn py-1.5 rounded-xl bg-slate-800/70 border border-white/10 text-slate-300 font-medium';
        });

        estilizarToggleAtmo(toggleAtmoFogBtn, e.nevoaAtiva);
        estilizarToggleAtmo(toggleAtmoGradeBtn, e.gradingAtivo);
        estilizarToggleAtmo(toggleAtmoDustBtn, e.poeiraAtiva);
        estilizarToggleAtmo(toggleAtmoSunBtn, e.luzDouradaAtiva);
        estilizarToggleAtmo(toggleGodRaysBtn, e.godRaysAtivo);
        estilizarToggleAtmo(toggleWindBtn, vento.estado.ativo);

        godRaysQualBtns.forEach(b => {
            const ativo = b.dataset.godraysQual === e.godRaysQualidade;
            b.className = ativo
                ? 'godrays-qual-btn py-1 rounded-lg bg-amber-500/30 border border-amber-400/60 text-white font-semibold'
                : 'godrays-qual-btn py-1 rounded-lg bg-slate-800/70 border border-white/10 text-slate-300 font-medium';
        });

        if (atmoFogSlider) atmoFogSlider.value = String(Math.round(e.nevoaForca * 100));
        if (atmoFogLabel) atmoFogLabel.textContent = `${Math.round(e.nevoaForca * 100)}%`;
        if (atmoGradeSlider) atmoGradeSlider.value = String(Math.round(e.gradingForca * 100));
        if (atmoGradeLabel) atmoGradeLabel.textContent = `${Math.round(e.gradingForca * 100)}%`;
        if (atmoDustSlider) atmoDustSlider.value = String(Math.round(e.poeiraForca * 100));
        if (atmoDustLabel) atmoDustLabel.textContent = `${Math.round(e.poeiraForca * 100)}%`;
        if (atmoSunSlider) atmoSunSlider.value = String(Math.round(e.solQuenteForca * 100));
        if (atmoSunLabel) atmoSunLabel.textContent = `${Math.round(e.solQuenteForca * 100)}%`;
        if (atmoGlassSlider) atmoGlassSlider.value = String(Math.round(e.reflexoVidroForca * 100));
        if (atmoGlassLabel) atmoGlassLabel.textContent = `${Math.round(e.reflexoVidroForca * 100)}%`;
        if (atmoGlassColorInput && e.corReflexoVidro) atmoGlassColorInput.value = e.corReflexoVidro;
        if (atmoRoadSlider) atmoRoadSlider.value = String(Math.round(e.brilhoRuaForca * 100));
        if (atmoRoadLabel) atmoRoadLabel.textContent = `${Math.round(e.brilhoRuaForca * 100)}%`;
        if (atmoGodRaysPowerSlider) atmoGodRaysPowerSlider.value = String(Math.round(e.godRaysForca * 100));
        if (atmoGodRaysPowerLabel) atmoGodRaysPowerLabel.textContent = `${Math.round(e.godRaysForca * 100)}%`;
        if (atmoGodRaysDecaySlider) atmoGodRaysDecaySlider.value = String(Math.round(e.godRaysAlcance * 100));
        if (atmoGodRaysDecayLabel) atmoGodRaysDecayLabel.textContent = `${Math.round(e.godRaysAlcance * 100)}%`;
        if (atmoGodRaysDensitySlider) atmoGodRaysDensitySlider.value = String(Math.round(e.godRaysDensidade * 100));
        if (atmoGodRaysDensityLabel) atmoGodRaysDensityLabel.textContent = `${Math.round(e.godRaysDensidade * 100)}%`;
        if (windStrengthSlider) windStrengthSlider.value = String(Math.round(vento.estado.forca * 100));
        if (windStrengthLabel) windStrengthLabel.textContent = `${Math.round(vento.estado.forca * 100)}%`;
        if (detailBubbleSlider && detailBubbleLabel) {
            detailBubbleSlider.value = String(Math.round(bolhaSecundaria.raio));
            detailBubbleLabel.textContent = `${Math.round(bolhaSecundaria.raio)}m (+${bolhaSecundaria.fade}m fade)`;
        }

        atmosfera.aplicarLuzDourada(clima.modo === 'noite');
    }

    on($('toggleAtmoPanelBtn'), 'click', () => {
        if (!atmoSettingsPanel) return;
        const willOpen = atmoSettingsPanel.classList.contains('hidden');
        atmoSettingsPanel.classList.toggle('hidden');
        if (willOpen) closeAllPanelsExcept(atmoSettingsPanel);
    });
    on(toggleAtmoMasterBtn, 'click', () => { atmosfera.estado.ativo = !atmosfera.estado.ativo; atualizarUIAtmosfera(); });
    on(toggleAtmoFogBtn, 'click', () => { atmosfera.estado.nevoaAtiva = !atmosfera.estado.nevoaAtiva; atualizarUIAtmosfera(); });
    on(toggleAtmoGradeBtn, 'click', () => { atmosfera.estado.gradingAtivo = !atmosfera.estado.gradingAtivo; atualizarUIAtmosfera(); });
    on(toggleAtmoDustBtn, 'click', () => { atmosfera.estado.poeiraAtiva = !atmosfera.estado.poeiraAtiva; atualizarUIAtmosfera(); });
    on(toggleAtmoSunBtn, 'click', () => { atmosfera.estado.luzDouradaAtiva = !atmosfera.estado.luzDouradaAtiva; atualizarUIAtmosfera(); });
    on(toggleGodRaysBtn, 'click', () => { atmosfera.estado.godRaysAtivo = !atmosfera.estado.godRaysAtivo; atualizarUIAtmosfera(); });
    on(toggleWindBtn, 'click', () => { vento.estado.ativo = !vento.estado.ativo; atualizarUIAtmosfera(); });
    godRaysQualBtns.forEach(b => {
        on(b, 'click', () => {
            atmosfera.estado.godRaysQualidade = b.dataset.godraysQual;
            atualizarUIAtmosfera();
        });
    });
    on(atmoFogSlider, 'input', () => {
        atmosfera.estado.densidadeManual = null;
        atmosfera.estado.nevoaForca = (atmoFogSlider?.valueAsNumber ?? 0) / 100;
        atualizarUIAtmosfera();
    });
    on(atmoGradeSlider, 'input', () => { atmosfera.estado.gradingForca = (atmoGradeSlider?.valueAsNumber ?? 0) / 100; atualizarUIAtmosfera(); });
    on(atmoDustSlider, 'input', () => { atmosfera.estado.poeiraForca = (atmoDustSlider?.valueAsNumber ?? 0) / 100; atualizarUIAtmosfera(); });
    on(atmoSunSlider, 'input', () => { atmosfera.estado.solQuenteForca = (atmoSunSlider?.valueAsNumber ?? 0) / 100; atualizarUIAtmosfera(); });
    on(atmoGlassSlider, 'input', () => { atmosfera.estado.reflexoVidroForca = (atmoGlassSlider?.valueAsNumber ?? 0) / 100; atualizarUIAtmosfera(); });
    on(atmoGlassColorInput, 'input', () => { if (atmoGlassColorInput) atmosfera.estado.corReflexoVidro = atmoGlassColorInput.value; atualizarUIAtmosfera(); });
    on(atmoRoadSlider, 'input', () => { atmosfera.estado.brilhoRuaForca = (atmoRoadSlider?.valueAsNumber ?? 0) / 100; atualizarUIAtmosfera(); });
    on(atmoGodRaysPowerSlider, 'input', () => { atmosfera.estado.godRaysForca = (atmoGodRaysPowerSlider?.valueAsNumber ?? 0) / 100; atualizarUIAtmosfera(); });
    on(atmoGodRaysDecaySlider, 'input', () => { atmosfera.estado.godRaysAlcance = (atmoGodRaysDecaySlider?.valueAsNumber ?? 0) / 100; atualizarUIAtmosfera(); });
    on(atmoGodRaysDensitySlider, 'input', () => { atmosfera.estado.godRaysDensidade = (atmoGodRaysDensitySlider?.valueAsNumber ?? 0) / 100; atualizarUIAtmosfera(); });
    on(windStrengthSlider, 'input', () => { vento.estado.forca = (windStrengthSlider?.valueAsNumber ?? 0) / 100; atualizarUIAtmosfera(); });
    on(detailBubbleSlider, 'input', () => {
        bolhaSecundaria.raio = Math.max(8, Math.min(36, detailBubbleSlider?.valueAsNumber ?? 18));
        atualizarUIAtmosfera();
    });
    on(triggerGustBtn, 'click', () => { vento.dispararRajada(1.0); atualizarUIAtmosfera(); });
    atmoPresetBtns.forEach(b => {
        on(b, 'click', () => {
            atmosfera.estado.ativo = true;
            atmosfera.estado.densidadeManual = null;
            atmosfera.aplicarPreset(b.dataset.atmoPreset);
            atualizarUIAtmosfera();
        });
    });
    atualizarUIAtmosfera();

    // Painel de Céu (Dia/Noite, Lens Flare e Escurecimento em Becos)
    const skyBtnIcon = $('skyBtnIcon');
    const skyBtnLabel = $('skyBtnLabel');
    const skyModeTag = $('skyModeTag');
    const skyModeDayBtn = $('skyModeDayBtn');
    const skyModeNightBtn = $('skyModeNightBtn');
    const toggleLensFlareBtn = $('toggleLensFlareBtn');
    const nightIntensitySlider = $<HTMLInputElement>('nightIntensitySlider');
    const nightIntensityLabel = $('nightIntensityLabel');
    const nightDesatSlider = $<HTMLInputElement>('nightDesatSlider');
    const nightDesatLabel = $('nightDesatLabel');
    const toggleAlleyDarkBtn = $('toggleAlleyDarkBtn');
    const alleyStrengthSlider = $<HTMLInputElement>('alleyStrengthSlider');
    const alleyStrengthLabel = $('alleyStrengthLabel');
    const alleyRangeSlider = $<HTMLInputElement>('alleyRangeSlider');
    const alleyRangeLabel = $('alleyRangeLabel');

    function atualizarUIClima() {
        const ehNoite = clima.modo === 'noite';
        if (skyBtnIcon) skyBtnIcon.textContent = ehNoite ? '🌙' : '☀️';
        if (skyBtnLabel) skyBtnLabel.textContent = ehNoite ? 'Noite' : 'Céu';
        if (skyModeTag) {
            skyModeTag.textContent = ehNoite ? 'Noite' : 'Dia';
            skyModeTag.className = ehNoite
                ? 'text-[10px] font-mono px-1.5 py-0.5 rounded bg-indigo-500/25 text-indigo-200'
                : 'text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200';
        }
        if (skyModeDayBtn) {
            skyModeDayBtn.className = !ehNoite
                ? 'py-1.5 rounded-xl bg-amber-500/30 border border-amber-400/60 text-white font-semibold'
                : 'py-1.5 rounded-xl bg-slate-800/70 border border-white/10 text-slate-300 font-medium';
        }
        if (skyModeNightBtn) {
            skyModeNightBtn.className = ehNoite
                ? 'py-1.5 rounded-xl bg-indigo-500/35 border border-indigo-400/60 text-white font-semibold'
                : 'py-1.5 rounded-xl bg-slate-800/70 border border-white/10 text-slate-300 font-medium';
        }
        if (toggleLensFlareBtn) {
            toggleLensFlareBtn.setAttribute('aria-pressed', String(clima.estado.lensFlareAtivo));
            toggleLensFlareBtn.textContent = clima.estado.lensFlareAtivo ? 'ATIVO' : 'DESLIGADO';
            toggleLensFlareBtn.className = clima.estado.lensFlareAtivo
                ? 'px-2.5 py-1 rounded-lg bg-amber-500/25 border border-amber-400/40 text-amber-200 text-[11px] font-semibold'
                : 'px-2.5 py-1 rounded-lg bg-slate-800/70 border border-white/10 text-slate-400 text-[11px] font-semibold';
        }
        if (nightIntensityLabel) nightIntensityLabel.textContent = `${Math.round(clima.estado.intensidadeNoite * 100)}%`;
        if (nightDesatLabel) nightDesatLabel.textContent = `${Math.round(clima.estado.dessaturacaoNoite * 100)}%`;
        if (toggleAlleyDarkBtn) {
            toggleAlleyDarkBtn.setAttribute('aria-pressed', String(escuridao.estado.ativo));
            toggleAlleyDarkBtn.textContent = escuridao.estado.ativo ? 'ATIVO' : 'DESLIGADO';
            toggleAlleyDarkBtn.className = escuridao.estado.ativo
                ? 'px-2.5 py-1 rounded-lg bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[11px] font-semibold'
                : 'px-2.5 py-1 rounded-lg bg-slate-800/70 border border-white/10 text-slate-400 text-[11px] font-semibold';
        }
        if (alleyStrengthLabel) alleyStrengthLabel.textContent = `${Math.round(escuridao.estado.forca * 100)}%`;
        if (alleyRangeLabel) alleyRangeLabel.textContent = `${escuridao.estado.alcance.toFixed(1)}m`;
    }

    on($('toggleSkyPanelBtn'), 'click', () => {
        if (!skySettingsPanel) return;
        const willOpen = skySettingsPanel.classList.contains('hidden');
        skySettingsPanel.classList.toggle('hidden');
        if (willOpen) closeAllPanelsExcept(skySettingsPanel);
    });
    on(skyModeDayBtn, 'click', () => { clima.setModo('dia'); atualizarUIClima(); });
    on(skyModeNightBtn, 'click', () => { clima.setModo('noite'); atualizarUIClima(); });
    on(toggleLensFlareBtn, 'click', () => { clima.setLensFlare(!clima.estado.lensFlareAtivo); atualizarUIClima(); });
    on(nightIntensitySlider, 'input', () => { clima.setIntensidadeNoite((nightIntensitySlider?.valueAsNumber ?? 0) / 100); atualizarUIClima(); });
    on(nightDesatSlider, 'input', () => { clima.setDessaturacaoNoite((nightDesatSlider?.valueAsNumber ?? 0) / 100); atualizarUIClima(); });
    on(toggleAlleyDarkBtn, 'click', () => { escuridao.setAtivo(!escuridao.estado.ativo); atualizarUIClima(); });
    on(alleyStrengthSlider, 'input', () => { escuridao.setForca((alleyStrengthSlider?.valueAsNumber ?? 0) / 100); atualizarUIClima(); });
    on(alleyRangeSlider, 'input', () => { escuridao.setAlcance(alleyRangeSlider?.valueAsNumber ?? 4); atualizarUIClima(); });
    atualizarUIClima();

    // Fecha qualquer painel aberto ao clicar fora
    on(
        window,
        'pointerdown',
        (e: Event) => {
            const openPanels = TODOS_PAINEIS.filter(p => p && !p.classList.contains('hidden'));
            if (openPanels.length === 0) return;
            const target = e.target as HTMLElement | null;
            const clickedInsidePanel = target?.closest(
                '#runSettingsPanel, #camSettingsPanel, #filterSettingsPanel, #npcSettingsPanel, #hearingSettingsPanel, #skySettingsPanel, #atmoSettingsPanel'
            );
            const clickedToggleBtn = target?.closest(
                '#toggleRunPanelBtn, #toggleCamPanelBtn, #toggleFilterPanelBtn, #toggleNpcPanelBtn, #toggleHearingPanelBtn, #toggleSkyPanelBtn, #toggleAtmoPanelBtn'
            );
            if (!clickedInsidePanel && !clickedToggleBtn) closeAllPanelsExcept(null);
        },
        true
    );

    // Botão Limpar Tela / Restaurar HUD
    const topHudContainer = $('topHudContainer');
    const cleanScreenBtn = $('cleanScreenBtn');
    const restoreHudFloatingBtn = $('restoreHudFloatingBtn');
    const gameStatusHud = $('gameStatusHud');

    on(cleanScreenBtn, 'click', () => {
        closeAllPanelsExcept(null);
        topHudContainer?.classList.add('hidden');
        restoreHudFloatingBtn?.classList.remove('hidden');
        restoreHudFloatingBtn?.classList.add('flex');
        gameStatusHud?.classList.remove('top-[122px]', 'sm:top-[126px]');
        gameStatusHud?.classList.add('top-3', 'sm:top-4');
    });
    on(restoreHudFloatingBtn, 'click', () => {
        topHudContainer?.classList.remove('hidden');
        restoreHudFloatingBtn?.classList.add('hidden');
        restoreHudFloatingBtn?.classList.remove('flex');
        gameStatusHud?.classList.remove('top-3', 'sm:top-4');
        gameStatusHud?.classList.add('top-[122px]', 'sm:top-[126px]');
    });

    // Isola toque nos 3 botões de poderes
    document.querySelectorAll('[data-power-slot]').forEach(btn => {
        on(btn, 'pointerdown', e => e.stopPropagation());
    });

    // Banner Animado Central de Eventos
    const gameEventBanner = $('gameEventBanner');
    const gameEventTitle = $('gameEventTitle');
    const gameEventSub = $('gameEventSub');
    const gameEventLineTop = $('gameEventLineTop');
    const gameEventLineBottom = $('gameEventLineBottom');
    let eventBannerHideTimer: number | undefined;
    let eventBannerCleanTimer: number | undefined;

    const ESTILOS_EVENTO: Record<string, { corLinha: string; corTitulo: string }> = {
        info: { corLinha: 'via-cyan-300/80', corTitulo: 'text-white' },
        perigo: { corLinha: 'via-rose-400/90', corTitulo: 'text-rose-200' },
        poder: { corLinha: 'via-emerald-300/90', corTitulo: 'text-emerald-200' },
        alerta: { corLinha: 'via-amber-300/90', corTitulo: 'text-amber-200' },
    };

    function mostrarEventoTela(titulo: string, subtitulo = '', tipo = 'info', duracaoMs = 2600) {
        if (!gameEventBanner) return;
        window.clearTimeout(eventBannerHideTimer);
        window.clearTimeout(eventBannerCleanTimer);
        const est = ESTILOS_EVENTO[tipo] || ESTILOS_EVENTO.info;
        if (gameEventTitle) {
            gameEventTitle.textContent = titulo;
            gameEventTitle.className = `text-sm sm:text-base font-extrabold tracking-wider uppercase drop-shadow ${est.corTitulo}`;
        }
        if (gameEventSub) {
            gameEventSub.textContent = subtitulo;
            gameEventSub.hidden = !subtitulo;
        }
        if (gameEventLineTop) {
            gameEventLineTop.className = `absolute top-0 left-4 right-4 h-[1.5px] bg-gradient-to-r from-transparent ${est.corLinha} to-transparent`;
        }
        if (gameEventLineBottom) {
            gameEventLineBottom.className = `absolute bottom-0 left-6 right-6 h-[1.5px] bg-gradient-to-r from-transparent ${est.corLinha} to-transparent`;
        }
        gameEventBanner.classList.remove('hidden', 'event-banner-show', 'event-banner-hide');
        void gameEventBanner.offsetWidth;
        gameEventBanner.classList.add('event-banner-show');
        eventBannerHideTimer = window.setTimeout(() => {
            gameEventBanner.classList.remove('event-banner-show');
            gameEventBanner.classList.add('event-banner-hide');
            eventBannerCleanTimer = window.setTimeout(() => {
                gameEventBanner.classList.add('hidden');
            }, 430);
        }, duracaoMs);
    }
    (window as any).mostrarEventoTela = mostrarEventoTela;

    const exemplosEventos = [
        { titulo: 'VOCÊ FOI ENCONTRADO!', sub: 'Corra! O buscador está atrás de você', tipo: 'perigo' },
        { titulo: 'PODER COLETADO', sub: 'Novo poder pronto no seu slot', tipo: 'poder' },
        { titulo: 'ESCONDA-SE!', sub: 'A partida começou — evite ser visto', tipo: 'info' },
    ];
    let exemploEventoIdx = 0;
    on($('testEventBannerBtn'), 'click', () => {
        const ex = exemplosEventos[exemploEventoIdx % exemplosEventos.length];
        exemploEventoIdx++;
        mostrarEventoTela(ex.titulo, ex.sub, ex.tipo);
    });

    // Câmera & Lente
    const camLensSlider = $<HTMLInputElement>('camLensSlider');
    const camTiltSlider = $<HTMLInputElement>('camTiltSlider');
    const camLensValue = $<HTMLOutputElement>('camLensValue');
    const camTiltValue = $<HTMLOutputElement>('camTiltValue');

    function aplicarLente() {
        if (!camLensSlider) return;
        const lente = camLensSlider.valueAsNumber;
        camera.fov = calcularFov(lente);
        const campoVertical = Math.round((camera.fov * 180) / Math.PI);
        if (camLensValue) camLensValue.value = `${lente} mm · ${campoVertical}° vertical`;
    }
    function aplicarInclinacao() {
        if (!camTiltSlider) return;
        const inclinacao = camTiltSlider.valueAsNumber;
        camConfig.targetPitch = radianos(inclinacao);
        if (camTiltValue) camTiltValue.value = `${inclinacao}°`;
    }
    on(camLensSlider, 'input', aplicarLente);
    on(camTiltSlider, 'input', aplicarInclinacao);
    aplicarLente();
    aplicarInclinacao();

    function resetGameMatch() {
        renovarNuvens();
        closeAllPanelsExcept(null);
        playerRoot.position.set(0, 0, -4);
        playerState.heading = 0;
        playerState.currentSpeed = 0;
        playerState.velocityX = 0;
        playerState.velocityZ = 0;
        salto.reset();
        controles.setPlayerSprintingState(false);

        camConfig.targetYaw = 0;
        camConfig.yaw = 0;
        seguimento.resetar();
        camConfig.targetPitch = radianos(camTiltSlider?.valueAsNumber ?? enquadramentoPadrao.inclinacaoGraus);
        camConfig.pitch = camConfig.targetPitch;
        camConfig.currentBlurVelX = 0;
        camConfig.currentBlurVelY = 0;
        camConfig.whipPanFocusLoss = 0;
        camConfig.smoothTarget.set(0, 1.55, -4);
        npcCtrl.resetar();
    }

    on($('restartGameBtn'), 'click', resetGameMatch);

    // Botão manual de Tela Cheia (sem forçar automaticamente no PWA!)
    const fullscreenBtn = $('fullscreenBtn');
    const fullscreenIcon = $('fullscreenIcon');
    const fullscreenLabel = $('fullscreenLabel');
    const updateFullscreenUI = () => {
        const isFs = Boolean(document.fullscreenElement || (document as any).webkitFullscreenElement);
        if (fullscreenIcon) fullscreenIcon.textContent = isFs ? '🗗' : '⛶';
        if (fullscreenLabel) fullscreenLabel.textContent = isFs ? 'Sair' : 'Tela Cheia';
    };
    on(fullscreenBtn, 'click', () => {
        const docEl = document.documentElement as any;
        if (!document.fullscreenElement && !(document as any).webkitFullscreenElement) {
            if (docEl.requestFullscreen) docEl.requestFullscreen().catch(() => {});
            else if (docEl.webkitRequestFullscreen) docEl.webkitRequestFullscreen();
        } else {
            if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
            else if ((document as any).webkitExitFullscreen) (document as any).webkitExitFullscreen();
        }
    });
    on(document, 'fullscreenchange', updateFullscreenUI);
    on(document, 'webkitfullscreenchange', updateFullscreenUI);
    updateFullscreenUI();

    on($('toggleCamPanelBtn'), 'click', () => {
        if (!camSettingsPanel) return;
        const willOpen = camSettingsPanel.classList.contains('hidden');
        camSettingsPanel.classList.toggle('hidden');
        if (willOpen) closeAllPanelsExcept(camSettingsPanel);
    });
    on(window, 'resize', ajustarAlturaPaineisAbertos);
    const aoMudarOrientacao = () => window.setTimeout(ajustarAlturaPaineisAbertos, 120);
    on(window, 'orientationchange', aoMudarOrientacao);

    on($('toggleFilterPanelBtn'), 'click', () => {
        if (!filterSettingsPanel) return;
        const willOpen = filterSettingsPanel.classList.contains('hidden');
        filterSettingsPanel.classList.toggle('hidden');
        if (willOpen) closeAllPanelsExcept(filterSettingsPanel);
    });
    on($('toggleNpcPanelBtn'), 'click', () => {
        if (!npcSettingsPanel) return;
        const willOpen = npcSettingsPanel.classList.contains('hidden');
        npcSettingsPanel.classList.toggle('hidden');
        if (willOpen) closeAllPanelsExcept(npcSettingsPanel);
    });
    on($('toggleHearingPanelBtn'), 'click', () => {
        if (!hearingSettingsPanel) return;
        const willOpen = hearingSettingsPanel.classList.contains('hidden');
        hearingSettingsPanel.classList.toggle('hidden');
        if (willOpen) closeAllPanelsExcept(hearingSettingsPanel);
    });

    // Painel Audição 3D
    const gaitBtns = Array.from(document.querySelectorAll<HTMLElement>('.npc-gait-btn'));
    gaitBtns.forEach(btn => {
        on(btn, 'click', () => {
            const g = btn.getAttribute('data-gait');
            if (!g) return;
            npcState.gaitMode = g;
            gaitBtns.forEach(b => {
                b.className =
                    b.getAttribute('data-gait') === g
                        ? 'npc-gait-btn py-1.5 rounded-xl bg-cyan-500/30 border border-cyan-400/60 text-white font-bold'
                        : 'npc-gait-btn py-1.5 rounded-xl bg-slate-800/70 border border-white/10 text-slate-300 font-medium';
            });
        });
    });

    const hearingRangeSlider = $<HTMLInputElement>('hearingRangeSlider');
    const hearingRangeLabel = $('hearingRangeLabel');
    on(hearingRangeSlider, 'input', () => {
        const v = parseFloat(hearingRangeSlider?.value || '28');
        npcState.hearingRadius = v;
        if (hearingRangeLabel) hearingRangeLabel.textContent = `${v.toFixed(1)}m`;
    });

    const soundWaveStrengthSlider = $<HTMLInputElement>('soundWaveStrengthSlider');
    const soundWaveStrengthLabel = $('soundWaveStrengthLabel');
    on(soundWaveStrengthSlider, 'input', () => {
        const v = parseFloat(soundWaveStrengthSlider?.value || '1.4');
        npcState.soundDistortionStrength = v;
        if (soundWaveStrengthLabel) soundWaveStrengthLabel.textContent = `${v.toFixed(1)}x`;
    });

    const toggleWallShadowBtn = $('toggleWallShadowBtn');
    on(toggleWallShadowBtn, 'click', () => {
        npcState.wallShadowEnabled = !npcState.wallShadowEnabled;
        if (toggleWallShadowBtn) {
            toggleWallShadowBtn.textContent = npcState.wallShadowEnabled
                ? '👻 Sombra + Grade: ON'
                : '👻 Sombra + Grade: OFF';
        }
    });

    on($('BringNpcNearWallBtn'), 'click', () => {
        npcCtrl.setEnabled(true);
        salto.reset();
        playerRoot.position.set(-5, 0, 1.4);
        playerState.heading = 0;
        camConfig.targetYaw = 0;
        camConfig.yaw = 0;
        seguimento.resetar();
        npcRoot.position.set(-5, 0, 5);
        npcState.heading = Math.PI * 0.5;
        npcState.gaitMode = 'RUN';
        npcState.status = 'PATROL';
        npcState.waypointIndex = 6;
    });

    // Painel Visão do NPC
    const npcRangeSlider = $<HTMLInputElement>('npcRangeSlider');
    const npcRangeLabel = $('npcRangeLabel');
    on(npcRangeSlider, 'input', () => {
        const v = parseFloat(npcRangeSlider?.value || '18');
        npcState.viewDistance = v;
        if (npcRangeLabel) npcRangeLabel.textContent = `${v.toFixed(1)}m`;
    });

    const npcFovSlider = $<HTMLInputElement>('npcFovSlider');
    const npcFovLabel = $('npcFovLabel');
    on(npcFovSlider, 'input', () => {
        const v = parseInt(npcFovSlider?.value || '75', 10);
        npcState.fovDegrees = v;
        if (npcFovLabel) npcFovLabel.textContent = `${v}°`;
    });

    const npcSpeedSlider = $<HTMLInputElement>('npcSpeedSlider');
    const npcSpeedLabel = $('npcSpeedLabel');
    on(npcSpeedSlider, 'input', () => {
        const v = parseFloat(npcSpeedSlider?.value || '5');
        npcState.moveSpeed = v;
        if (npcSpeedLabel) npcSpeedLabel.textContent = v === 0 ? 'Parado (0)' : `${v.toFixed(1)} m/s`;
    });

    const toggleConeVisBtn = $('toggleConeVisBtn');
    on(toggleConeVisBtn, 'click', () => {
        npcState.showCone = !npcState.showCone;
        if (toggleConeVisBtn) toggleConeVisBtn.textContent = npcState.showCone ? 'Cone no Chão: ON' : 'Cone no Chão: OFF';
    });

    on($('respawnNpcBtn'), 'click', () => {
        npcCtrl.setEnabled(true);
        npcCtrl.resetar();
    });

    // Filtros
    const filterButtons = Array.from(document.querySelectorAll<HTMLElement>('.filter-mode-btn'));
    const activeFilterTag = $('activeFilterTag');
    const filterNames: Record<number, string> = {
        0: 'Puro (Off)',
        1: 'Cromático',
        2: 'Zoom Radial',
        3: 'Anamórfico',
        4: 'Filme 35mm',
    };

    function setFilterModeUI(mode: number) {
        camConfig.filterMode = mode;
        if (activeFilterTag) activeFilterTag.textContent = filterNames[mode] || 'Cromático';
        filterButtons.forEach(btn => {
            const btnMode = parseInt(btn.getAttribute('data-filter') || '0', 10);
            const isSpan2 = btnMode === 0 ? 'col-span-2 justify-center text-center ' : 'text-left ';
            btn.className =
                btnMode === mode
                    ? `filter-mode-btn ${isSpan2}px-2.5 py-2 rounded-xl bg-fuchsia-500/30 border border-fuchsia-400/60 text-white font-semibold flex items-center gap-1.5 transition`
                    : `filter-mode-btn ${isSpan2}px-2.5 py-2 rounded-xl bg-slate-800/60 border border-white/10 text-slate-300 font-medium flex items-center gap-1.5 transition`;
        });
    }
    filterButtons.forEach(btn => {
        on(btn, 'click', () => setFilterModeUI(parseInt(btn.getAttribute('data-filter') || '0', 10)));
    });

    const camBlurSlider = $<HTMLInputElement>('camBlurSlider');
    const blurValLabel = $('blurValLabel');
    on(camBlurSlider, 'input', () => {
        const v = parseFloat(camBlurSlider?.value || '1.3');
        camConfig.blurStrengthMultiplier = v;
        const desc = v === 0 ? 'Desligado' : v < 1.0 ? 'Sutil' : v < 1.8 ? 'Forte' : 'Cinematográfico';
        if (blurValLabel) blurValLabel.textContent = `${desc} (${v.toFixed(1)}x)`;
    });

    const camChromaSlider = $<HTMLInputElement>('camChromaSlider');
    const chromaValLabel = $('chromaValLabel');
    on(camChromaSlider, 'input', () => {
        const v = parseFloat(camChromaSlider?.value || '0.6');
        camConfig.chromaStrengthMultiplier = v;
        const desc = v === 0 ? 'Desligado (0x)' : v < 0.8 ? 'Sutil' : v < 1.4 ? 'Médio' : 'Intenso';
        if (chromaValLabel) chromaValLabel.textContent = `${desc} (${v.toFixed(1)}x)`;
    });

    const camRotSmoothSlider = $<HTMLInputElement>('camRotSmoothSlider');
    const rotSmoothLabel = $('rotSmoothLabel');
    on(camRotSmoothSlider, 'input', () => {
        const v = parseFloat(camRotSmoothSlider?.value || '8');
        camConfig.rotSmoothSpeed = v;
        const desc = v < 8 ? 'Muito Macia' : v < 15 ? 'Cinema' : 'Rápida';
        if (rotSmoothLabel) rotSmoothLabel.textContent = `${desc} (${v.toFixed(0)})`;
    });

    const camLagSlider = $<HTMLInputElement>('camLagSlider');
    const lagValLabel = $('lagValLabel');
    on(camLagSlider, 'input', () => {
        const v = parseFloat(camLagSlider?.value || '6.5');
        camConfig.followSmoothSpeed = v;
        const desc = v < 4.5 ? 'Muito Elástica' : v < 9.0 ? 'Suave' : 'Rígida';
        if (lagValLabel) lagValLabel.textContent = `${desc} (${v.toFixed(1)})`;
    });

    const camCurveSlider = $<HTMLInputElement>('camCurveSlider');
    const curveValLabel = $('curveValLabel');
    on(camCurveSlider, 'input', () => {
        const v = parseFloat(camCurveSlider?.value || '2.2');
        camConfig.curveAutoAlignStrength = v;
        const desc = v === 0 ? 'Desligado' : v < 2.8 ? 'Médio' : 'Forte';
        if (curveValLabel) curveValLabel.textContent = `${desc} (${v.toFixed(1)})`;
    });

    const camDistSlider = $<HTMLInputElement>('camDistSlider');
    const distValLabel = $('distValLabel');
    on(camDistSlider, 'input', () => {
        const v = parseFloat(camDistSlider?.value || '6.5');
        camConfig.desiredDistance = v;
        if (distValLabel) distValLabel.textContent = `${v.toFixed(1)}m`;
    });

    const toggleSpringRayBtn = $('toggleSpringRayBtn');
    on(toggleSpringRayBtn, 'click', () => {
        camConfig.springRayEnabled = !camConfig.springRayEnabled;
        if (toggleSpringRayBtn) {
            toggleSpringRayBtn.textContent = camConfig.springRayEnabled ? 'ATIVO' : 'DESATIVADO';
            toggleSpringRayBtn.className = camConfig.springRayEnabled
                ? 'px-2.5 py-1 rounded-lg bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[11px] font-semibold'
                : 'px-2.5 py-1 rounded-lg bg-rose-500/25 border border-rose-400/40 text-rose-200 text-[11px] font-semibold';
        }
    });

    on($('resetCamDefaultsBtn'), 'click', () => {
        camConfig.blurStrengthMultiplier = 1.3;
        camConfig.chromaStrengthMultiplier = 0.6;
        setFilterModeUI(1);
        camConfig.rotSmoothSpeed = 8.0;
        camConfig.followSmoothSpeed = 6.5;
        camConfig.curveAutoAlignStrength = 2.2;
        camConfig.desiredDistance = enquadramentoPadrao.distancia;
        if (camBlurSlider) camBlurSlider.value = '1.3';
        if (camChromaSlider) camChromaSlider.value = '0.6';
        if (camRotSmoothSlider) camRotSmoothSlider.value = '8';
        if (camLagSlider) camLagSlider.value = '6.5';
        if (camCurveSlider) camCurveSlider.value = '2.2';
        if (camDistSlider) camDistSlider.value = String(enquadramentoPadrao.distancia);
        if (camLensSlider) camLensSlider.value = String(enquadramentoPadrao.lenteMm);
        if (camTiltSlider) camTiltSlider.value = String(enquadramentoPadrao.inclinacaoGraus);
        aplicarLente();
        aplicarInclinacao();
        if (blurValLabel) blurValLabel.textContent = 'Forte (1.3x)';
        if (chromaValLabel) chromaValLabel.textContent = 'Sutil (0.6x)';
        if (rotSmoothLabel) rotSmoothLabel.textContent = 'Cinema (8)';
        if (lagValLabel) lagValLabel.textContent = 'Suave (6.5)';
        if (curveValLabel) curveValLabel.textContent = 'Médio (2.2)';
        if (distValLabel) distValLabel.textContent = '6.5m';
        saveSettingsToCache();
    });

    // SEÇÃO 8: PERSISTÊNCIA AUTOMÁTICA NO CACHE (MESMA CHAVE `lia_camera_settings_v1`!)
    const STORAGE_KEY = 'lia_camera_settings_v1';
    const LIGHT_PRESET_VERSION = 2;
    const luzPadraoAnterior = [0.78, 0.95];
    const alturaPuloSlider = $<HTMLInputElement>('alturaPuloSlider');
    const toggleDayShadowsBtn = $('toggleDayShadowsBtn');
    const toggleMotionBlurBtn = $('toggleMotionBlurBtn');

    const lightControls = [
        [hemiLight, 'intensity', 'hemiIntensity', 'hemiLevel'],
        [dirLight, 'intensity', 'sunIntensity', 'sunLevel'],
        [scene, 'fogDensity', 'fogDensity', 'fogLevel'],
    ].map(([target, property, id, label]: any[]) => {
        const slider = $<HTMLInputElement>(id);
        const readout = $<HTMLOutputElement>(label);
        const initial = target[property];
        const apply = (fromUser = false) => {
            if (!slider) return;
            const val = Number(slider.value);
            target[property] = val;
            if (readout) readout.value = slider.value;
            if (id === 'fogDensity' && fromUser) {
                atmosfera.estado.densidadeManual = val;
                const pct = Math.min(100, Math.round((val / 0.018) * 100));
                if (atmoFogSlider) atmoFogSlider.value = String(pct);
                if (atmoFogLabel) atmoFogLabel.textContent = `${pct}%`;
            }
        };
        if (slider) {
            slider.value = String(initial);
            on(slider, 'input', () => {
                apply(true);
                saveSettingsToCache();
            });
        }
        apply(false);
        return { slider, apply };
    });

    function gerarJsonConfiguracoes() {
        return JSON.stringify(
            {
                version: 1,
                corrida,
                movimento: { alturaSegundoPulo: (alturaPuloSlider?.valueAsNumber ?? 100) / 100 },
                camera: {
                    fov: camera.fov,
                    focalLengthMm: camLensSlider?.valueAsNumber ?? enquadramentoPadrao.lenteMm,
                    defaultPitchDegrees: camTiltSlider?.valueAsNumber ?? enquadramentoPadrao.inclinacaoGraus,
                    minZ: camera.minZ,
                    desiredDistance: camConfig.desiredDistance,
                    rotSmoothSpeed: camConfig.rotSmoothSpeed,
                    followSmoothSpeed: camConfig.followSmoothSpeed,
                    curveAutoAlignStrength: camConfig.curveAutoAlignStrength,
                    springRayEnabled: camConfig.springRayEnabled,
                    collisionMargin: camConfig.collisionMargin,
                    blurStrengthMultiplier: camConfig.blurStrengthMultiplier,
                    chromaStrengthMultiplier: camConfig.chromaStrengthMultiplier,
                    filterMode: camConfig.filterMode,
                },
                lighting: {
                    clearColor: scene.clearColor.asArray(),
                    fog: { mode: scene.fogMode, density: scene.fogDensity, color: scene.fogColor.asArray() },
                    hemi: {
                        direction: hemiLight.direction.asArray(),
                        intensity: hemiLight.intensity,
                        groundColor: hemiLight.groundColor.asArray(),
                    },
                    sun: {
                        direction: dirLight.direction.asArray(),
                        position: dirLight.position.asArray(),
                        intensity: dirLight.intensity,
                    },
                },
                graphics: {
                    qualityMode: QUALITY_MODES[getQualityModeIdx()]?.id,
                    isHighQuality: getIsHighQuality(),
                    sombrasDiurnas: sombras.ativo,
                    motionBlurAtivo: posProcesso.getMotionBlurAtivo(),
                },
                clima: { ...clima.estado },
                escuridao: { ...escuridao.estado },
                atmosfera: { ...atmosfera.estado },
                vento: { ...vento.estado },
            },
            null,
            2
        );
    }

    on($('copySettings'), 'click', async () => {
        const json = gerarJsonConfiguracoes();
        const feedback = $('copyStatus');
        const field = $<HTMLTextAreaElement>('settingsJson');
        try {
            await navigator.clipboard.writeText(json);
            if (feedback) feedback.textContent = 'Copiado';
            if (field) field.hidden = true;
        } catch {
            if (field) {
                field.hidden = false;
                field.value = json;
                field.focus();
                field.select();
            }
            if (feedback) feedback.textContent = 'Copie o texto abaixo';
        }
    });

    const quickCopyAllBtn = $('quickCopyAllBtn');
    const quickCopyAllLabel = $('quickCopyAllLabel');
    const copyModal = $('copyModal');
    const copyModalTextarea = $<HTMLTextAreaElement>('copyModalTextarea');
    on($('closeCopyModalBtn'), 'click', () => {
        copyModal?.classList.add('hidden');
        copyModal?.classList.remove('flex');
    });
    on(quickCopyAllBtn, 'click', async () => {
        const json = gerarJsonConfiguracoes();
        try {
            await navigator.clipboard.writeText(json);
            if (quickCopyAllLabel) {
                quickCopyAllLabel.textContent = 'Copiado!';
                window.setTimeout(() => {
                    quickCopyAllLabel.textContent = 'Copiar Tudo';
                }, 2000);
            }
        } catch {
            if (copyModalTextarea) copyModalTextarea.value = json;
            copyModal?.classList.remove('hidden');
            copyModal?.classList.add('flex');
            copyModalTextarea?.focus();
            copyModalTextarea?.select();
        }
    });

    let carregandoCache = false;
    function saveSettingsToCache() {
        if (carregandoCache) return;
        try {
            const data = {
                corrida,
                alturaSegundoPulo: (alturaPuloSlider?.valueAsNumber ?? 100) / 100,
                qualityMode: QUALITY_MODES[getQualityModeIdx()]?.id,
                isHighQuality: getIsHighQuality(),
                sombrasDiurnas: sombras.ativo,
                motionBlurAtivo: posProcesso.getMotionBlurAtivo(),
                blurStrengthMultiplier: camConfig.blurStrengthMultiplier,
                chromaStrengthMultiplier: camConfig.chromaStrengthMultiplier,
                filterMode: camConfig.filterMode,
                rotSmoothSpeed: camConfig.rotSmoothSpeed,
                followSmoothSpeed: camConfig.followSmoothSpeed,
                curveAutoAlignStrength: camConfig.curveAutoAlignStrength,
                desiredDistance: camConfig.desiredDistance,
                focalLengthMm: camLensSlider?.valueAsNumber ?? enquadramentoPadrao.lenteMm,
                defaultPitchDegrees: camTiltSlider?.valueAsNumber ?? enquadramentoPadrao.inclinacaoGraus,
                springRayEnabled: camConfig.springRayEnabled,
                npcViewDistance: npcState.viewDistance,
                npcFovDegrees: npcState.fovDegrees,
                npcRunSpeed: npcState.runSpeed,
                npcShowCone: npcState.showCone,
                npcGaitMode: npcState.gaitMode,
                hearingRadius: npcState.hearingRadius,
                soundDistortionStrength: npcState.soundDistortionStrength,
                wallShadowEnabled: npcState.wallShadowEnabled,
                lightPresetVersion: LIGHT_PRESET_VERSION,
                lightValues: lightControls.map(({ slider }) => Number(slider?.value ?? 0)),
                skyMode: clima.modo,
                lensFlareAtivo: clima.estado.lensFlareAtivo,
                intensidadeNoite: clima.estado.intensidadeNoite,
                dessaturacaoNoite: clima.estado.dessaturacaoNoite,
                alleyDarkAtivo: escuridao.estado.ativo,
                alleyDarkForca: escuridao.estado.forca,
                alleyDarkAlcance: escuridao.estado.alcance,
                atmoAtivo: atmosfera.estado.ativo,
                atmoPreset: atmosfera.estado.preset,
                atmoNevoaAtiva: atmosfera.estado.nevoaAtiva,
                atmoNevoaForca: atmosfera.estado.nevoaForca,
                atmoGradingAtivo: atmosfera.estado.gradingAtivo,
                atmoGradingForca: atmosfera.estado.gradingForca,
                atmoPoeiraAtiva: atmosfera.estado.poeiraAtiva,
                atmoPoeiraForca: atmosfera.estado.poeiraForca,
                atmoLuzDouradaAtiva: atmosfera.estado.luzDouradaAtiva,
                atmoSolQuenteForca: atmosfera.estado.solQuenteForca,
                atmoReflexoVidroForca: atmosfera.estado.reflexoVidroForca,
                atmoCorReflexoVidro: atmosfera.estado.corReflexoVidro,
                atmoBrilhoRuaForca: atmosfera.estado.brilhoRuaForca,
                atmoGodRaysAtivo: atmosfera.estado.godRaysAtivo,
                atmoGodRaysForca: atmosfera.estado.godRaysForca,
                atmoGodRaysAlcance: atmosfera.estado.godRaysAlcance,
                atmoGodRaysDensidade: atmosfera.estado.godRaysDensidade,
                atmoGodRaysQualidade: atmosfera.estado.godRaysQualidade,
                ventoAtivo: vento.estado.ativo,
                ventoForca: vento.estado.forca,
                bolhaSecundariaRaio: bolhaSecundaria.raio,
            };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch {
            // ignora modo restrito
        }
    }

    const carregarCorrida = configurarCorrida(playerState, saveSettingsToCache);

    function loadSettingsFromCache() {
        carregandoCache = true;
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return;
            const d = JSON.parse(raw);
            carregarCorrida(d.corrida);
            if (typeof d.sombrasDiurnas === 'boolean') definirSombras(d.sombrasDiurnas);
            if (typeof d.motionBlurAtivo === 'boolean') posProcesso.setMotionBlurAtivo(d.motionBlurAtivo);
            if (Number.isFinite(d.alturaSegundoPulo) && alturaPuloSlider) {
                alturaPuloSlider.value = String(Math.round(d.alturaSegundoPulo * 100));
                controles.aplicarAlturaDoPulo();
            }
            if (Number.isFinite(d.focalLengthMm) && camLensSlider) camLensSlider.value = String(d.focalLengthMm);
            if (Number.isFinite(d.defaultPitchDegrees) && camTiltSlider) camTiltSlider.value = String(d.defaultPitchDegrees);
            aplicarLente();
            aplicarInclinacao();
            camConfig.pitch = camConfig.targetPitch;
            lightControls.forEach(({ slider, apply }, index) => {
                const value = d.lightValues?.[index];
                if (!d.lightPresetVersion && index < luzPadraoAnterior.length && value === luzPadraoAnterior[index]) return;
                if (Number.isFinite(value) && slider) {
                    slider.value = String(value);
                    apply();
                }
            });

            if (typeof d.qualityMode === 'string') {
                const mode = applyGraphicsQuality(d.qualityMode);
                if (qualityBtnLabel) qualityBtnLabel.textContent = mode.label;
            } else if (typeof d.isHighQuality === 'boolean') {
                const mode = applyGraphicsQuality(d.isHighQuality);
                if (qualityBtnLabel) qualityBtnLabel.textContent = mode.label;
            }
            if (typeof d.blurStrengthMultiplier === 'number' && camBlurSlider) {
                camConfig.blurStrengthMultiplier = d.blurStrengthMultiplier;
                camBlurSlider.value = String(d.blurStrengthMultiplier);
                camBlurSlider.dispatchEvent(new Event('input'));
            }
            if (typeof d.chromaStrengthMultiplier === 'number' && camChromaSlider) {
                camConfig.chromaStrengthMultiplier = d.chromaStrengthMultiplier;
                camChromaSlider.value = String(d.chromaStrengthMultiplier);
                camChromaSlider.dispatchEvent(new Event('input'));
            }
            if (typeof d.filterMode === 'number') setFilterModeUI(d.filterMode);
            if (typeof d.rotSmoothSpeed === 'number' && camRotSmoothSlider) {
                camConfig.rotSmoothSpeed = d.rotSmoothSpeed;
                camRotSmoothSlider.value = String(d.rotSmoothSpeed);
                camRotSmoothSlider.dispatchEvent(new Event('input'));
            }
            if (typeof d.followSmoothSpeed === 'number' && camLagSlider) {
                camConfig.followSmoothSpeed = d.followSmoothSpeed;
                camLagSlider.value = String(d.followSmoothSpeed);
                camLagSlider.dispatchEvent(new Event('input'));
            }
            if (typeof d.curveAutoAlignStrength === 'number' && camCurveSlider) {
                camConfig.curveAutoAlignStrength = d.curveAutoAlignStrength;
                camCurveSlider.value = String(d.curveAutoAlignStrength);
                camCurveSlider.dispatchEvent(new Event('input'));
            }
            if (typeof d.desiredDistance === 'number' && camDistSlider) {
                camConfig.desiredDistance = d.desiredDistance;
                camDistSlider.value = String(d.desiredDistance);
                camDistSlider.dispatchEvent(new Event('input'));
            }
            if (typeof d.springRayEnabled === 'boolean' && toggleSpringRayBtn) {
                camConfig.springRayEnabled = d.springRayEnabled;
                toggleSpringRayBtn.textContent = camConfig.springRayEnabled ? 'ATIVO' : 'DESATIVADO';
                toggleSpringRayBtn.className = camConfig.springRayEnabled
                    ? 'px-2.5 py-1 rounded-lg bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 text-[11px] font-semibold'
                    : 'px-2.5 py-1 rounded-lg bg-rose-500/25 border border-rose-400/40 text-rose-200 text-[11px] font-semibold';
            }
            if (typeof d.npcViewDistance === 'number' && npcRangeSlider) {
                npcState.viewDistance = d.npcViewDistance;
                npcRangeSlider.value = String(d.npcViewDistance);
                npcRangeSlider.dispatchEvent(new Event('input'));
            }
            if (typeof d.npcFovDegrees === 'number' && npcFovSlider) {
                npcState.fovDegrees = d.npcFovDegrees;
                npcFovSlider.value = String(d.npcFovDegrees);
                npcFovSlider.dispatchEvent(new Event('input'));
            }
            if (typeof d.npcRunSpeed === 'number' && npcSpeedSlider) {
                npcState.runSpeed = d.npcRunSpeed;
                npcState.moveSpeed = d.npcRunSpeed;
                npcSpeedSlider.value = String(d.npcRunSpeed);
                npcSpeedSlider.dispatchEvent(new Event('input'));
            }
            if (typeof d.npcShowCone === 'boolean' && toggleConeVisBtn) {
                npcState.showCone = d.npcShowCone;
                toggleConeVisBtn.textContent = npcState.showCone ? 'Cone no Chão: ON' : 'Cone no Chão: OFF';
            }
            if (typeof d.npcGaitMode === 'string') {
                npcState.gaitMode = d.npcGaitMode;
                gaitBtns.forEach(b => {
                    b.className =
                        b.getAttribute('data-gait') === d.npcGaitMode
                            ? 'npc-gait-btn py-1.5 rounded-xl bg-cyan-500/30 border border-cyan-400/60 text-white font-bold'
                            : 'npc-gait-btn py-1.5 rounded-xl bg-slate-800/70 border border-white/10 text-slate-300 font-medium';
                });
            }
            if (typeof d.hearingRadius === 'number' && hearingRangeSlider) {
                npcState.hearingRadius = d.hearingRadius;
                hearingRangeSlider.value = String(d.hearingRadius);
                hearingRangeSlider.dispatchEvent(new Event('input'));
            }
            if (typeof d.soundDistortionStrength === 'number' && soundWaveStrengthSlider) {
                npcState.soundDistortionStrength = d.soundDistortionStrength;
                soundWaveStrengthSlider.value = String(d.soundDistortionStrength);
                soundWaveStrengthSlider.dispatchEvent(new Event('input'));
            }
            if (typeof d.wallShadowEnabled === 'boolean' && toggleWallShadowBtn) {
                npcState.wallShadowEnabled = d.wallShadowEnabled;
                toggleWallShadowBtn.textContent = npcState.wallShadowEnabled
                    ? '👻 Sombra + Grade: ON'
                    : '👻 Sombra + Grade: OFF';
            }
            if (typeof d.lensFlareAtivo === 'boolean') clima.setLensFlare(d.lensFlareAtivo);
            if (Number.isFinite(d.intensidadeNoite) && nightIntensitySlider) {
                clima.setIntensidadeNoite(d.intensidadeNoite);
                nightIntensitySlider.value = String(Math.round(d.intensidadeNoite * 100));
            }
            if (Number.isFinite(d.dessaturacaoNoite) && nightDesatSlider) {
                clima.setDessaturacaoNoite(d.dessaturacaoNoite);
                nightDesatSlider.value = String(Math.round(d.dessaturacaoNoite * 100));
            }
            if (d.skyMode === 'dia' || d.skyMode === 'noite') clima.setModo(d.skyMode);
            if (typeof d.alleyDarkAtivo === 'boolean') escuridao.setAtivo(d.alleyDarkAtivo);
            if (Number.isFinite(d.alleyDarkForca) && alleyStrengthSlider) {
                escuridao.setForca(d.alleyDarkForca);
                alleyStrengthSlider.value = String(Math.round(d.alleyDarkForca * 100));
            }
            if (Number.isFinite(d.alleyDarkAlcance) && alleyRangeSlider) {
                escuridao.setAlcance(d.alleyDarkAlcance);
                alleyRangeSlider.value = String(d.alleyDarkAlcance);
            }
            if (typeof d.atmoPreset === 'string') {
                atmosfera.estado.preset = d.atmoPreset;
                atmosfera.sincronizarPaleta();
            }
            if (typeof d.atmoAtivo === 'boolean') atmosfera.estado.ativo = d.atmoAtivo;
            if (typeof d.atmoNevoaAtiva === 'boolean') atmosfera.estado.nevoaAtiva = d.atmoNevoaAtiva;
            if (Number.isFinite(d.atmoNevoaForca)) atmosfera.estado.nevoaForca = d.atmoNevoaForca;
            if (typeof d.atmoGradingAtivo === 'boolean') atmosfera.estado.gradingAtivo = d.atmoGradingAtivo;
            if (Number.isFinite(d.atmoGradingForca)) atmosfera.estado.gradingForca = d.atmoGradingForca;
            if (typeof d.atmoPoeiraAtiva === 'boolean') atmosfera.estado.poeiraAtiva = d.atmoPoeiraAtiva;
            if (Number.isFinite(d.atmoPoeiraForca)) atmosfera.estado.poeiraForca = d.atmoPoeiraForca;
            if (typeof d.atmoLuzDouradaAtiva === 'boolean') atmosfera.estado.luzDouradaAtiva = d.atmoLuzDouradaAtiva;
            if (Number.isFinite(d.atmoSolQuenteForca)) atmosfera.estado.solQuenteForca = d.atmoSolQuenteForca;
            if (Number.isFinite(d.atmoReflexoVidroForca)) atmosfera.estado.reflexoVidroForca = d.atmoReflexoVidroForca;
            if (typeof d.atmoCorReflexoVidro === 'string') atmosfera.estado.corReflexoVidro = d.atmoCorReflexoVidro;
            if (Number.isFinite(d.atmoBrilhoRuaForca)) atmosfera.estado.brilhoRuaForca = d.atmoBrilhoRuaForca;
            if (typeof d.atmoGodRaysAtivo === 'boolean') atmosfera.estado.godRaysAtivo = d.atmoGodRaysAtivo;
            if (Number.isFinite(d.atmoGodRaysForca)) atmosfera.estado.godRaysForca = d.atmoGodRaysForca;
            if (Number.isFinite(d.atmoGodRaysAlcance)) atmosfera.estado.godRaysAlcance = d.atmoGodRaysAlcance;
            if (Number.isFinite(d.atmoGodRaysDensidade)) atmosfera.estado.godRaysDensidade = d.atmoGodRaysDensidade;
            if (typeof d.atmoGodRaysQualidade === 'string') atmosfera.estado.godRaysQualidade = d.atmoGodRaysQualidade;
            if (typeof d.ventoAtivo === 'boolean') vento.estado.ativo = d.ventoAtivo;
            if (Number.isFinite(d.ventoForca)) vento.estado.forca = d.ventoForca;
            if (Number.isFinite(d.bolhaSecundariaRaio)) {
                bolhaSecundaria.raio = Math.max(8, Math.min(36, d.bolhaSecundariaRaio));
            }
            atualizarUIClima();
            atualizarUIAtmosfera();
        } catch (err) {
            console.warn('Falha ao restaurar cache de configurações:', err);
        } finally {
            carregandoCache = false;
        }
    }

    on(window, 'pagehide', saveSettingsToCache);
    on(window, 'beforeunload', saveSettingsToCache);

    [
        alturaPuloSlider,
        camBlurSlider,
        camChromaSlider,
        camRotSmoothSlider,
        camLagSlider,
        camCurveSlider,
        camDistSlider,
        camLensSlider,
        camTiltSlider,
        npcRangeSlider,
        npcFovSlider,
        npcSpeedSlider,
        hearingRangeSlider,
        soundWaveStrengthSlider,
        nightIntensitySlider,
        nightDesatSlider,
        alleyStrengthSlider,
        alleyRangeSlider,
        atmoFogSlider,
        atmoGradeSlider,
        atmoDustSlider,
        atmoSunSlider,
        atmoGlassSlider,
        atmoGlassColorInput,
        atmoRoadSlider,
        atmoGodRaysPowerSlider,
        atmoGodRaysDecaySlider,
        atmoGodRaysDensitySlider,
        windStrengthSlider,
        detailBubbleSlider,
    ].forEach(slider => {
        on(slider, 'input', saveSettingsToCache);
        on(slider, 'change', saveSettingsToCache);
    });

    [
        toggleQualityBtn,
        toggleDayShadowsBtn,
        toggleMotionBlurBtn,
        toggleSpringRayBtn,
        toggleConeVisBtn,
        toggleWallShadowBtn,
        skyModeDayBtn,
        skyModeNightBtn,
        toggleLensFlareBtn,
        toggleAlleyDarkBtn,
        toggleAtmoMasterBtn,
        toggleAtmoFogBtn,
        toggleAtmoGradeBtn,
        toggleAtmoDustBtn,
        toggleAtmoSunBtn,
        toggleGodRaysBtn,
        toggleWindBtn,
        ...godRaysQualBtns,
        ...atmoPresetBtns,
        ...filterButtons,
        ...gaitBtns,
    ].forEach(btn => {
        on(btn, 'click', saveSettingsToCache);
    });

    // Carrega imediatamente todas as 54 preferências salvas (modo gráfico, atmosfera, partículas, câmera, etc.)
    loadSettingsFromCache();

    return {
        bolhaSecundaria,
        atualizarUIAtmosfera,
        atualizarUIClima,
        saveSettingsToCache,
        loadSettingsFromCache,
        resetGameMatch,
        mostrarEventoTela,
        dispose: () => {
            window.clearTimeout(eventBannerHideTimer);
            window.clearTimeout(eventBannerCleanTimer);
            for (const fn of cleanups) fn();
        },
    };
}
