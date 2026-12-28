/**
 * Sistema Modular de Poderes, Itens Coletáveis (Cards ? + Água), VFX 3D e HUD de 3 Arcos — HIDEFALL.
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
        imagem: 'efeitos/icones/adrenalina.webp',
        cor: '#f59e0b',
        brilho: 'rgba(245, 158, 11, 0.7)',
        duracaoSegundos: 10,
        cargasMaximas: 3,
    },
    invisibilidade: {
        id: 'invisibilidade',
        nome: 'Invisibilidade',
        icone: '👻',
        imagem: 'efeitos/icones/invisibilidade.webp',
        cor: '#38bdf8',
        brilho: 'rgba(56, 189, 248, 0.7)',
        duracaoSegundos: 10,
        cargasMaximas: 3,
        tempoTransicaoSegundos: 1.5,
    },
    raio_x: {
        id: 'raio_x',
        nome: 'Visão Raio-X',
        icone: '👁️',
        imagem: 'efeitos/icones/raio_x.webp',
        cor: '#a78bfa',
        brilho: 'rgba(167, 139, 250, 0.7)',
        duracaoSegundos: 10,
        cargasMaximas: 3,
    },
};

const LISTA_IDS = Object.keys(CATALOGO_PODERES);

function criarTexturaCardMisterio(scene) {
    const w = 256;
    const h = 340;
    const tex = new BABYLON.DynamicTexture('cardMisterioTex', { width: w, height: h }, scene, false);
    const ctx = tex.getContext();

    // Fundo roxo-índigo profundo com brilho central
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#1e1b4b');
    grad.addColorStop(0.45, '#5b21b6');
    grad.addColorStop(0.8, '#4338ca');
    grad.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const glow = ctx.createRadialGradient(w / 2, h / 2, 12, w / 2, h / 2, 145);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.34)');
    glow.addColorStop(0.5, 'rgba(167, 139, 250, 0.18)');
    glow.addColorStop(1, 'rgba(30, 27, 75, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Moldura dourada dupla elegante
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, w - 48, h - 48);

    // Losangos dourados decorativos nos 4 cantos
    const cantos = [
        [36, 36],
        [w - 36, 36],
        [36, h - 36],
        [w - 36, h - 36],
    ];
    ctx.fillStyle = '#fef08a';
    for (const [cx, cy] of cantos) {
        ctx.beginPath();
        ctx.moveTo(cx, cy - 7);
        ctx.lineTo(cx + 7, cy);
        ctx.lineTo(cx, cy + 7);
        ctx.lineTo(cx - 7, cy);
        ctx.closePath();
        ctx.fill();
    }

    // Interrogação luminosa na orientação vertical correta (invertY = true)
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 172px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#fbbf24';
    ctx.shadowBlur = 24;
    ctx.fillText('?', w / 2, h / 2 + 8);
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 3;
    ctx.strokeText('?', w / 2, h / 2 + 8);
    ctx.restore();

    // invertY = true garante que o topo do canvas mapeie para o topo da face 3D
    tex.update(true);
    return tex;
}

function criarTexturaHaloChao(scene, nome, corCentro, corMeio, corBorda) {
    const tex = new BABYLON.DynamicTexture(nome, { width: 128, height: 128 }, scene, false);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 128, 128);

    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
    grad.addColorStop(0, corCentro);
    grad.addColorStop(0.32, corMeio);
    grad.addColorStop(0.68, corBorda);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    tex.hasAlpha = true;
    tex.update(true);
    return tex;
}

function criarTexturaOndaChoque(scene) {
    const tex = new BABYLON.DynamicTexture('hfShockwaveTex', { width: 128, height: 128 }, scene, false);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 128, 128);

    const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.08)');
    grad.addColorStop(0.74, 'rgba(255, 255, 255, 0.95)');
    grad.addColorStop(0.86, 'rgba(255, 255, 255, 0.55)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    tex.hasAlpha = true;
    tex.update(true);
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

    // Pré-carrega os ícones WebP de estúdio para exibição instantânea sem piscar
    for (const id of LISTA_IDS) {
        const imgPreload = new Image();
        imgPreload.src = CATALOGO_PODERES[id].imagem;
    }

    // --- 1. HUD DO BOTÃO CIRCULAR COM 3 ARCOS + REVELAÇÃO DE PODER + ÁGUA + LENTE RAIO-X ---
    const hudRoot = document.createElement('div');
    hudRoot.id = 'hidefallPowerHud';
    hudRoot.innerHTML = `
        <style>
            #hfPowerBtnWrap {
                position: fixed;
                right: max(18px, env(safe-area-inset-right));
                bottom: max(116px, calc(env(safe-area-inset-bottom) + 106px));
                z-index: 25;
                width: 82px;
                height: 82px;
                display: flex;
                align-items: center;
                justify-content: center;
            }
            #hfPowerFlashRing {
                position: absolute;
                inset: 2px;
                border-radius: 9999px;
                border: 3px solid transparent;
                pointer-events: none;
                opacity: 0;
                transform: scale(0.85);
            }
            #hfPowerFlashRing.pulso {
                animation: hfImpactRing 0.58s cubic-bezier(0.16, 1, 0.3, 1) forwards;
            }
            #hfPowerBtn {
                position: relative;
                width: 64px;
                height: 64px;
                padding: 0;
                border-radius: 9999px;
                border: 2px solid rgba(255,255,255,0.26);
                background: rgba(10, 15, 30, 0.78);
                backdrop-filter: blur(10px);
                -webkit-backdrop-filter: blur(10px);
                color: #fff;
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                overflow: hidden;
                box-shadow: 0 8px 24px rgba(0,0,0,0.48), inset 0 0 12px rgba(255,255,255,0.08);
                transition: transform 140ms ease, box-shadow 220ms ease, border-color 220ms ease, opacity 200ms ease;
            }
            #hfPowerBtn:active { transform: scale(0.92); }
            #hfPowerBtn.ativo { animation: hfPulsoAtivo 1.1s ease-in-out infinite; }
            #hfPowerBtn.vazio { opacity: 0.58; cursor: default; }
            #hfPowerBtn.impacto { animation: hfBtnImpacto 0.46s cubic-bezier(0.22, 1, 0.36, 1); }
            #hfPowerSvg {
                position: absolute;
                inset: 0;
                width: 82px;
                height: 82px;
                pointer-events: none;
                transform: rotate(-90deg);
            }
            #hfPowerIcon {
                width: 100%;
                height: 100%;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 24px;
                font-weight: 800;
                color: rgba(226, 232, 240, 0.72);
                line-height: 1;
                pointer-events: none;
            }
            #hfPowerArt {
                width: 100%;
                height: 100%;
                object-fit: cover;
                border-radius: 9999px;
                display: block;
                pointer-events: none;
                filter: saturate(1.12) contrast(1.04);
            }
            #hfPowerBtn::after {
                content: '';
                position: absolute;
                inset: 0;
                border-radius: 9999px;
                background: linear-gradient(180deg, rgba(255,255,255,0.12) 0%, rgba(0,0,0,0) 45%, rgba(2,6,23,0.72) 100%);
                pointer-events: none;
                opacity: 0;
                transition: opacity 200ms ease;
            }
            #hfPowerBtn:not(.vazio)::after {
                opacity: 1;
            }
            #hfPowerTimer {
                position: absolute;
                bottom: 3px;
                left: 50%;
                transform: translateX(-50%);
                z-index: 2;
                font-size: 10px;
                font-weight: 900;
                letter-spacing: 0.04em;
                padding: 1px 6px;
                border-radius: 9999px;
                background: rgba(2, 6, 23, 0.82);
                border: 1px solid rgba(255, 255, 255, 0.22);
                color: #fef08a;
                text-shadow: 0 1px 3px rgba(0,0,0,0.9);
                line-height: 1.25;
                white-space: nowrap;
                pointer-events: none;
            }
            #hfPowerTimer:empty { display: none; }

            /* Flash rápido de tela na absorção */
            #hfPickupFlash {
                position: fixed;
                inset: 0;
                z-index: 38;
                pointer-events: none;
                opacity: 0;
                transition: opacity 260ms ease-out;
            }

            /* Card GRANDE de revelação no canto superior direito (Etapa 2 -> Etapa 3 sucção) */
            #hfPowerFly {
                position: fixed;
                top: max(68px, calc(env(safe-area-inset-top) + 58px));
                right: max(18px, env(safe-area-inset-right));
                width: clamp(148px, 40vw, 178px);
                z-index: 46;
                pointer-events: none;
                opacity: 0;
                transform: translate3d(0, -10px, 0) scale(0.65);
                transform-origin: center center;
                padding: 12px 12px 13px;
                border-radius: 20px;
                background: linear-gradient(160deg, rgba(15, 23, 42, 0.94) 0%, rgba(10, 14, 28, 0.97) 100%);
                border: 2px solid #fde68a;
                box-shadow: 0 14px 40px rgba(0, 0, 0, 0.65), 0 0 32px rgba(251, 191, 36, 0.55);
                color: #fff;
                text-align: center;
                will-change: transform, opacity;
                overflow: hidden;
            }
            #hfPowerFly .hf-fly-shine {
                position: absolute;
                inset: -40% -60%;
                background: linear-gradient(115deg, transparent 36%, rgba(255,255,255,0.22) 50%, transparent 64%);
                transform: translateX(-80%);
                pointer-events: none;
            }
            #hfPowerFly.visivel .hf-fly-shine {
                animation: hfShineSweep 0.95s ease-out 0.12s forwards;
            }
            #hfPowerFly .hf-fly-tag {
                display: inline-block;
                font-size: 9px;
                font-weight: 900;
                letter-spacing: 0.14em;
                text-transform: uppercase;
                padding: 3px 8px;
                border-radius: 9999px;
                background: rgba(255, 255, 255, 0.1);
                border: 1px solid rgba(255, 255, 255, 0.22);
                color: #fde68a;
                margin-bottom: 9px;
            }
            #hfPowerFly .hf-fly-frame {
                position: relative;
                width: 96px;
                height: 96px;
                margin: 0 auto 9px;
                border-radius: 18px;
                padding: 3px;
                background: linear-gradient(135deg, rgba(255,255,255,0.75), var(--hf-cor, #fde68a));
                box-shadow: 0 0 26px var(--hf-brilho, rgba(251,191,36,0.65));
            }
            #hfPowerFly .hf-fly-frame img {
                width: 100%;
                height: 100%;
                object-fit: cover;
                border-radius: 15px;
                display: block;
                background: #0f172a;
            }
            #hfPowerFly .hf-fly-nome {
                font-size: 15px;
                font-weight: 900;
                letter-spacing: 0.06em;
                text-transform: uppercase;
                line-height: 1.15;
                color: #ffffff;
                text-shadow: 0 2px 10px rgba(0, 0, 0, 0.8);
            }
            #hfPowerFly .hf-fly-sub {
                font-size: 11px;
                font-weight: 700;
                color: #fde68a;
                margin-top: 4px;
                letter-spacing: 0.04em;
                opacity: 0.95;
            }

            /* HUD de Hidratação (canto superior esquerdo) */
            #hfWaterHud {
                position: fixed;
                left: max(16px, env(safe-area-inset-left));
                top: max(66px, calc(env(safe-area-inset-top) + 56px));
                z-index: 20;
                display: flex;
                align-items: center;
                gap: 8px;
                padding: 6px 10px;
                border-radius: 9999px;
                background: rgba(10, 18, 34, 0.56);
                border: 1px solid rgba(125, 211, 252, 0.26);
                backdrop-filter: blur(8px);
                -webkit-backdrop-filter: blur(8px);
                pointer-events: none;
                transition: transform 220ms ease, box-shadow 240ms ease, border-color 240ms ease;
            }
            #hfWaterHud.pulso-agua {
                animation: hfWaterHudPulso 0.6s cubic-bezier(0.22, 1, 0.36, 1);
                border-color: rgba(186, 230, 253, 0.9);
                box-shadow: 0 0 24px rgba(56, 189, 248, 0.72);
            }
            #hfWaterDrops {
                display: flex;
                gap: 7px;
                align-items: center;
            }
            .hf-drop {
                width: 14px;
                height: 14px;
                border-radius: 50% 50% 50% 0;
                transform: rotate(-45deg);
                background: rgba(56, 189, 248, 0.22);
                border: 1.5px solid rgba(125, 211, 252, 0.45);
                transition: background 0.25s ease, box-shadow 0.25s ease, transform 0.25s ease;
            }
            .hf-drop.cheia {
                background: linear-gradient(135deg, #e0f2fe 0%, #38bdf8 55%, #0284c7 100%);
                border-color: #e0f2fe;
                box-shadow: 0 0 11px rgba(56, 189, 248, 0.85);
            }
            #hfWaterHud.pulso-agua .hf-drop.cheia {
                animation: hfDropWave 0.52s ease;
            }
            #hfWaterHud.pulso-agua .hf-drop:nth-child(2) { animation-delay: 0.06s; }
            #hfWaterHud.pulso-agua .hf-drop:nth-child(3) { animation-delay: 0.12s; }
            #hfWaterToast {
                position: fixed;
                left: max(16px, env(safe-area-inset-left));
                top: max(104px, calc(env(safe-area-inset-top) + 94px));
                z-index: 30;
                pointer-events: none;
                padding: 4px 10px;
                border-radius: 9999px;
                background: rgba(8, 47, 73, 0.86);
                border: 1px solid rgba(125, 211, 252, 0.72);
                box-shadow: 0 4px 18px rgba(14, 165, 233, 0.45);
                color: #e0f2fe;
                font-size: 11px;
                font-weight: 800;
                letter-spacing: 0.04em;
                opacity: 0;
                transform: translateY(-6px) scale(0.92);
                transition: opacity 240ms ease, transform 240ms ease;
            }
            #hfWaterToast.visivel {
                opacity: 1;
                transform: translateY(0) scale(1);
            }
            #hfWaterFly {
                position: fixed;
                left: 50%;
                top: 48%;
                z-index: 45;
                pointer-events: none;
                opacity: 0;
                width: 44px;
                height: 44px;
                margin-left: -22px;
                margin-top: -22px;
                border-radius: 9999px;
                background: radial-gradient(circle at 35% 30%, #f0f9ff 0%, #38bdf8 55%, #0284c7 100%);
                border: 2px solid #e0f2fe;
                box-shadow: 0 0 28px rgba(56, 189, 248, 0.9), 0 0 12px rgba(224, 242, 254, 0.8);
                display: flex;
                align-items: center;
                justify-content: center;
                will-change: transform, opacity;
            }
            #hfWaterFly::after {
                content: '';
                width: 16px;
                height: 16px;
                border-radius: 50% 50% 50% 0;
                transform: rotate(-45deg);
                background: #ffffff;
                box-shadow: 0 0 10px #bae6fd;
            }

            /* Lente Raio-X e Aura Adrenalina */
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

            @keyframes hfPulsoAtivo {
                0%, 100% { transform: scale(1); }
                50% { transform: scale(1.06); }
            }
            @keyframes hfBtnImpacto {
                0% { transform: scale(1); }
                35% { transform: scale(1.24); }
                70% { transform: scale(0.95); }
                100% { transform: scale(1); }
            }
            @keyframes hfImpactRing {
                0% { opacity: 0.95; transform: scale(0.84); }
                100% { opacity: 0; transform: scale(1.52); }
            }
            @keyframes hfShineSweep {
                0% { transform: translateX(-85%); }
                100% { transform: translateX(95%); }
            }
            @keyframes hfWaterHudPulso {
                0% { transform: scale(1); }
                38% { transform: scale(1.16); }
                100% { transform: scale(1); }
            }
            @keyframes hfDropWave {
                0%, 100% { transform: rotate(-45deg) scale(1); }
                45% { transform: rotate(-45deg) scale(1.38); }
            }
        </style>

        <div id="hfWaterHud" aria-label="Hidratação">
            <div id="hfWaterDrops">
                <span class="hf-drop cheia" data-drop="1"></span>
                <span class="hf-drop cheia" data-drop="2"></span>
                <span class="hf-drop cheia" data-drop="3"></span>
            </div>
        </div>
        <div id="hfWaterToast" aria-live="polite"></div>
        <div id="hfWaterFly" aria-hidden="true"></div>

        <div id="hfXrayLens" aria-hidden="true"></div>
        <div id="hfSpeedAura" aria-hidden="true"></div>
        <div id="hfPickupFlash" aria-hidden="true"></div>
        <div id="hfPowerFly" aria-hidden="true"></div>

        <div id="hfPowerBtnWrap">
            <div id="hfPowerFlashRing" aria-hidden="true"></div>
            <svg id="hfPowerSvg" viewBox="0 0 82 82" aria-hidden="true">
                <!-- 3 arcos de fundo (apagados) -->
                <circle class="hf-arc-bg" cx="41" cy="41" r="37" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="4" stroke-linecap="round" />
                <circle class="hf-arc-bg" cx="41" cy="41" r="37" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="4" stroke-linecap="round" />
                <circle class="hf-arc-bg" cx="41" cy="41" r="37" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="4" stroke-linecap="round" />
                <!-- 3 arcos ativos (cargas 1, 2 e 3) -->
                <circle id="hfArc0" cx="41" cy="41" r="37" fill="none" stroke="#fde68a" stroke-width="4.6" stroke-linecap="round" />
                <circle id="hfArc1" cx="41" cy="41" r="37" fill="none" stroke="#fde68a" stroke-width="4.6" stroke-linecap="round" />
                <circle id="hfArc2" cx="41" cy="41" r="37" fill="none" stroke="#fde68a" stroke-width="4.6" stroke-linecap="round" />
            </svg>
            <button id="hfPowerBtn" type="button" class="vazio" title="Ativar poder coletado (Tecla E)">
                <span id="hfPowerIcon">?</span>
                <span id="hfPowerTimer"></span>
            </button>
        </div>
    `;
    document.body.appendChild(hudRoot);

    const btnPoder = hudRoot.querySelector('#hfPowerBtn');
    const flashRingPoder = hudRoot.querySelector('#hfPowerFlashRing');
    const iconPoder = hudRoot.querySelector('#hfPowerIcon');
    const timerPoder = hudRoot.querySelector('#hfPowerTimer');
    const flyCard = hudRoot.querySelector('#hfPowerFly');
    const pickupFlash = hudRoot.querySelector('#hfPickupFlash');
    const xrayLens = hudRoot.querySelector('#hfXrayLens');
    const speedAura = hudRoot.querySelector('#hfSpeedAura');
    const waterHud = hudRoot.querySelector('#hfWaterHud');
    const waterToast = hudRoot.querySelector('#hfWaterToast');
    const waterFly = hudRoot.querySelector('#hfWaterFly');
    const dropEls = Array.from(hudRoot.querySelectorAll('.hf-drop'));

    // Geometria exata dos 3 arcos formando um círculo com 3 pontinhas apagadas
    const R = 37;
    const CIRC = 2 * Math.PI * R;
    const GAP = 11.5;
    const SEG = CIRC / 3 - GAP;
    const arcsBg = Array.from(hudRoot.querySelectorAll('.hf-arc-bg'));
    const arcsAtivos = [0, 1, 2].map(i => hudRoot.querySelector(`#hfArc${i}`));

    arcsBg.forEach((c, i) => {
        c.setAttribute('stroke-dasharray', `${SEG} ${CIRC - SEG}`);
        c.setAttribute('stroke-dashoffset', `${-(i * (CIRC / 3))}`);
    });

    let ultimoIconeRenderizado = null;
    let animacaoColetaPendente = false;

    function atualizarArcosUI() {
        const info = estado.poderId ? CATALOGO_PODERES[estado.poderId] : null;
        const mostrarPoder = Boolean(info && estado.cargasRestantes > 0 && (!animacaoColetaPendente || estado.ativo));
        const infoVisivel = mostrarPoder ? info : null;
        const cor = infoVisivel ? infoVisivel.cor : '#94a3b8';

        btnPoder.classList.toggle('vazio', !infoVisivel);
        btnPoder.classList.toggle('ativo', estado.ativo);
        btnPoder.style.borderColor = infoVisivel ? cor : 'rgba(255,255,255,0.26)';
        btnPoder.style.boxShadow = infoVisivel
            ? (estado.ativo
                ? `0 0 30px ${infoVisivel.brilho}, 0 8px 24px rgba(0,0,0,0.5)`
                : `0 0 16px ${infoVisivel.brilho}, 0 8px 24px rgba(0,0,0,0.48)`)
            : '0 8px 24px rgba(0,0,0,0.45)';

        // Renderiza a arte real WebP do poder (ou '?' sutil quando vazio)
        const chaveIcone = infoVisivel ? infoVisivel.id : 'vazio';
        if (ultimoIconeRenderizado !== chaveIcone) {
            ultimoIconeRenderizado = chaveIcone;
            if (infoVisivel) {
                btnPoder.setAttribute('aria-label', `${infoVisivel.nome} (${estado.cargasRestantes}/3)`);
                iconPoder.innerHTML = `<img id="hfPowerArt" src="${infoVisivel.imagem}" alt="" draggable="false" />`;
                const imgEl = iconPoder.querySelector('#hfPowerArt');
                if (imgEl) {
                    imgEl.onerror = () => { iconPoder.textContent = infoVisivel.icone; };
                }
            } else {
                btnPoder.setAttribute('aria-label', 'Sem poder equipado');
                iconPoder.textContent = '?';
            }
        }

        timerPoder.textContent = estado.ativo
            ? `${Math.ceil(estado.tempoRestante)}s`
            : (infoVisivel ? `${estado.cargasRestantes}/3` : '');

        const fracaoAtual = estado.ativo && estado.duracaoAtual > 0
            ? Math.max(0, Math.min(1, estado.tempoRestante / estado.duracaoAtual))
            : 1;

        for (let i = 0; i < 3; i++) {
            const arc = arcsAtivos[i];
            arc.setAttribute('stroke', cor);
            let preenchimento = 0;
            if (infoVisivel) {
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

    // --- 2. VFX 3D LEVE DE ABSORÇÃO (ONDA DE CHOQUE NO CHÃO + ESPIRAL/SPLASH DE FAÍSCAS) ---
    const texOndaChoque = criarTexturaOndaChoque(scene);
    const vfxAtivos = [];

    function dispararVfxAbsorcao(posicao, corHex, tipo = 'poder') {
        if (!posicao) return;
        const corPrincipal = BABYLON.Color3.FromHexString(corHex || (tipo === 'agua' ? '#38bdf8' : '#fde68a'));
        const corSecundaria = tipo === 'agua'
            ? new BABYLON.Color3(0.88, 0.97, 1.0)
            : new BABYLON.Color3(1.0, 0.88, 0.35);

        const baseX = posicao.x;
        const baseY = posicao.y;
        const baseZ = posicao.z;

        // 1) Anel de onda de choque no chão (escala 0.4 -> 2.6, alpha 0.85 -> 0)
        const matOnda = new BABYLON.StandardMaterial(`hfVfxWaveMat_${Date.now()}_${Math.random()}`, scene);
        matOnda.emissiveTexture = texOndaChoque;
        matOnda.opacityTexture = texOndaChoque;
        matOnda.emissiveColor = corPrincipal;
        matOnda.disableLighting = true;
        matOnda.alphaMode = BABYLON.Engine.ALPHA_ADD;
        matOnda.backFaceCulling = false;
        matOnda.alpha = 0.85;

        const onda = BABYLON.MeshBuilder.CreateDisc(`hfVfxWave_${vfxAtivos.length}`, {
            radius: 0.9,
            tessellation: 24,
        }, scene);
        onda.rotation.x = Math.PI / 2;
        onda.position.set(baseX, baseY + 0.05, baseZ);
        onda.scaling.set(0.4, 0.4, 0.4);
        onda.material = matOnda;
        onda.isPickable = false;

        // 2) Partículas/faíscas 3D leves (10 unidades)
        const matPart1 = new BABYLON.StandardMaterial(`hfVfxP1_${Date.now()}_${Math.random()}`, scene);
        matPart1.emissiveColor = corPrincipal;
        matPart1.disableLighting = true;
        matPart1.alphaMode = BABYLON.Engine.ALPHA_ADD;
        matPart1.alpha = 0.95;

        const matPart2 = new BABYLON.StandardMaterial(`hfVfxP2_${Date.now()}_${Math.random()}`, scene);
        matPart2.emissiveColor = corSecundaria;
        matPart2.disableLighting = true;
        matPart2.alphaMode = BABYLON.Engine.ALPHA_ADD;
        matPart2.alpha = 0.95;

        const particulas = [];
        const qtd = 10;
        for (let i = 0; i < qtd; i++) {
            const pMesh = BABYLON.MeshBuilder.CreateSphere(`hfVfxSpark_${i}`, {
                diameter: tipo === 'agua' ? 0.13 : 0.11,
                segments: 3,
            }, scene);
            pMesh.material = (i % 2 === 0) ? matPart1 : matPart2;
            pMesh.isPickable = false;
            const angInicial = (i / qtd) * Math.PI * 2 + Math.random() * 0.35;
            pMesh.position.set(baseX, baseY + 0.35, baseZ);
            particulas.push({
                mesh: pMesh,
                angInicial,
                raioBase: tipo === 'agua' ? (0.25 + Math.random() * 0.25) : (0.45 + (i % 3) * 0.14),
                velAngular: tipo === 'agua' ? 0 : (5.2 + Math.random() * 2.4),
                velRadial: tipo === 'agua' ? (1.45 + Math.random() * 1.1) : 0,
                velSubida: tipo === 'agua' ? (2.5 + Math.random() * 1.1) : (1.9 + Math.random() * 0.8),
                yOffset: 0.2 + Math.random() * 0.35,
            });
        }

        vfxAtivos.push({
            tipo,
            idade: 0,
            duracao: 0.75,
            baseX,
            baseY,
            baseZ,
            onda,
            matOnda,
            matPart1,
            matPart2,
            particulas,
        });
    }

    function atualizarVfxAbsorcao(dt) {
        for (let i = vfxAtivos.length - 1; i >= 0; i--) {
            const v = vfxAtivos[i];
            v.idade += dt;
            const t = Math.min(1, v.idade / v.duracao);

            if (t >= 1) {
                v.onda.dispose();
                for (const p of v.particulas) p.mesh.dispose();
                v.matOnda.dispose();
                v.matPart1.dispose();
                v.matPart2.dispose();
                vfxAtivos.splice(i, 1);
                continue;
            }

            // Onda de choque: expande 0.4 -> 2.6 com ease-out e alpha 0.85 -> 0
            const easeOut = 1 - (1 - t) * (1 - t);
            const escOnda = 0.4 + 2.2 * easeOut;
            v.onda.scaling.set(escOnda, escOnda, escOnda);
            v.matOnda.alpha = 0.85 * (1 - t);

            // Partículas
            const alphaPart = 0.95 * (1 - t * t);
            v.matPart1.alpha = alphaPart;
            v.matPart2.alpha = alphaPart;
            const escPart = Math.max(0.05, (1 - t * 0.85) * (t < 0.15 ? t / 0.15 : 1));

            for (const p of v.particulas) {
                if (v.tipo === 'agua') {
                    // Gotículas cianas/brancas espirrando para cima e para os lados
                    const r = p.raioBase + p.velRadial * v.idade;
                    const y = v.baseY + p.yOffset + p.velSubida * v.idade - 3.6 * v.idade * v.idade;
                    p.mesh.position.set(
                        v.baseX + Math.cos(p.angInicial) * r,
                        Math.max(v.baseY + 0.06, y),
                        v.baseZ + Math.sin(p.angInicial) * r,
                    );
                } else {
                    // Faíscas douradas + cor do poder subindo em espiral mágica
                    const ang = p.angInicial + p.velAngular * v.idade;
                    const r = p.raioBase * (1 + 0.35 * Math.sin(t * Math.PI)) * (1 - 0.55 * t);
                    const y = v.baseY + p.yOffset + p.velSubida * v.idade;
                    p.mesh.position.set(
                        v.baseX + Math.cos(ang) * r,
                        y,
                        v.baseZ + Math.sin(ang) * r,
                    );
                }
                p.mesh.scaling.set(escPart, escPart, escPart);
            }
        }
    }

    // --- 3. ANIMAÇÕES DE HUD EM 3 ETAPAS (PODER) E COLETA DE ÁGUA ---
    let timersColetaPoder = [];
    let timersColetaAgua = [];

    function cancelarTimers(lista) {
        for (const id of lista) clearTimeout(id);
        lista.length = 0;
    }

    function dispararFlashTela(corBrilho) {
        pickupFlash.style.transition = 'none';
        pickupFlash.style.background = `radial-gradient(circle at 50% 55%, ${corBrilho} 0%, transparent 68%)`;
        pickupFlash.style.opacity = '0.42';
        void pickupFlash.offsetWidth;
        pickupFlash.style.transition = 'opacity 320ms ease-out';
        pickupFlash.style.opacity = '0';
    }

    function dispararImpactoBotaoPoder(info) {
        btnPoder.classList.remove('impacto');
        flashRingPoder.classList.remove('pulso');
        void btnPoder.offsetWidth;

        flashRingPoder.style.borderColor = info.cor;
        flashRingPoder.style.boxShadow = `0 0 26px ${info.brilho}, inset 0 0 14px ${info.brilho}`;
        btnPoder.classList.add('impacto');
        flashRingPoder.classList.add('pulso');
    }

    // Animação de coleta de poder em 3 etapas:
    // Etapa 1 (0ms): VFX 3D + flash rápido
    // Etapa 2 (0ms -> 1450ms): Card GRANDE no canto superior direito com arte real WebP
    // Etapa 3 (1450ms -> 2050ms): Sucção suave até o centro exato do #hfPowerBtn + impacto + 3 arcos
    function animarColetaPoder3Etapas(info) {
        cancelarTimers(timersColetaPoder);
        animacaoColetaPendente = !estado.ativo;

        // Etapa 1: flash rápido na cor do poder
        dispararFlashTela(info.brilho);

        // Etapa 2: Revelação GRANDE no canto superior direito
        flyCard.classList.remove('visivel');
        flyCard.style.transition = 'none';
        flyCard.style.setProperty('--hf-cor', info.cor);
        flyCard.style.setProperty('--hf-brilho', info.brilho);
        flyCard.style.borderColor = info.cor;
        flyCard.style.boxShadow = `0 16px 44px rgba(0, 0, 0, 0.68), 0 0 38px ${info.brilho}`;
        flyCard.style.opacity = '0';
        flyCard.style.transform = 'translate3d(0, -10px, 0) scale(0.65)';
        flyCard.innerHTML = `
            <div class="hf-fly-shine"></div>
            <div class="hf-fly-tag">PODER COLETADO</div>
            <div class="hf-fly-frame">
                <img src="${info.imagem}" alt="" draggable="false" />
            </div>
            <div class="hf-fly-nome">${info.nome}</div>
            <div class="hf-fly-sub">${info.cargasMaximas} usos · ${info.duracaoSegundos}s</div>
        `;
        void flyCard.offsetWidth;

        // Entrada elástica (scale 0.65 -> 1.0)
        flyCard.classList.add('visivel');
        flyCard.style.transition = 'transform 380ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 220ms ease-out';
        flyCard.style.opacity = '1';
        flyCard.style.transform = 'translate3d(0, 0, 0) scale(1)';

        // Etapa 3 (1750ms -> 2350ms): Sucção para o centro exato do #hfPowerBtn
        const tSuccao = setTimeout(() => {
            const cardRect = flyCard.getBoundingClientRect();
            const btnRect = btnPoder.getBoundingClientRect();
            const dx = (btnRect.left + btnRect.width / 2) - (cardRect.left + cardRect.width / 2);
            const dy = (btnRect.top + btnRect.height / 2) - (cardRect.top + cardRect.height / 2);

            flyCard.style.transition = 'transform 600ms cubic-bezier(0.38, 0.02, 0.72, 0.22), opacity 580ms ease-in';
            flyCard.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(0.22)`;
            flyCard.style.opacity = '0.08';
        }, 1750);

        // Chegada no botão (~2350ms): impacto + flash luminoso + arte real + 3 arcos acesos
        const tChegada = setTimeout(() => {
            flyCard.style.transition = 'none';
            flyCard.style.opacity = '0';
            flyCard.classList.remove('visivel');
            animacaoColetaPendente = false;
            atualizarArcosUI();
            dispararImpactoBotaoPoder(info);
        }, 2350);

        timersColetaPoder.push(tSuccao, tChegada);
    }

    function animarColetaAguaHUD(estavaCheia) {
        cancelarTimers(timersColetaAgua);
        dispararFlashTela('rgba(56, 189, 248, 0.55)');

        // Gota azul luminosa aparece no centro e voa até o #hfWaterHud no canto superior esquerdo
        waterFly.style.transition = 'none';
        waterFly.style.opacity = '0';
        waterFly.style.transform = 'translate3d(0, 0, 0) scale(0.55)';
        void waterFly.offsetWidth;

        waterFly.style.transition = 'transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 160ms ease-out';
        waterFly.style.opacity = '1';
        waterFly.style.transform = 'translate3d(0, -16px, 0) scale(1.12)';

        const tVoo = setTimeout(() => {
            const flyRect = waterFly.getBoundingClientRect();
            const hudRect = waterHud.getBoundingClientRect();
            const dx = (hudRect.left + hudRect.width / 2) - (flyRect.left + flyRect.width / 2);
            const dy = (hudRect.top + hudRect.height / 2) - (flyRect.top + flyRect.height / 2);

            waterFly.style.transition = 'transform 460ms cubic-bezier(0.36, 0.04, 0.68, 0.25), opacity 440ms ease-in';
            waterFly.style.transform = `translate3d(${dx.toFixed(1)}px, ${(dy - 16).toFixed(1)}px, 0) scale(0.3)`;
            waterFly.style.opacity = '0';
        }, 220);

        const tPulso = setTimeout(() => {
            waterHud.classList.remove('pulso-agua');
            void waterHud.offsetWidth;
            waterHud.classList.add('pulso-agua');

            waterToast.textContent = estavaCheia ? '💧 Hidratação Máxima!' : `💧 Hidratação ${estado.aguaGotas}/3`;
            waterToast.classList.add('visivel');
        }, 660);

        const tFimToast = setTimeout(() => {
            waterToast.classList.remove('visivel');
            waterHud.classList.remove('pulso-agua');
        }, 2200);

        timersColetaAgua.push(tVoo, tPulso, tFimToast);
    }

    // --- 4. ROLETAGEM COM JUIZ ONISCIENTE (EVITA REPETIR O MESMO PODER ATUAL) ---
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

    let ultimaPosicaoJogador = spawnPos ? { x: spawnPos.x, y: spawnPos.y, z: spawnPos.z } : null;

    function coletarPoderMisterioso(posicaoVfx) {
        const sorteado = roletarPoder();
        estado.poderId = sorteado.id;
        estado.cargasMaximas = sorteado.cargasMaximas;
        estado.cargasRestantes = sorteado.cargasMaximas;
        dispararVfxAbsorcao(posicaoVfx || ultimaPosicaoJogador, sorteado.cor, 'poder');
        animarColetaPoder3Etapas(sorteado);
        if (estado.ativo) {
            atualizarArcosUI();
        }
    }

    // --- 5. ITENS COLETÁVEIS 3D NO MAPA (CARDS ? + GARRAFINHAS DE ÁGUA + HALOS NO CHÃO) ---
    const texCard = criarTexturaCardMisterio(scene);
    const matCard = new BABYLON.StandardMaterial('matCardMisterio', scene);
    matCard.diffuseTexture = texCard;
    matCard.emissiveTexture = texCard;
    matCard.emissiveColor = new BABYLON.Color3(0.68, 0.56, 0.88);
    matCard.specularColor = new BABYLON.Color3(0.35, 0.3, 0.45);
    matCard.backFaceCulling = false;

    const matCardMoldura = new BABYLON.StandardMaterial('matCardMolduraOuro', scene);
    matCardMoldura.diffuseColor = new BABYLON.Color3(0.96, 0.76, 0.22);
    matCardMoldura.emissiveColor = new BABYLON.Color3(0.55, 0.38, 0.08);
    matCardMoldura.specularColor = new BABYLON.Color3(1.0, 0.92, 0.55);

    const matFaiscaCard = new BABYLON.StandardMaterial('matCardFaisca', scene);
    matFaiscaCard.emissiveColor = new BABYLON.Color3(1.0, 0.88, 0.42);
    matFaiscaCard.disableLighting = true;
    matFaiscaCard.alphaMode = BABYLON.Engine.ALPHA_ADD;
    matFaiscaCard.alpha = 0.92;

    const texHaloCard = criarTexturaHaloChao(
        scene,
        'haloChaoCardTex',
        'rgba(254, 240, 138, 0.95)',
        'rgba(167, 139, 250, 0.62)',
        'rgba(109, 40, 217, 0.22)',
    );
    const matHaloCard = new BABYLON.StandardMaterial('matHaloChaoCard', scene);
    matHaloCard.emissiveTexture = texHaloCard;
    matHaloCard.opacityTexture = texHaloCard;
    matHaloCard.emissiveColor = BABYLON.Color3.White();
    matHaloCard.disableLighting = true;
    matHaloCard.alphaMode = BABYLON.Engine.ALPHA_ADD;
    matHaloCard.backFaceCulling = false;
    matHaloCard.alpha = 0.82;

    const matAguaCorpo = new BABYLON.StandardMaterial('matGarrafaAgua', scene);
    matAguaCorpo.diffuseColor = new BABYLON.Color3(0.18, 0.82, 1.0);
    matAguaCorpo.emissiveColor = new BABYLON.Color3(0.08, 0.48, 0.78);
    matAguaCorpo.specularColor = new BABYLON.Color3(0.85, 0.96, 1.0);
    matAguaCorpo.alpha = 0.78;

    const matAguaFaixa = new BABYLON.StandardMaterial('matGarrafaFaixa', scene);
    matAguaFaixa.diffuseColor = new BABYLON.Color3(0.82, 0.96, 1.0);
    matAguaFaixa.emissiveColor = new BABYLON.Color3(0.32, 0.72, 0.95);
    matAguaFaixa.alpha = 0.92;

    const matAguaTampa = new BABYLON.StandardMaterial('matGarrafaTampa', scene);
    matAguaTampa.diffuseColor = new BABYLON.Color3(0.55, 0.88, 1.0);
    matAguaTampa.emissiveColor = new BABYLON.Color3(0.22, 0.62, 0.92);

    const texHaloAgua = criarTexturaHaloChao(
        scene,
        'haloChaoAguaTex',
        'rgba(224, 242, 254, 0.95)',
        'rgba(56, 189, 248, 0.65)',
        'rgba(2, 132, 199, 0.22)',
    );
    const matHaloAgua = new BABYLON.StandardMaterial('matHaloChaoAgua', scene);
    matHaloAgua.emissiveTexture = texHaloAgua;
    matHaloAgua.opacityTexture = texHaloAgua;
    matHaloAgua.emissiveColor = BABYLON.Color3.White();
    matHaloAgua.disableLighting = true;
    matHaloAgua.alphaMode = BABYLON.Engine.ALPHA_ADD;
    matHaloAgua.backFaceCulling = false;
    matHaloAgua.alpha = 0.8;

    const cardsMapa = [];
    const pontosCards = [
        [0, spawnPos.z + 11],
        [14, spawnPos.z + 16],
        [-14, spawnPos.z - 8],
        [16, spawnPos.z - 14],
    ];
    pontosCards.forEach(([tx, tz], idx) => {
        const p = encontrarPontoNaRua(tx, tz);
        const root = new BABYLON.TransformNode(`powerCardRoot_${idx}`, scene);
        root.position.set(p.x, p.y + 1.08, p.z);

        // Moldura dourada fina + corpo do card com '?' luminoso upright
        const moldura = BABYLON.MeshBuilder.CreateBox(`powerCardRim_${idx}`, {
            width: 0.76,
            height: 1.0,
            depth: 0.055,
        }, scene);
        moldura.parent = root;
        moldura.material = matCardMoldura;
        moldura.isPickable = false;

        const face = BABYLON.MeshBuilder.CreateBox(`powerCard_${idx}`, {
            width: 0.68,
            height: 0.92,
            depth: 0.078,
        }, scene);
        face.parent = root;
        face.material = matCard;
        face.isPickable = false;

        // 3 faíscas douradas orbitando suavemente
        const orbita = new BABYLON.TransformNode(`powerCardOrbit_${idx}`, scene);
        orbita.parent = root;
        for (let s = 0; s < 3; s++) {
            const ang = (s / 3) * Math.PI * 2;
            const spark = BABYLON.MeshBuilder.CreateSphere(`powerCardSpark_${idx}_${s}`, {
                diameter: 0.075,
                segments: 3,
            }, scene);
            spark.parent = orbita;
            spark.position.set(Math.cos(ang) * 0.56, (s - 1) * 0.24, Math.sin(ang) * 0.56);
            spark.material = matFaiscaCard;
            spark.isPickable = false;
        }

        // Luzinha/halo radial suave no chão logo acima do asfalto
        const halo = BABYLON.MeshBuilder.CreateDisc(`powerCardHalo_${idx}`, {
            radius: 1.05,
            tessellation: 24,
        }, scene);
        halo.rotation.x = Math.PI / 2;
        halo.position.set(p.x, p.y + 0.03, p.z);
        halo.material = matHaloCard;
        halo.isPickable = false;

        cardsMapa.push({
            root,
            orbita,
            halo,
            groundY: p.y,
            baseY: p.y + 1.08,
            fase: idx * 1.4,
            cooldown: 0,
        });
    });

    const aguasMapa = [];
    const pontosAguas = [
        [3.2, spawnPos.z + 14],
        [-11, spawnPos.z + 10],
        [10, spawnPos.z - 10],
    ];
    pontosAguas.forEach(([tx, tz], idx) => {
        const p = encontrarPontoNaRua(tx, tz);
        const root = new BABYLON.TransformNode(`waterBottleRoot_${idx}`, scene);
        root.position.set(p.x, p.y + 0.88, p.z);

        // Corpo translúcido azul-ciano brilhante
        const corpo = BABYLON.MeshBuilder.CreateCylinder(`waterBody_${idx}`, {
            height: 0.44,
            diameterTop: 0.28,
            diameterBottom: 0.30,
            tessellation: 12,
        }, scene);
        corpo.parent = root;
        corpo.position.y = -0.08;
        corpo.material = matAguaCorpo;
        corpo.isPickable = false;

        // Rótulo/faixa luminosa no meio da garrafinha
        const faixa = BABYLON.MeshBuilder.CreateCylinder(`waterLabel_${idx}`, {
            height: 0.14,
            diameter: 0.305,
            tessellation: 12,
        }, scene);
        faixa.parent = root;
        faixa.position.y = -0.06;
        faixa.material = matAguaFaixa;
        faixa.isPickable = false;

        // Ombro afunilado + gargalo
        const ombro = BABYLON.MeshBuilder.CreateCylinder(`waterShoulder_${idx}`, {
            height: 0.12,
            diameterTop: 0.12,
            diameterBottom: 0.28,
            tessellation: 12,
        }, scene);
        ombro.parent = root;
        ombro.position.y = 0.20;
        ombro.material = matAguaCorpo;
        ombro.isPickable = false;

        const gargalo = BABYLON.MeshBuilder.CreateCylinder(`waterNeck_${idx}`, {
            height: 0.08,
            diameter: 0.12,
            tessellation: 10,
        }, scene);
        gargalo.parent = root;
        gargalo.position.y = 0.29;
        gargalo.material = matAguaCorpo;
        gargalo.isPickable = false;

        // Tampinha azul-clara
        const tampa = BABYLON.MeshBuilder.CreateCylinder(`waterCap_${idx}`, {
            height: 0.085,
            diameter: 0.15,
            tessellation: 10,
        }, scene);
        tampa.parent = root;
        tampa.position.y = 0.36;
        tampa.material = matAguaTampa;
        tampa.isPickable = false;

        // Leve inclinação estilosa de item coletável
        root.rotation.z = 0.14;

        // Luzinha/halo ciano no chão abaixo da garrafinha
        const halo = BABYLON.MeshBuilder.CreateDisc(`waterHalo_${idx}`, {
            radius: 0.92,
            tessellation: 24,
        }, scene);
        halo.rotation.x = Math.PI / 2;
        halo.position.set(p.x, p.y + 0.03, p.z);
        halo.material = matHaloAgua;
        halo.isPickable = false;

        aguasMapa.push({
            root,
            halo,
            groundY: p.y,
            baseY: p.y + 0.88,
            fase: idx * 1.9,
            cooldown: 0,
        });
    });

    // --- 6. EFEITOS VISUAIS DOS 3 PODERES ---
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
        animacaoColetaPendente = false;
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
        if (playerPos) {
            ultimaPosicaoJogador = { x: playerPos.x, y: playerPos.y, z: playerPos.z };
        }

        // 0. Atualiza VFX 3D ativos de absorção
        if (vfxAtivos.length > 0) {
            atualizarVfxAbsorcao(dt);
        }

        // 1. Anima e verifica coleta dos Cards Misteriosos (?)
        for (const item of cardsMapa) {
            if (item.cooldown > 0) {
                item.cooldown -= dt;
                if (item.cooldown <= 0) {
                    item.root.setEnabled(true);
                    item.halo.setEnabled(true);
                }
                continue;
            }
            const ondaFlut = Math.sin(tempo * 2.8 + item.fase);
            item.root.rotation.y += dt * 1.85;
            item.root.position.y = item.baseY + ondaFlut * 0.14;
            item.orbita.rotation.y -= dt * 3.1;
            item.orbita.rotation.z = Math.sin(tempo * 1.7 + item.fase) * 0.25;

            // Pulso suave do halo no chão sincronizado com a flutuação
            const escHalo = 0.94 + ondaFlut * 0.12;
            item.halo.scaling.set(escHalo, escHalo, 1);
            item.halo.visibility = 0.78 + ondaFlut * 0.18;

            const dx = playerPos.x - item.root.position.x;
            const dz = playerPos.z - item.root.position.z;
            if (dx * dx + dz * dz < 1.35 * 1.35) {
                item.root.setEnabled(false);
                item.halo.setEnabled(false);
                item.cooldown = 18;
                coletarPoderMisterioso({ x: item.root.position.x, y: item.groundY, z: item.root.position.z });
            }
        }

        // 2. Anima e verifica coleta das Garrafinhas de Água (coletável mesmo com 3/3 para feedback/teste)
        for (const item of aguasMapa) {
            if (item.cooldown > 0) {
                item.cooldown -= dt;
                if (item.cooldown <= 0) {
                    item.root.setEnabled(true);
                    item.halo.setEnabled(true);
                }
                continue;
            }
            const ondaFlut = Math.sin(tempo * 3.1 + item.fase);
            item.root.rotation.y += dt * 1.55;
            item.root.position.y = item.baseY + ondaFlut * 0.11;

            const escHalo = 0.92 + ondaFlut * 0.13;
            item.halo.scaling.set(escHalo, escHalo, 1);
            item.halo.visibility = 0.76 + ondaFlut * 0.20;

            const dx = playerPos.x - item.root.position.x;
            const dz = playerPos.z - item.root.position.z;
            if (dx * dx + dz * dz < 1.28 * 1.28) {
                const estavaCheia = estado.aguaGotas >= 3;
                item.root.setEnabled(false);
                item.halo.setEnabled(false);
                item.cooldown = 20;
                if (!estavaCheia) {
                    estado.aguaGotas = Math.min(3, estado.aguaGotas + 1);
                }
                atualizarAguaUI();
                dispararVfxAbsorcao({ x: item.root.position.x, y: item.groundY, z: item.root.position.z }, '#38bdf8', 'agua');
                animarColetaAguaHUD(estavaCheia);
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
