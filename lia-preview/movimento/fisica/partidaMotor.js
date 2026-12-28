/**
 * Motor Real de Vida, Visão, Captura & Fim de Partida — HIDEFALL (Bloco 2A).
 *
 * Regras oficiais aplicadas 100% fielmente a /regras:
 * - Visão normal do Caçador: até 2 quadras (44m), cone frontal (~110°), bloqueada APENAS por paredes de prédios
 *   (árvores e postes não protegem).
 * - Exceção Visão Raio-X: atravessa paredes de prédios, MAS apenas até 50% da distância normal (1 quadra = 22m).
 * - Invisibilidade: enquanto o Fugitivo está invisível, o Caçador não consegue vê-lo.
 * - Decaimento de Vida: -10%/s enquanto visto (10s até zerar).
 * - Regeneração: após 3s fora da visão, regenera +9%/s com brilho suave verde/dourado.
 * - Toque Direto (pique-pega): <= 1.35m do Caçador zera a vida na hora (captura instantânea).
 * - Encerramento: todos fugitivos capturados ('all_captured'), tempo esgotado ('time_up') ou encerrado ('host_ended').
 *   Envia payload compatível com Supabase (`matches` + `match_results`) via postMessage para os 2 Modais Sequenciais.
 */

export const REGRAS_VISAO_CAPTURA = {
    alcanceNormalMetros: 44,      // 2 quadras
    alcanceRaioXMetros: 22,       // 50% da visão normal (1 quadra) através de paredes
    cosMeioConeVisao: Math.cos((55 * Math.PI) / 180), // Cone frontal de 110°
    decaimentoPorSegundo: 10,     // -10%/s (10s até captura)
    tempoEscondidoRegenerar: 3.0, // 3s protegido para iniciar regeneração
    regeneracaoPorSegundo: 9,     // +9%/s
    distanciaToqueCaptura: 1.35,  // Toque direto = captura instantânea
};

// Teste 2D rápido (segmento vs AABB de prédios com altura >= 1.6m; árvores e postes não bloqueiam)
export function segmentoBloqueadoPorPredio(ax, az, bx, bz, obstaculos) {
    if (!obstaculos || !obstaculos.length) return false;
    const dx = bx - ax;
    const dz = bz - az;
    for (let i = 0; i < obstaculos.length; i++) {
        const b = obstaculos[i];
        if (!b || b.height < 1.6) continue;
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

/**
 * Avalia se um observador (Caçador) enxerga um alvo (Fugitivo) respeitando 100% das regras:
 * - Invisibilidade protege da visão
 * - Cone frontal de 110°
 * - Sem parede: até 44m (2 quadras)
 * - Com parede: só se Raio-X estiver ativo E dentro de 22m (50% da distância normal = 1 quadra)
 */
export function avaliarVisaoCacador(cacador, alvo, obstaculos) {
    if (!cacador || !alvo || alvo.capturado) {
        return { vendo: false, distancia: Infinity, atravesDeParede: false };
    }
    if (alvo.invisivel) {
        return { vendo: false, distancia: Infinity, atravesDeParede: false };
    }

    const dx = alvo.x - cacador.x;
    const dz = alvo.z - cacador.z;
    const dist = Math.hypot(dx, dz);

    // Proximidade extrema (toque direto) sempre detecta
    if (dist <= REGRAS_VISAO_CAPTURA.distanciaToqueCaptura) {
        return { vendo: true, distancia: dist, atravesDeParede: false, toque: true };
    }

    if (dist > REGRAS_VISAO_CAPTURA.alcanceNormalMetros) {
        return { vendo: false, distancia: dist, atravesDeParede: false };
    }

    // Cone de visão frontal (~110°)
    const fwdX = Math.sin(cacador.heading || 0);
    const fwdZ = Math.cos(cacador.heading || 0);
    const dot = (dx * fwdX + dz * fwdZ) / Math.max(0.0001, dist);
    if (dot < REGRAS_VISAO_CAPTURA.cosMeioConeVisao) {
        return { vendo: false, distancia: dist, atravesDeParede: false };
    }

    const bloqueado = segmentoBloqueadoPorPredio(cacador.x, cacador.z, alvo.x, alvo.z, obstaculos);
    if (!bloqueado) {
        return { vendo: true, distancia: dist, atravesDeParede: false, toque: false };
    }

    // Bloqueado por parede: só conta se o Caçador estiver com Visão Raio-X ligada E dentro de 50% (22m)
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
} = {}) {
    const participantes = new Map();
    let encerrada = false;
    let iniciadaEmMs = Date.now();
    let tempoDecorrido = 0;

    // Overlay leve de vinheta (vermelha ao ser visto / verde-dourada ao regenerar) + toast de captura
    const hudRoot = document.createElement('div');
    hudRoot.id = 'hfPartidaOverlay';
    hudRoot.innerHTML = `
        <style>
            #hfVisionVignette {
                position: fixed;
                inset: 0;
                z-index: 18;
                pointer-events: none;
                opacity: 0;
                transition: opacity 220ms ease;
            }
            #hfVisionVignette.visto {
                opacity: 1;
                box-shadow: inset 0 0 85px 22px rgba(239, 68, 68, 0.62);
                animation: hfPulseDanger 0.75s ease-in-out infinite;
            }
            #hfVisionVignette.regen {
                opacity: 1;
                box-shadow: inset 0 0 70px 14px rgba(52, 211, 153, 0.36);
            }
            @keyframes hfPulseDanger {
                0%, 100% { box-shadow: inset 0 0 75px 18px rgba(239, 68, 68, 0.48); }
                50% { box-shadow: inset 0 0 115px 30px rgba(239, 68, 68, 0.78); }
            }
            #hfMatchToast {
                position: fixed;
                top: 98px;
                left: 50%;
                transform: translateX(-50%) translateY(-8px);
                z-index: 46;
                pointer-events: none;
                opacity: 0;
                padding: 8px 18px;
                border-radius: 9999px;
                background: rgba(10, 15, 30, 0.90);
                border: 1.5px solid rgba(251, 191, 36, 0.65);
                color: #fff;
                font-family: 'Inter', system-ui, sans-serif;
                font-size: 12px;
                font-weight: 800;
                letter-spacing: 0.08em;
                text-transform: uppercase;
                transition: opacity 260ms ease, transform 260ms ease;
                white-space: nowrap;
            }
            #hfMatchToast.visivel {
                opacity: 1;
                transform: translateX(-50%) translateY(0);
            }
            #hfMatchCounterPill {
                position: fixed;
                top: max(12px, env(safe-area-inset-top));
                left: calc(50% + 92px);
                z-index: 26;
                display: inline-flex;
                align-items: center;
                gap: 6px;
                padding: 5px 11px;
                border-radius: 9999px;
                background: rgba(10, 15, 30, 0.84);
                border: 1px solid rgba(255, 255, 255, 0.16);
                color: #e2e8f0;
                font-family: 'Inter', system-ui, sans-serif;
                font-size: 11px;
                font-weight: 800;
                letter-spacing: 0.06em;
                pointer-events: none;
            }
            @media (max-width: 640px) {
                #hfMatchCounterPill {
                    top: max(46px, calc(env(safe-area-inset-top) + 34px));
                    left: 50%;
                    transform: translateX(-50%);
                    font-size: 10px;
                    padding: 3px 10px;
                }
            }
        </style>
        <div id="hfVisionVignette" aria-hidden="true"></div>
        <div id="hfMatchToast" aria-live="polite"></div>
        <div id="hfMatchCounterPill" aria-label="Status dos fugitivos">🏃 3/3 livres</div>
    `;
    document.body.appendChild(hudRoot);

    const vignetteEl = hudRoot.querySelector('#hfVisionVignette');
    const toastEl = hudRoot.querySelector('#hfMatchToast');
    const counterEl = hudRoot.querySelector('#hfMatchCounterPill');
    const lifeBarEl =
        document.getElementById('lifeBarFill') ||
        document.getElementById('hudHealthFill') ||
        document.getElementById('lifeFill');
    let timerToast = 0;

    function mostrarToast(texto, corBorda = 'rgba(251, 191, 36, 0.72)') {
        if (timerToast) clearTimeout(timerToast);
        toastEl.textContent = texto;
        toastEl.style.borderColor = corBorda;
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

    // Registra o jogador local imediatamente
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

    function sincronizarBarraVidaLocal(vida) {
        const pct = `${Math.max(0, Math.min(100, vida)).toFixed(1)}%`;
        const fill =
            lifeBarEl ||
            document.getElementById('lifeBarFill') ||
            document.getElementById('hudHealthFill') ||
            document.getElementById('lifeFill');
        if (fill) fill.style.width = pct;
    }

    function montarPayloadResultado(endReason) {
        const lista = Array.from(participantes.values());
        return {
            matchId: `match-${Date.now()}`,
            serverId: servidorId,
            startedAt: new Date(iniciadaEmMs).toISOString(),
            endedAt: new Date().toISOString(),
            durationSeconds: Math.round(tempoDecorrido),
            endReason, // 'time_up' | 'all_captured' | 'host_ended'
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

    function encerrar(endReason = 'host_ended') {
        if (encerrada) return null;
        encerrada = true;
        vignetteEl.classList.remove('visto', 'regen');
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

        const todos = Array.from(participantes.values());
        const cacador = todos.find(p => p.papel === 'cacador');
        const fugitivos = todos.filter(p => p.papel === 'fugitivo');
        if (!cacador || fugitivos.length === 0) return;

        let cacadorVendoAlguem = false;
        let vivosCount = 0;

        for (let i = 0; i < fugitivos.length; i++) {
            const fug = fugitivos[i];
            if (fug.capturado) {
                fug.sendoVisto = false;
                fug.regenerando = false;
                continue;
            }

            vivosCount++;
            fug.survivalSeconds += dt;

            const vis = avaliarVisaoCacador(cacador, fug, obstaculos);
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
                    fug.vida = 0;
                    fug.capturado = true;
                    fug.capturasSofridas += 1;
                    cacador.capturasFeitas += 1;
                    vivosCount--;
                    const motivo = vis.toque ? 'por toque direto!' : 'sob visão do Caçador!';
                    mostrarToast(`⚡ ${fug.nome} foi capturado ${motivo}`, 'rgba(248, 113, 113, 0.85)');
                    onJogadorCapturado?.(fug, cacador, Boolean(vis.toque));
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

        // Atualiza HUD do jogador local (barra de vida + vinheta de perigo/regeneração)
        const local = participantes.get('voce');
        if (local) {
            if (local.papel === 'fugitivo') {
                sincronizarBarraVidaLocal(local.vida);
                vignetteEl.classList.toggle('visto', local.sendoVisto && !local.capturado);
                vignetteEl.classList.toggle('regen', !local.sendoVisto && local.regenerando && !local.capturado);
            } else {
                sincronizarBarraVidaLocal(100);
                vignetteEl.classList.remove('visto', 'regen');
            }
        }

        const textoCounter = `🏃 ${vivosCount}/${fugitivos.length} livres`;
        if (textoCounter !== ultimoTextoCounter) {
            ultimoTextoCounter = textoCounter;
            counterEl.textContent = textoCounter;
        }

        // Encerramento automático quando TODOS os fugitivos forem capturados
        if (vivosCount === 0 && fugitivos.length > 0) {
            encerrar('all_captured');
        }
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

    return {
        registrarParticipante,
        atualizarEstadoParticipante,
        atualizar,
        encerrar,
        obterParticipante,
        obterTodos,
        destruir,
        get encerrada() { return encerrada; },
    };
}
