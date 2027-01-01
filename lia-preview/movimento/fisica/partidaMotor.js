/**
 * Motor Real de Vida, Visão, Captura, Limbo (10s) & Renascimento — HIDEFALL.
 *
 * Regras oficiais aplicadas 100% fielmente a /regras:
 * - Visão normal do Caçador: até 2 quadras (44m), cone frontal (~110°), bloqueada APENAS por paredes de prédios.
 * - Exceção Visão Raio-X: atravessa paredes de prédios, MAS apenas até 50% da distância normal (1 quadra = 22m).
 * - Invisibilidade & Proteção de Renascimento (3s): protegem da visão e do toque.
 * - Decaimento de Vida: -10%/s enquanto visto (10s até zerar).
 * - Regeneração: após 3s fora da visão, regenera +9%/s com brilho suave verde/dourado.
 * - Toque Direto (pique-pega): <= 1.35m do Caçador zera a vida na hora (captura instantânea).
 * - Captura -> Limbo (10s) -> Renascimento:
 *   - Ao ser capturado, soma +1 captura para o Caçador e +1 para o Fugitivo, dispara fumaça no local,
 *     exibe "VOCÊ FOI CAPTURADO!" com contagem regressiva de 10s (câmera espectador elevada),
 *     e ao zerar os 10s renasce com 100% de vida no ponto mais distante do Caçador com Torre ciana + 3s de proteção.
 * - A partida NÃO encerra cedo por capturas: é um jogo de ranking durante os 14 minutos (1 Dia + 1 Noite).
 */

export const REGRAS_VISAO_CAPTURA = {
    alcanceNormalMetros: 44,       // 2 quadras
    alcanceRaioXMetros: 22,        // 50% da visão normal (1 quadra) através de paredes
    cosMeioConeVisao: Math.cos((55 * Math.PI) / 180), // Cone frontal de 110°
    decaimentoPorSegundo: 10,      // -10%/s (10s até captura)
    tempoEscondidoRegenerar: 3.0,  // 3s protegido para iniciar regeneração
    regeneracaoPorSegundo: 9,      // +9%/s
    distanciaToqueCaptura: 0.92,   // Toque físico real = captura instantânea
    tempoLimboSegundos: 10.0,      // Penalização de 10s no limbo antes de renascer
    protecaoRespawnSegundos: 3.0,  // 3s de imunidade ao renascer na torre
};

// Teste 2D rápido (segmento vs AABB APENAS de prédios reais: largura/profundidade >= 4m e altura >= 3m; árvores, postes e bancos NUNCA bloqueiam!)
export function segmentoBloqueadoPorPredio(ax, az, bx, bz, obstaculos) {
    if (!obstaculos || !obstaculos.length) return false;
    const dx = bx - ax;
    const dz = bz - az;
    for (let i = 0; i < obstaculos.length; i++) {
        const b = obstaculos[i];
        if (!b || (!b.bloqueiaVisao && (b.height < 3.0 || b.w < 4.0 || b.d < 4.0))) continue;
        const minX = b.x - b.w * 0.5;
        const maxX = b.x + b.w * 0.5;
        const minZ = b.z - b.d * 0.5;
        const maxZ = b.z + b.d * 0.5;
        let tMin = 0;
        let tMax = 1;

        if (Math.abs(dx) < 1e-6) {
            if (ax < minX || ax > maxX) continue;
        } else {
            let t1 = (minX - ax) / dx;
            let t2 = (maxX - ax) / dx;
            if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
            tMin = Math.max(tMin, t1);
            tMax = Math.min(tMax, t2);
            if (tMin > tMax) continue;
        }

        if (Math.abs(dz) < 1e-6) {
            if (az < minZ || az > maxZ) continue;
        } else {
            let t1 = (minZ - az) / dz;
            let t2 = (maxZ - az) / dz;
            if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
            tMin = Math.max(tMin, t1);
            tMax = Math.min(tMax, t2);
            if (tMin > tMax) continue;
        }

        if (tMax >= 0 && tMin <= 1) return true;
    }
    return false;
}

export function avaliarVisaoCacador(cacador, alvo, obstaculos, fumacaBloqueiaVisao) {
    if (!cacador || !alvo || alvo.capturado || (alvo.protecaoRespawn || 0) > 0) {
        return { vendo: false, distancia: Infinity, atravesDeParede: false, toque: false };
    }
    if (alvo.invisivel) {
        return { vendo: false, distancia: Infinity, atravesDeParede: false, toque: false };
    }

    const dx = alvo.x - cacador.x;
    const dz = alvo.z - cacador.z;
    const dist = Math.hypot(dx, dz);

    if (dist <= REGRAS_VISAO_CAPTURA.distanciaToqueCaptura) {
        return { vendo: true, distancia: dist, atravesDeParede: false, toque: true };
    }

    if (dist > REGRAS_VISAO_CAPTURA.alcanceNormalMetros) {
        return { vendo: false, distancia: dist, atravesDeParede: false, toque: false };
    }

    const fwdX = Math.sin(cacador.heading || 0);
    const fwdZ = Math.cos(cacador.heading || 0);
    const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.0001, dist);
    if (dot < REGRAS_VISAO_CAPTURA.cosMeioConeVisao) {
        return { vendo: false, distancia: dist, atravesDeParede: false, toque: false };
    }

    if (fumacaBloqueiaVisao?.(cacador, alvo)) {
        return { vendo: false, distancia: dist, atravesDeParede: false, toque: false };
    }
    const bloqueado = segmentoBloqueadoPorPredio(cacador.x, cacador.z, alvo.x, alvo.z, obstaculos);
    if (!bloqueado) {
        return { vendo: true, distancia: dist, atravesDeParede: false, toque: false };
    }

    if (cacador.raioXAtivo && dist <= REGRAS_VISAO_CAPTURA.alcanceRaioXMetros) {
        return { vendo: true, distancia: dist, atravesDeParede: true, toque: false };
    }

    return { vendo: false, distancia: dist, atravesDeParede: true, toque: false };
}

export function criarMotorPartida({
    papelJogador = 'fugitivo',
    servidorId = 'srv-familia',
    obstaculos = [],
    onEncerrarPartida,
    onJogadorCapturado,
    onJogadorRenascer,
    fumacaBloqueiaVisao,
} = {}) {
    const participantes = new Map();
    let encerrada = false;
    let iniciadaEmMs = Date.now();
    let tempoDecorrido = 0;

    // Garante que nunca exista um overlay órfão de partida anterior preso na tela (corrige contador travado!)
    document.getElementById('hfPartidaOverlay')?.remove();

    // Overlay minimalista aprovado (vinheta + pílula compacta de Limbo com barra de progresso + crachá de papel)
    const ehCacadorLocal = papelJogador === 'cacador';
    const hudRoot = document.createElement('div');
    hudRoot.id = 'hfPartidaOverlay';
    hudRoot.innerHTML = `
        <style>
            /* Vinheta vermelha/verde/limbo migrada para o shader WebGL em posProcesso.ts (0% custo DOM/compositor no celular!) */
            #hfVisionVignette {
                display: none !important;
            }
            /* Feed discreto de terceiros no canto superior direito (ex.: LEO FOI CAPTURADO / MAYA RENASCEU) */
            #hfThirdPartyFeed {
                position: fixed;
                top: max(68px, calc(env(safe-area-inset-top) + 64px));
                right: max(14px, env(safe-area-inset-right));
                z-index: 32;
                pointer-events: none;
                display: flex;
                flex-direction: column;
                align-items: flex-end;
                gap: 6px;
                font-family: 'Inter', system-ui, sans-serif;
            }
            .hf-feed-chip {
                display: inline-flex;
                align-items: center;
                gap: 8px;
                padding: 5px 12px 5px 10px;
                border-radius: 10px;
                background: rgba(10, 16, 32, 0.86);
                border: 1px solid rgba(255, 255, 255, 0.14);
                box-shadow: 0 6px 18px rgba(0, 0, 0, 0.42);
                font-size: 10px;
                font-weight: 800;
                letter-spacing: 0.1em;
                text-transform: uppercase;
                color: #f8fafc;
                white-space: nowrap;
                opacity: 0;
                transform: translateX(12px);
                transition: opacity 220ms ease, transform 220ms ease;
            }
            .hf-feed-chip.visivel {
                opacity: 1;
                transform: translateX(0);
            }
            .hf-feed-bar {
                width: 2.5px;
                height: 13px;
                border-radius: 9999px;
                flex-shrink: 0;
            }
            .hf-feed-chip.captura .hf-feed-bar { background: #f43f5e; box-shadow: 0 0 8px rgba(244,63,94,0.8); }
            .hf-feed-chip.captura .hf-feed-acao { color: #fb7185; }
            .hf-feed-chip.respawn .hf-feed-bar { background: #38bdf8; box-shadow: 0 0 8px rgba(56,189,248,0.8); }
            .hf-feed-chip.respawn .hf-feed-acao { color: #7dd3fc; }
            /* Pílula compacta aprovada: CAPTURADO · RENASCENDO EM Xs + barra fina embaixo */
            #hfLimboBanner {
                position: fixed;
                bottom: max(20px, env(safe-area-inset-bottom));
                left: 50%;
                transform: translateX(-50%) translateY(8px);
                z-index: 48;
                pointer-events: none;
                opacity: 0;
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 5px;
                padding: 8px 20px 7px;
                border-radius: 9999px;
                background: rgba(10, 15, 30, 0.90);
                border: 1px solid rgba(244, 63, 94, 0.65);
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.55);
                font-family: 'Inter', system-ui, sans-serif;
                white-space: nowrap;
                transition: opacity 220ms ease, transform 220ms ease;
            }
            #hfLimboBanner.visivel {
                opacity: 1;
                transform: translateX(-50%) translateY(0);
            }
            #hfLimboLine {
                display: inline-flex;
                align-items: center;
                gap: 7px;
                font-size: 12px;
                font-weight: 900;
                letter-spacing: 0.1em;
                text-transform: uppercase;
            }
            #hfLimboTitle { color: #fb7185; }
            #hfLimboSub { color: #f8fafc; font-variant-numeric: tabular-nums; }
            #hfLimboTime { color: #fbbf24; }
            #hfLimboTrack {
                width: 170px;
                height: 2.5px;
                border-radius: 9999px;
                background: rgba(255, 255, 255, 0.12);
                overflow: hidden;
            }
            #hfLimboProgress {
                height: 100%;
                width: 100%;
                border-radius: 9999px;
                background: linear-gradient(90deg, #f43f5e 0%, #fbbf24 100%);
                transition: width 120ms linear;
            }
            #hfMatchToast {
                position: fixed;
                top: max(24dvh, calc(env(safe-area-inset-top) + 92px));
                left: 50%;
                transform: translateX(-50%) translateY(-6px);
                z-index: 46;
                pointer-events: none;
                opacity: 0;
                padding: 6px 20px;
                background: linear-gradient(90deg, rgba(10,16,32,0) 0%, rgba(10,16,32,0.88) 18%, rgba(10,16,32,0.88) 82%, rgba(10,16,32,0) 100%);
                color: #f8fafc;
                font-family: 'Inter', system-ui, sans-serif;
                font-size: clamp(10px, 1.9vw, 12px);
                font-weight: 900;
                letter-spacing: 0.11em;
                text-transform: uppercase;
                transition: opacity 220ms ease, transform 220ms ease;
                white-space: nowrap;
                --hf-toast-line: rgba(251, 191, 36, 0.72);
            }
            #hfMatchToast::before,
            #hfMatchToast::after {
                content: '';
                position: absolute;
                left: 0;
                right: 0;
                height: 1px;
                background: linear-gradient(90deg, rgba(0,0,0,0) 0%, var(--hf-toast-line) 20%, var(--hf-toast-line) 80%, rgba(0,0,0,0) 100%);
            }
            #hfMatchToast::before { top: 0; }
            #hfMatchToast::after { bottom: 0; }
            #hfMatchToast.visivel {
                opacity: 1;
                transform: translateX(-50%) translateY(0);
            }
            #hfMatchCounterPill {
                position: fixed;
                top: max(42px, calc(env(safe-area-inset-top) + 34px));
                left: 50%;
                transform: translateX(-50%);
                z-index: 25;
                display: inline-flex;
                align-items: center;
                gap: 6px;
                padding: 2px 10px;
                border-radius: 9999px;
                background: rgba(10, 15, 30, 0.72);
                border: 1px solid rgba(255, 255, 255, 0.12);
                color: #cbd5e1;
                font-family: 'Inter', system-ui, sans-serif;
                font-size: 9px;
                font-weight: 800;
                letter-spacing: 0.1em;
                text-transform: uppercase;
                white-space: nowrap;
                pointer-events: none;
            }
        </style>
        <div id="hfVisionVignette" aria-hidden="true"></div>
        <div id="hfThirdPartyFeed" aria-live="polite" aria-label="Eventos de outros jogadores"></div>
        <div id="hfLimboBanner" role="alert" aria-live="assertive">
            <div id="hfLimboLine">
                <span id="hfLimboTitle">CAPTURADO</span>
                <span style="color:rgba(255,255,255,0.4);">·</span>
                <span id="hfLimboSub">RENASCENDO EM <span id="hfLimboTime">10s</span></span>
            </div>
            <div id="hfLimboTrack"><div id="hfLimboProgress"></div></div>
        </div>
        <div id="hfMatchToast" aria-live="polite"></div>
        <div id="hfMatchCounterPill" aria-label="Placar pessoal de capturas">${
            papelJogador === 'cacador' ? 'CAPTURAS: 0' : 'CAPTURADO: 0 · VISTO: 0s'
        }</div>
    `;
    document.body.appendChild(hudRoot);

    const vignetteEl = hudRoot.querySelector('#hfVisionVignette');
    const thirdPartyFeedEl = hudRoot.querySelector('#hfThirdPartyFeed');
    const limboBannerEl = hudRoot.querySelector('#hfLimboBanner');
    const limboTimeEl = hudRoot.querySelector('#hfLimboTime');
    const limboProgressEl = hudRoot.querySelector('#hfLimboProgress');
    const toastEl = hudRoot.querySelector('#hfMatchToast');
    const counterEl = hudRoot.querySelector('#hfMatchCounterPill');
    const lifeBarEl =
        document.getElementById('lifeBarFill') ||
        document.getElementById('hudHealthFill') ||
        document.getElementById('lifeFill');
    let timerToast = 0;
    let ultimoSegLimbo = -1;

    function mostrarToast(texto, corBorda = 'rgba(251, 191, 36, 0.72)') {
        if (typeof window.__hidefallBannerCentral === 'function') {
            window.__hidefallBannerCentral({
                titulo: texto,
                corTexto: '#f8fafc',
                corLinha: corBorda,
                duracaoMs: 2800,
            });
            return;
        }
        if (timerToast) clearTimeout(timerToast);
        toastEl.textContent = texto;
        toastEl.style.setProperty('--hf-toast-line', corBorda);
        toastEl.classList.add('visivel');
        timerToast = setTimeout(() => toastEl.classList.remove('visivel'), 2800);
    }

    function registrarParticipante({ id, nome, papel, ehLocal = false }) {
        participantes.set(id, {
            id,
            nome,
            papel, // 'cacador' | 'fugitivo'
            ehLocal,
            vida: 100,
            capturado: false,
            tempoLimbo: 0,
            protecaoRespawn: 0,
            capturasSofridas: 0,
            capturasFeitas: 0,
            secondsSpotted: 0,
            survivalSeconds: 0,
            hunterSpottingSeconds: 0,
            tempoEscondido: 0,
            sendoVisto: false,
            regenerando: false,
            completionStatus: 'completed',
            x: 0,
            z: 0,
            heading: 0,
            invisivel: false,
            raioXAtivo: false,
        });
    }

    registrarParticipante({
        id: 'voce',
        nome: 'VOCÊ',
        papel: papelJogador,
        ehLocal: true,
    });

    function atualizarEstadoParticipante(id, dados) {
        const p = participantes.get(id);
        if (!p) return;
        if (typeof dados.x === 'number') p.x = dados.x;
        if (typeof dados.z === 'number') p.z = dados.z;
        if (typeof dados.heading === 'number') p.heading = dados.heading;
        if (typeof dados.invisivel === 'boolean') p.invisivel = dados.invisivel;
        if (typeof dados.raioXAtivo === 'boolean') p.raioXAtivo = dados.raioXAtivo;
    }

    let ultimaVidaPct = -1;
    function sincronizarBarraVidaLocal(vida) {
        const clamped = Math.max(0, Math.min(100, vida));
        const quantized = Math.round(clamped * 2); // passo de 0.5% (evita mutação DOM inútil todo frame)
        if (quantized === ultimaVidaPct) return;
        ultimaVidaPct = quantized;
        const fill =
            lifeBarEl ||
            document.getElementById('lifeBarFill') ||
            document.getElementById('hudHealthFill') ||
            document.getElementById('lifeFill');
        if (fill) {
            fill.style.width = '100%';
            fill.style.transformOrigin = 'left center';
            fill.style.transform = `scaleX(${(clamped / 100).toFixed(3)})`;
        }
    }

    function pushEventoTerceiro(nome, acaoTexto, tipo = 'captura') {
        if (!thirdPartyFeedEl) return;
        const chip = document.createElement('div');
        chip.className = `hf-feed-chip ${tipo}`;
        chip.innerHTML = `<span class="hf-feed-bar" aria-hidden="true"></span><span>${nome} <span class="hf-feed-acao">${acaoTexto}</span></span>`;
        thirdPartyFeedEl.prepend(chip);
        // Mantém no máximo 3 chips empilhados no canto superior direito
        while (thirdPartyFeedEl.children.length > 3) {
            thirdPartyFeedEl.lastElementChild?.remove();
        }
        requestAnimationFrame(() => chip.classList.add('visivel'));
        setTimeout(() => {
            chip.classList.remove('visivel');
            setTimeout(() => chip.remove(), 260);
        }, 3800);
    }

    const matchIdPartida = `match-${iniciadaEmMs}`;
    let ultimoMinutoCheckpoint = 0;

    function aplicarCaptura(fug, cacador, porToque) {
        fug.vida = 0;
        fug.capturado = true;
        fug.sendoVisto = false;
        fug.regenerando = false;
        fug.tempoLimbo = REGRAS_VISAO_CAPTURA.tempoLimboSegundos;
        fug.capturasSofridas += 1;
        if (cacador) cacador.capturasFeitas += 1;
        if (!fug.ehLocal) {
            pushEventoTerceiro(fug.nome, 'FOI CAPTURADO', 'captura');
        }
        // Persistência imediata por evento crítico (pronto para Supabase `match_events` + `match_results`)
        try {
            window.parent?.postMessage({
                tipo: 'hidefall:evento_captura',
                evento: {
                    matchId: matchIdPartida,
                    serverId: servidorId,
                    hunterId: cacador?.id || 'cacador',
                    hunterName: cacador?.nome || 'CAÇADOR',
                    fugitiveId: fug.id,
                    fugitiveName: fug.nome,
                    porToque: Boolean(porToque),
                    hunterCapturesTotal: cacador?.capturasFeitas ?? 1,
                    fugitiveDeathsTotal: fug.capturasSofridas,
                    fugitiveSecondsSpotted: Number(fug.secondsSpotted.toFixed(1)),
                    recordedAt: new Date().toISOString(),
                },
            }, '*');
        } catch {
            // Modo standalone fora de iframe
        }
        onJogadorCapturado?.(fug, cacador, porToque);
    }

    function montarPayloadResultado(endReason) {
        const lista = Array.from(participantes.values());
        return {
            matchId: matchIdPartida,
            serverId: servidorId,
            startedAt: new Date(iniciadaEmMs).toISOString(),
            endedAt: new Date().toISOString(),
            durationSeconds: Math.round(tempoDecorrido),
            endReason, // 'time_up' | 'host_ended'
            results: lista.map(p => ({
                userId: p.id,
                displayName: p.nome,
                role: p.papel,
                capturesCount: p.papel === 'cacador' ? p.capturasFeitas : p.capturasSofridas,
                secondsSpotted: Number(p.secondsSpotted.toFixed(1)),
                survivalSeconds: Number(p.survivalSeconds.toFixed(1)),
                hunterSpottingSeconds: Number(p.hunterSpottingSeconds.toFixed(1)),
                completionStatus: p.completionStatus,
                isLocal: p.ehLocal,
            })),
        };
    }

    function emitirCheckpointMinuto(minutoAtual) {
        const lista = Array.from(participantes.values());
        try {
            window.parent?.postMessage({
                tipo: 'hidefall:checkpoint_partida',
                checkpoint: {
                    matchId: matchIdPartida,
                    serverId: servidorId,
                    minute: minutoAtual,
                    updatedAt: new Date().toISOString(),
                    results: lista.map(p => ({
                        userId: p.id,
                        displayName: p.nome,
                        role: p.papel,
                        capturesCount: p.papel === 'cacador' ? p.capturasFeitas : p.capturasSofridas,
                        secondsSpotted: Number(p.secondsSpotted.toFixed(1)),
                        survivalSeconds: Number(p.survivalSeconds.toFixed(1)),
                        hunterSpottingSeconds: Number(p.hunterSpottingSeconds.toFixed(1)),
                        completionStatus: p.completionStatus,
                    })),
                },
            }, '*');
        } catch {
            // Modo standalone fora de iframe
        }
    }

    function encerrar(endReason = 'host_ended') {
        if (encerrada) return null;
        encerrada = true;
        vignetteEl.classList.remove('visto', 'regen', 'limbo');
        limboBannerEl.classList.remove('visivel');
        const payload = montarPayloadResultado(endReason);
        try {
            window.parent?.postMessage({ tipo: 'hidefall:fim_partida', resultado: payload }, '*');
        } catch {
            // Modo standalone fora de iframe
        }
        onEncerrarPartida?.(payload);
        return payload;
    }

    let ultimoTextoCounter = '';

    function atualizar(dt) {
        if (encerrada || dt <= 0) return;
        tempoDecorrido += dt;

        // Checkpoint periódico automático a cada 60 segundos (pré-preparado para Supabase `match_results` upsert)
        const minutoAtual = Math.floor(tempoDecorrido / 60);
        if (minutoAtual > ultimoMinutoCheckpoint) {
            ultimoMinutoCheckpoint = minutoAtual;
            emitirCheckpointMinuto(minutoAtual);
        }

        const todos = Array.from(participantes.values());
        const cacador = todos.find(p => p.papel === 'cacador');
        const fugitivos = todos.filter(p => p.papel === 'fugitivo');
        if (!cacador || fugitivos.length === 0) return;

        let cacadorVendoAlguem = false;
        let vivosCount = 0;

        for (let i = 0; i < fugitivos.length; i++) {
            const fug = fugitivos[i];

            if (fug.protecaoRespawn > 0) {
                fug.protecaoRespawn = Math.max(0, fug.protecaoRespawn - dt);
            }

            // Ciclo de 10s no Limbo -> Renascimento longe do Caçador com Torre ciana + 3s proteção!
            if (fug.capturado) {
                fug.sendoVisto = false;
                fug.regenerando = false;
                fug.tempoLimbo -= dt;
                if (fug.tempoLimbo <= 0) {
                    fug.capturado = false;
                    fug.tempoLimbo = 0;
                    fug.vida = 100;
                    fug.tempoEscondido = 0;
                    fug.protecaoRespawn = REGRAS_VISAO_CAPTURA.protecaoRespawnSegundos;
                    vivosCount++;
                    onJogadorRenascer?.(fug, cacador);
                    if (fug.ehLocal) {
                        mostrarToast('VOCÊ RENASCEU LONGE DO CAÇADOR', 'rgba(56, 189, 248, 0.75)');
                    } else {
                        pushEventoTerceiro(fug.nome, 'RENASCEU', 'respawn');
                    }
                }
                continue;
            }

            vivosCount++;
            fug.survivalSeconds += dt;

            const vis = avaliarVisaoCacador(cacador, fug, obstaculos, fumacaBloqueiaVisao);
            if (vis.vendo) {
                cacadorVendoAlguem = true;
                fug.sendoVisto = true;
                fug.regenerando = false;
                fug.tempoEscondido = 0;
                fug.secondsSpotted += dt;

                if (vis.toque) {
                    fug.vida = 0;
                } else {
                    fug.vida = Math.max(0, fug.vida - REGRAS_VISAO_CAPTURA.decaimentoPorSegundo * dt);
                }

                if (fug.vida <= 0.01) {
                    vivosCount--;
                    aplicarCaptura(fug, cacador, Boolean(vis.toque));
                }
            } else {
                fug.sendoVisto = false;
                if (fug.vida < 100) {
                    fug.tempoEscondido += dt;
                    if (fug.tempoEscondido >= REGRAS_VISAO_CAPTURA.tempoEscondidoRegenerar) {
                        fug.regenerando = true;
                        fug.vida = Math.min(100, fug.vida + REGRAS_VISAO_CAPTURA.regeneracaoPorSegundo * dt);
                    } else {
                        fug.regenerando = false;
                    }
                } else {
                    fug.tempoEscondido = 0;
                    fug.regenerando = false;
                }
            }
        }

        if (cacadorVendoAlguem) {
            cacador.hunterSpottingSeconds += dt;
        }

        // Atualiza HUD do jogador local (barra de vida + vinheta + pílula compacta de 10s no Limbo)
        const local = participantes.get('voce');
        if (local) {
            if (local.papel === 'fugitivo') {
                sincronizarBarraVidaLocal(local.vida);
                const noLimbo = Boolean(local.capturado);
                vignetteEl.classList.toggle('limbo', noLimbo);
                vignetteEl.classList.toggle('visto', !noLimbo && local.sendoVisto);
                vignetteEl.classList.toggle('regen', !noLimbo && !local.sendoVisto && local.regenerando);
                limboBannerEl.classList.toggle('visivel', noLimbo);
                limboBannerEl.style.display = noLimbo ? 'flex' : 'none';
                if (noLimbo) {
                    const seg = Math.max(1, Math.ceil(local.tempoLimbo));
                    if (seg !== ultimoSegLimbo) {
                        ultimoSegLimbo = seg;
                        limboTimeEl.textContent = `${seg}s`;
                    }
                    const pctLimbo = Math.max(0, Math.min(100, (local.tempoLimbo / REGRAS_VISAO_CAPTURA.tempoLimboSegundos) * 100));
                    limboProgressEl.style.width = `${pctLimbo.toFixed(1)}%`;
                } else {
                    ultimoSegLimbo = -1;
                }
            } else {
                sincronizarBarraVidaLocal(100);
                vignetteEl.classList.remove('visto', 'regen', 'limbo');
                limboBannerEl.classList.remove('visivel');
                limboBannerEl.style.display = 'none';
            }
        }

        const textoCounter =
            papelJogador === 'cacador'
                ? `CAPTURAS: ${cacador.capturasFeitas}`
                : `CAPTURADO: ${local?.capturasSofridas ?? 0} · VISTO: ${Math.floor(local?.secondsSpotted ?? 0)}s`;
        if (textoCounter !== ultimoTextoCounter) {
            ultimoTextoCounter = textoCounter;
            counterEl.textContent = textoCounter;
        }
    }

    function estaNoLimboLocal() {
        const local = participantes.get('voce');
        return Boolean(local && local.capturado);
    }

    function obterParticipante(id) {
        return participantes.get(id) || null;
    }

    function obterTodos() {
        return Array.from(participantes.values());
    }

    function destruir() {
        if (timerToast) clearTimeout(timerToast);
        hudRoot.remove();
    }

    function capturarPorClone(fugitivoId) {
        if (encerrada) return false;
        const fug = participantes.get(fugitivoId);
        if (!fug || fug.papel !== 'fugitivo' || fug.capturado) return false;
        const cacador = Array.from(participantes.values()).find(p => p.papel === 'cacador') || null;
        if (!cacador) return false;
        aplicarCaptura(fug, cacador, true);
        return true;
    }

    return {
        registrarParticipante,
        atualizarEstadoParticipante,
        atualizar,
        encerrar,
        estaNoLimboLocal,
        obterParticipante,
        obterTodos,
        capturarPorClone,
        destruir,
        get encerrada() { return encerrada; },
    };
}
