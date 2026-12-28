/**
 * Sistema Modular de Poderes, Itens Coletáveis (Cards ? + Água) e HUD de 3 Arcos — HIDEFALL.
 *
 * Poderes iniciais (todos com duração padrão de 10s e 3 cargas):
 * - adrenalina     (⚡ +40% velocidade por 10s corridos)
 * - invisibilidade (👻 transição 1.5s: Predador translúcido p/ si, 100% invisível p/ outros; sombra some; poeira/folhas ficam)
 * - raio_x         (👁️ lente central "Visão Superman" atravessando prédios próximos sem bugar bots)
 */

export const CATALOGO_PODERES = {
    adrenalina: {
        id: 'adrenalina',
        nome: 'Adrenalina',
        icone: '⚡',
        cor: '#f59e0b',
        brilho: 'rgba(245, 158, 11, 0.65)',
        duracaoSegundos: 10,
        cargasMaximas: 3,
    },
    invisibilidade: {
        id: 'invisibilidade',
        nome: 'Invisibilidade',
        icone: '👻',
        cor: '#38bdf8',
        brilho: 'rgba(56, 189, 248, 0.65)',
        duracaoSegundos: 10,
        cargasMaximas: 3,
        tempoTransicaoSegundos: 1.5,
    },
    raio_x: {
        id: 'raio_x',
        nome: 'Visão Raio-X',
        icone: '👁️',
        cor: '#a78bfa',
        brilho: 'rgba(167, 139, 250, 0.65)',
        duracaoSegundos: 10,
        cargasMaximas: 3,
    },
};

const LISTA_IDS = Object.keys(CATALOGO_PODERES);

function criarTexturaCardMisterio(scene) {
    const tex = new BABYLON.DynamicTexture('cardMisterioTex', { width: 128, height: 128 }, scene, false);
    const ctx = tex.getContext();
    const grad = ctx.createLinearGradient(0, 0, 128, 128);
    grad.addColorStop(0, '#5b21b6');
    grad.addColorStop(0.5, '#7c3aed');
    grad.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    // Moldura dourada
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 112, 112);

    // Interrogação luminosa
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 74px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#fde68a';
    ctx.shadowBlur = 14;
    ctx.fillText('?', 64, 68);
    tex.update(false);
    return tex;
}

export function criarSistemaPoderes(scene, {
    encontrarPontoNaRua,
    spawnPos,
    malhasJogador,
    sombras,
    malhasPredios = [],
    onColetarAgua,
}) {
    const estado = {
        poderId: null,
        cargasRestantes: 0,
        cargasMaximas: 3,
        ativo: false,
        tempoRestante: 0,
        duracaoAtual: 10,
        ultimoPoderSorteado: null,
        historicoRoleta: [],
        progressoInvisibilidade: 0, // 0..1 em 1.5s
        raioXAtivo: false,
        multiplicadorVelocidade: 1,
        aguaGotas: 3,
    };

    // --- 1. HUD DO BOTÃO CIRCULAR COM 3 ARCOS + LENTE RAIO-X + GOTAS DE ÁGUA ---
    const hudRoot = document.createElement('div');
    hudRoot.id = 'hidefallPowerHud';
    hudRoot.innerHTML = `
        <style>
            #hfPowerBtnWrap {
                position: fixed;
                right: max(18px, env(safe-area-inset-right));
                bottom: max(116px, calc(env(safe-area-inset-bottom) + 106px));
                z-index: 25;
                width: 78px;
                height: 78px;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            #hfPowerBtn {
                position: relative;
                width: 60px;
                height: 60px;
                border-radius: 9999px;
                border: 1.5px solid rgba(255,255,255,0.28);
                background: rgba(12, 18, 34, 0.72);
                backdrop-filter: blur(10px);
                -webkit-backdrop-filter: blur(10px);
                color: #fff;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                box-shadow: 0 8px 24px rgba(0,0,0,0.45);
                transition: transform 120ms ease, box-shadow 200ms ease, border-color 200ms ease;
            }
            #hfPowerBtn:active { transform: scale(0.92); }
            #hfPowerBtn.ativo { animation: hfPulsoAtivo 1.1s ease-in-out infinite; }
            #hfPowerBtn.vazio { opacity: 0.55; cursor: default; }
            #hfPowerSvg {
                position: absolute;
                inset: 0;
                width: 78px;
                height: 78px;
                pointer-events: none;
                transform: rotate(-90deg);
            }
            #hfPowerIcon { font-size: 22px; line-height: 1; }
            #hfPowerTimer { font-size: 10px; font-weight: 800; letter-spacing: 0.04em; margin-top: 2px; color: #fde68a; }
            #hfPowerFly {
                position: fixed;
                right: 50%;
                top: 42%;
                transform: translate(50%, -50%) scale(1);
                z-index: 45;
                pointer-events: none;
                opacity: 0;
                padding: 12px 22px;
                border-radius: 20px;
                background: rgba(15, 23, 42, 0.88);
                border: 2px solid #fde68a;
                box-shadow: 0 0 34px rgba(251, 191, 36, 0.55);
                color: #fff;
                text-align: center;
                transition: all 0.72s cubic-bezier(0.22, 1, 0.36, 1);
            }
            #hfXrayLens {
                position: fixed;
                top: 50%;
                left: 50%;
                width: min(56vh, 340px);
                height: min(56vh, 340px);
                transform: translate(-50%, -50%) scale(0.86);
                border-radius: 9999px;
                border: 1.5px dashed rgba(167, 139, 250, 0.65);
                box-shadow: 0 0 36px rgba(139, 92, 246, 0.25), inset 0 0 32px rgba(56, 189, 248, 0.16);
                pointer-events: none;
                opacity: 0;
                z-index: 12;
                transition: opacity 0.28s ease, transform 0.28s ease;
            }
            #hfSpeedAura {
                position: fixed;
                inset: 0;
                pointer-events: none;
                z-index: 11;
                opacity: 0;
                box-shadow: inset 0 0 70px rgba(245, 158, 11, 0.45);
                transition: opacity 0.3s ease;
            }
            #hfWaterDrops {
                position: fixed;
                left: 16px;
                top: 66px;
                z-index: 20;
                display: flex;
                gap: 6px;
                pointer-events: none;
            }
            .hf-drop {
                width: 14px;
                height: 14px;
                border-radius: 50% 50% 50% 0;
                transform: rotate(-45deg);
                background: rgba(56, 189, 248, 0.22);
                border: 1.5px solid rgba(125, 211, 252, 0.45);
                transition: background 0.25s ease, box-shadow 0.25s ease;
            }
            .hf-drop.cheia {
                background: linear-gradient(135deg, #bae6fd, #0ea5e9);
                border-color: #e0f2fe;
                box-shadow: 0 0 10px rgba(56, 189, 248, 0.75);
            }
            @keyframes hfPulsoAtivo {
                0%, 100% { transform: scale(1); }
                50% { transform: scale(1.06); }
            }
        </style>

        <div id="hfWaterDrops" aria-label="Hidratação">
            <span class="hf-drop cheia" data-drop="1"></span>
            <span class="hf-drop cheia" data-drop="2"></span>
            <span class="hf-drop cheia" data-drop="3"></span>
        </div>

        <div id="hfXrayLens" aria-hidden="true"></div>
        <div id="hfSpeedAura" aria-hidden="true"></div>
        <div id="hfPowerFly" aria-hidden="true"></div>

        <div id="hfPowerBtnWrap">
            <svg id="hfPowerSvg" viewBox="0 0 78 78" aria-hidden="true">
                <!-- 3 arcos de fundo (apagados) -->
                <circle class="hf-arc-bg" cx="39" cy="39" r="35" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="4" stroke-linecap="round" />
                <circle class="hf-arc-bg" cx="39" cy="39" r="35" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="4" stroke-linecap="round" />
                <circle class="hf-arc-bg" cx="39" cy="39" r="35" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="4" stroke-linecap="round" />
                <!-- 3 arcos ativos (cargas 1, 2 e 3) -->
                <circle id="hfArc0" cx="39" cy="39" r="35" fill="none" stroke="#fde68a" stroke-width="4.5" stroke-linecap="round" />
                <circle id="hfArc1" cx="39" cy="39" r="35" fill="none" stroke="#fde68a" stroke-width="4.5" stroke-linecap="round" />
                <circle id="hfArc2" cx="39" cy="39" r="35" fill="none" stroke="#fde68a" stroke-width="4.5" stroke-linecap="round" />
            </svg>
            <button id="hfPowerBtn" type="button" class="vazio" title="Ativar poder coletado (Tecla E)">
                <span id="hfPowerIcon">?</span>
                <span id="hfPowerTimer"></span>
            </button>
        </div>
    `;
    document.body.appendChild(hudRoot);

    const btnPoder = hudRoot.querySelector('#hfPowerBtn');
    const iconPoder = hudRoot.querySelector('#hfPowerIcon');
    const timerPoder = hudRoot.querySelector('#hfPowerTimer');
    const flyCard = hudRoot.querySelector('#hfPowerFly');
    const xrayLens = hudRoot.querySelector('#hfXrayLens');
    const speedAura = hudRoot.querySelector('#hfSpeedAura');
    const dropEls = Array.from(hudRoot.querySelectorAll('.hf-drop'));

    // Geometria exata dos 3 arcos formando um círculo com 3 pontinhas apagadas
    const R = 35;
    const CIRC = 2 * Math.PI * R;
    const GAP = 11;
    const SEG = CIRC / 3 - GAP;
    const arcsBg = Array.from(hudRoot.querySelectorAll('.hf-arc-bg'));
    const arcsAtivos = [0, 1, 2].map(i => hudRoot.querySelector(`#hfArc${i}`));

    arcsBg.forEach((c, i) => {
        c.setAttribute('stroke-dasharray', `${SEG} ${CIRC - SEG}`);
        c.setAttribute('stroke-dashoffset', `${-(i * (CIRC / 3))}`);
    });

    function atualizarArcosUI() {
        const info = estado.poderId ? CATALOGO_PODERES[estado.poderId] : null;
        const cor = info ? info.cor : '#94a3b8';

        btnPoder.classList.toggle('vazio', !info || estado.cargasRestantes <= 0);
        btnPoder.classList.toggle('ativo', estado.ativo);
        btnPoder.style.borderColor = info ? cor : 'rgba(255,255,255,0.25)';
        btnPoder.style.boxShadow = estado.ativo && info
            ? `0 0 28px ${info.brilho}`
            : '0 8px 24px rgba(0,0,0,0.45)';
        iconPoder.textContent = info ? info.icone : '?';
        timerPoder.textContent = estado.ativo ? `${Math.ceil(estado.tempoRestante)}s` : (info ? `${estado.cargasRestantes}/3` : '');

        const fracaoAtual = estado.ativo && estado.duracaoAtual > 0
            ? Math.max(0, Math.min(1, estado.tempoRestante / estado.duracaoAtual))
            : 1;

        for (let i = 0; i < 3; i++) {
            const arc = arcsAtivos[i];
            arc.setAttribute('stroke', cor);
            let preenchimento = 0;
            if (info) {
                if (i < estado.cargasRestantes - (estado.ativo ? 1 : 0)) {
                    preenchimento = 1;
                } else if (estado.ativo && i === estado.cargasRestantes - 1) {
                    preenchimento = fracaoAtual;
                }
            }
            const len = Math.max(0.001, SEG * preenchimento);
            arc.style.opacity = preenchimento > 0.01 ? '1' : '0';
            arc.setAttribute('stroke-dasharray', `${len} ${CIRC - len}`);
            arc.setAttribute('stroke-dashoffset', `${-(i * (CIRC / 3))}`);
        }
    }

    function atualizarAguaUI() {
        dropEls.forEach((el, idx) => {
            el.classList.toggle('cheia', idx < estado.aguaGotas);
        });
    }

    // Animação de coleta: revela o poder e "suga" encolhendo até a bolinha do canto inferior direito
    function animarPoderSugadoParaBolinha(info) {
        flyCard.style.transition = 'none';
        flyCard.style.opacity = '1';
        flyCard.style.right = '50%';
        flyCard.style.top = '40%';
        flyCard.style.bottom = 'auto';
        flyCard.style.transform = 'translate(50%, -50%) scale(1.06)';
        flyCard.style.borderColor = info.cor;
        flyCard.style.boxShadow = `0 0 36px ${info.brilho}`;
        flyCard.innerHTML = `
            <div style="font-size:28px;line-height:1;">${info.icone}</div>
            <div style="font-size:13px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;margin-top:4px;">${info.nome}</div>
            <div style="font-size:10px;color:#fde68a;margin-top:2px;">3 cargas · 10s cada</div>
        `;

        // Pausa 0.55s para leitura e depois suga para dentro do botão circular
        setTimeout(() => {
            const rect = btnPoder.getBoundingClientRect();
            const destinoRight = window.innerWidth - (rect.left + rect.width / 2);
            const destinoTop = rect.top + rect.height / 2;
            flyCard.style.transition = 'all 0.65s cubic-bezier(0.22, 1, 0.36, 1)';
            flyCard.style.right = `${destinoRight}px`;
            flyCard.style.top = `${destinoTop}px`;
            flyCard.style.transform = 'translate(50%, -50%) scale(0.18)';
            flyCard.style.opacity = '0';
        }, 550);
    }

    // --- 2. ROLETAGEM COM JUIZ ONISCIENTE (EVITA REPETIR O MESMO PODER ATUAL) ---
    function roletarPoder() {
        let candidatos = LISTA_IDS;
        if (estado.ultimoPoderSorteado && candidatos.length > 1) {
            candidatos = candidatos.filter(id => id !== estado.ultimoPoderSorteado);
        }
        const escolhido = candidatos[Math.floor(Math.random() * candidatos.length)];
        estado.ultimoPoderSorteado = escolhido;
        estado.historicoRoleta.push(escolhido);
        return CATALOGO_PODERES[escolhido];
    }

    function coletarPoderMisterioso() {
        const sorteado = roletarPoder();
        estado.poderId = sorteado.id;
        estado.cargasMaximas = sorteado.cargasMaximas;
        estado.cargasRestantes = sorteado.cargasMaximas;
        if (!estado.ativo) {
            atualizarArcosUI();
        }
        animarPoderSugadoParaBolinha(sorteado);
    }

    // --- 3. ITENS COLETÁVEIS 3D NO MAPA (CARDS ? + GARRAFINHAS DE ÁGUA) ---
    const texCard = criarTexturaCardMisterio(scene);
    const matCard = new BABYLON.StandardMaterial('matCardMisterio', scene);
    matCard.diffuseTexture = texCard;
    matCard.emissiveTexture = texCard;
    matCard.emissiveColor = new BABYLON.Color3(0.45, 0.32, 0.72);
    matCard.backFaceCulling = false;

    const matAgua = new BABYLON.StandardMaterial('matGarrafaAgua', scene);
    matAgua.diffuseColor = new BABYLON.Color3(0.2, 0.78, 1.0);
    matAgua.emissiveColor = new BABYLON.Color3(0.1, 0.45, 0.75);
    matAgua.alpha = 0.82;

    const cardsMapa = [];
    const pontosCards = [
        [0, spawnPos.z + 11],
        [14, spawnPos.z + 16],
        [-14, spawnPos.z - 8],
        [16, spawnPos.z - 14],
    ];
    pontosCards.forEach(([tx, tz], idx) => {
        const p = encontrarPontoNaRua(tx, tz);
        const card = BABYLON.MeshBuilder.CreateBox(`powerCard_${idx}`, { width: 0.72, height: 0.92, depth: 0.1 }, scene);
        card.position.set(p.x, p.y + 1.05, p.z);
        card.material = matCard;
        card.isPickable = false;
        cardsMapa.push({ mesh: card, baseY: p.y + 1.05, fase: idx * 1.4, cooldown: 0 });
    });

    const aguasMapa = [];
    const pontosAguas = [
        [3.2, spawnPos.z + 14],
        [-11, spawnPos.z + 10],
        [10, spawnPos.z - 10],
    ];
    pontosAguas.forEach(([tx, tz], idx) => {
        const p = encontrarPontoNaRua(tx, tz);
        const garrafa = BABYLON.MeshBuilder.CreateCylinder(`waterBottle_${idx}`, {
            height: 0.62,
            diameterTop: 0.16,
            diameterBottom: 0.34,
            tessellation: 10,
        }, scene);
        garrafa.position.set(p.x, p.y + 0.85, p.z);
        garrafa.material = matAgua;
        garrafa.isPickable = false;
        aguasMapa.push({ mesh: garrafa, baseY: p.y + 0.85, fase: idx * 1.9, cooldown: 0 });
    });

    // --- 4. EFEITOS VISUAIS DOS 3 PODERES ---
    const materiaisOriginaisPredios = new Map();

    let sombraOculta = false;

    function aplicarInvisibilidadeNoJogador(progresso) {
        if (!malhasJogador) return;
        // Para o próprio jogador: fica translúcido estilo Predador (alpha 1.0 -> 0.30 em 1.5s)
        const alphaSelf = 1 - 0.70 * progresso;
        const esconderSombra = progresso > 0.35;
        if (sombras && esconderSombra !== sombraOculta) {
            sombraOculta = esconderSombra;
            if (esconderSombra) sombras.remover(malhasJogador);
            else sombras.registrar(malhasJogador, true);
        }
        for (const m of malhasJogador) {
            if (!m) continue;
            m.visibility = alphaSelf;
            const mat = m.material;
            if (mat && mat.emissiveColor) {
                mat.emissiveColor.set(0.08 * progresso, 0.32 * progresso, 0.45 * progresso);
            }
        }
    }

    const materiaisPredioOriginais = new Map();

    function aplicarRaioXNosPredios(ligado) {
        estado.raioXAtivo = ligado;
        xrayLens.style.opacity = ligado ? '1' : '0';
        xrayLens.style.transform = ligado ? 'translate(-50%, -50%) scale(1)' : 'translate(-50%, -50%) scale(0.86)';

        for (const mat of scene.materials) {
            if (!mat || !mat.name || !mat.name.startsWith('mat_predio_')) continue;
            if (ligado) {
                if (!materiaisPredioOriginais.has(mat)) {
                    materiaisPredioOriginais.set(mat, { alpha: mat.alpha ?? 1, frozen: Boolean(mat.isFrozen) });
                }
                if (mat.isFrozen) mat.unfreeze();
                mat.alpha = 0.26;
            } else if (materiaisPredioOriginais.has(mat)) {
                const orig = materiaisPredioOriginais.get(mat);
                mat.alpha = orig.alpha;
                if (orig.frozen) mat.freeze();
            }
        }
        if (!ligado) materiaisPredioOriginais.clear();
    }

    function ativarPoder() {
        // Regra anti-duplo-clique acidental: não ativa outra carga enquanto a atual ainda está descarregando!
        if (estado.ativo || !estado.poderId || estado.cargasRestantes <= 0) return;
        const info = CATALOGO_PODERES[estado.poderId];
        estado.ativo = true;
        estado.duracaoAtual = info.duracaoSegundos;
        estado.tempoRestante = info.duracaoSegundos;

        if (info.id === 'adrenalina') {
            estado.multiplicadorVelocidade = 1.4;
            speedAura.style.opacity = '1';
        } else if (info.id === 'raio_x') {
            aplicarRaioXNosPredios(true);
        }
        atualizarArcosUI();
    }

    function encerrarPoderAtual() {
        const tipo = estado.poderId;
        estado.ativo = false;
        estado.tempoRestante = 0;
        estado.cargasRestantes = Math.max(0, estado.cargasRestantes - 1);

        if (tipo === 'adrenalina') {
            estado.multiplicadorVelocidade = 1;
            speedAura.style.opacity = '0';
        } else if (tipo === 'raio_x') {
            aplicarRaioXNosPredios(false);
        }

        if (estado.cargasRestantes <= 0) {
            estado.poderId = null;
        }
        atualizarArcosUI();
    }

    btnPoder.addEventListener('pointerdown', e => {
        e.stopPropagation();
        ativarPoder();
    });

    window.addEventListener('keydown', e => {
        if (e.code === 'KeyE') ativarPoder();
    });

    atualizarArcosUI();
    atualizarAguaUI();

    let tempo = 0;
    function atualizar(dt, playerPos) {
        tempo += dt;

        // 1. Anima e verifica coleta dos Cards Misteriosos (?)
        for (const item of cardsMapa) {
            if (item.cooldown > 0) {
                item.cooldown -= dt;
                if (item.cooldown <= 0) item.mesh.setEnabled(true);
                continue;
            }
            item.mesh.rotation.y += dt * 1.9;
            item.mesh.position.y = item.baseY + Math.sin(tempo * 2.8 + item.fase) * 0.14;

            const dx = playerPos.x - item.mesh.position.x;
            const dz = playerPos.z - item.mesh.position.z;
            if (dx * dx + dz * dz < 1.35 * 1.35) {
                item.mesh.setEnabled(false);
                item.cooldown = 18;
                coletarPoderMisterioso();
            }
        }

        // 2. Anima e verifica coleta das Garrafinhas de Água
        for (const item of aguasMapa) {
            if (item.cooldown > 0) {
                item.cooldown -= dt;
                if (item.cooldown <= 0) item.mesh.setEnabled(true);
                continue;
            }
            item.mesh.rotation.y += dt * 1.5;
            item.mesh.position.y = item.baseY + Math.sin(tempo * 3.1 + item.fase) * 0.11;

            const dx = playerPos.x - item.mesh.position.x;
            const dz = playerPos.z - item.mesh.position.z;
            if (dx * dx + dz * dz < 1.25 * 1.25 && estado.aguaGotas < 3) {
                item.mesh.setEnabled(false);
                item.cooldown = 20;
                estado.aguaGotas = Math.min(3, estado.aguaGotas + 1);
                atualizarAguaUI();
                onColetarAgua?.(estado.aguaGotas);
            }
        }

        // 3. Atualiza temporizador do poder ativo (10s) e transição 1.5s da Invisibilidade
        const alvoInvis = (estado.ativo && estado.poderId === 'invisibilidade') ? 1 : 0;
        const velInvis = 1 / 1.5; // 1.5 segundos exatos até invisibilidade total!
        if (Math.abs(estado.progressoInvisibilidade - alvoInvis) > 0.001) {
            const dir = alvoInvis > estado.progressoInvisibilidade ? 1 : -1;
            estado.progressoInvisibilidade = Math.max(0, Math.min(1, estado.progressoInvisibilidade + dir * dt * velInvis));
            aplicarInvisibilidadeNoJogador(estado.progressoInvisibilidade);
        }

        if (estado.ativo) {
            estado.tempoRestante -= dt;
            if (estado.tempoRestante <= 0) {
                encerrarPoderAtual();
            } else {
                atualizarArcosUI();
            }
        }
    }

    return {
        estado,
        atualizar,
        ativarPoder,
        coletarPoderMisterioso,
    };
}
