/**
 * Sistema Modular de Poderes, Itens Coletáveis (Cards ? + Água), VFX 3D e HUD de 3 Arcos — HIDEFALL.
 *
 * Poderes iniciais (todos com duração padrão de 10s e 3 cargas):
 * - adrenalina     (⚡ +40% velocidade por 10s corridos)
 * - invisibilidade (👻 transição 1.5s: Predador translúcido p/ si, 100% invisível p/ outros; sombra some; poeira/folhas ficam)
 * - raio_x         (👁️ lente central "Visão Superman" atravessando prédios próximos sem bugar bots)
 */

import { criarControladorRaioX, criarControladorPredador } from './shadersPoderes.js';
import { agoraMs } from '../cenario/relogioSincronizado.js';
import { REGRAS_BOMBA_FUMACA } from './bombaFumaca.js';

export const CATALOGO_PODERES = {
    adrenalina: {
        id: 'adrenalina',
        nome: 'Adrenalina',
        icone: '⚡',
        imagem: '/movimento/efeitos/icones/adrenalina.webp',
        cor: '#f59e0b',
        brilho: 'rgba(245, 158, 11, 0.7)',
        duracaoSegundos: 10,
        cargasMaximas: 3,
    },
    invisibilidade: {
        id: 'invisibilidade',
        nome: 'Invisibilidade',
        icone: '👻',
        imagem: '/movimento/efeitos/icones/invisibilidade.webp',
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
        imagem: '/movimento/efeitos/icones/raio_x.webp',
        cor: '#a78bfa',
        brilho: 'rgba(167, 139, 250, 0.7)',
        duracaoSegundos: 10,
        cargasMaximas: 3,
    },
    clones: {
        id: 'clones',
        nome: 'Clones',
        icone: '👥',
        imagem: '/movimento/efeitos/icones/clones.webp',
        cor: '#10b981',
        brilho: 'rgba(16, 185, 129, 0.72)',
        duracaoSegundos: 15,
        cargasMaximas: 1,
    },
    supervelocidade: {
        id: 'supervelocidade',
        nome: 'Supervelocidade',
        icone: '⏱️',
        imagem: '/movimento/efeitos/icones/supervelocidade.webp',
        cor: '#06b6d4',
        brilho: 'rgba(6, 182, 212, 0.75)',
        duracaoSegundos: 10,
        cargasMaximas: 1,
    },
    bomba_fumaca: {
        id: 'bomba_fumaca',
        nome: 'Bomba de Fumaça',
        icone: '🌫️',
        imagem: '/movimento/efeitos/icones/bomba_fumaca.webp',
        cor: '#94a8c3',
        brilho: 'rgba(148, 168, 195, 0.7)',
        ...REGRAS_BOMBA_FUMACA,
    },
};

const LISTA_IDS = Object.keys(CATALOGO_PODERES);
const PODERES_DOS_BOTS = LISTA_IDS.filter(id => id !== 'bomba_fumaca');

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

function criarTexturaHaloChao(scene, nome, rgbCentro, rgbMeio, rgbBorda) {
    const tex = new BABYLON.DynamicTexture(nome, { width: 128, height: 128 }, scene, false);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 128, 128);

    // Curva exponencial de luz real (mesma técnica da Torre de Teletransporte: núcleo focado + espalhamento etéreo sem borda)
    const grad = ctx.createRadialGradient(64, 64, 1, 64, 64, 63);
    grad.addColorStop(0.0, `rgba(${rgbCentro}, 0.88)`);
    grad.addColorStop(0.18, `rgba(${rgbMeio}, 0.52)`);
    grad.addColorStop(0.42, `rgba(${rgbMeio}, 0.20)`);
    grad.addColorStop(0.72, `rgba(${rgbBorda}, 0.05)`);
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    tex.hasAlpha = true;
    tex.update(true);
    return tex;
}

function criarTexturaFeixeSuave(scene, nome, rgbCentro, rgbBorda) {
    const tex = new BABYLON.DynamicTexture(nome, { width: 64, height: 128 }, scene, false);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, 64, 128);

    // Gradiente horizontal (centro luminoso -> bordas 0)
    const gradH = ctx.createLinearGradient(0, 0, 64, 0);
    gradH.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
    gradH.addColorStop(0.32, `rgba(${rgbBorda}, 0.24)`);
    gradH.addColorStop(0.5, `rgba(${rgbCentro}, 0.72)`);
    gradH.addColorStop(0.68, `rgba(${rgbBorda}, 0.24)`);
    gradH.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gradH;
    ctx.fillRect(0, 0, 64, 128);

    // Máscara vertical: base suave (sem linha reta cortada) dissolvendo para o topo
    ctx.globalCompositeOperation = 'destination-in';
    const gradV = ctx.createLinearGradient(0, 128, 0, 0);
    gradV.addColorStop(0.0, 'rgba(255,255,255,0)');
    gradV.addColorStop(0.14, 'rgba(255,255,255,0.85)');
    gradV.addColorStop(0.52, 'rgba(255,255,255,0.42)');
    gradV.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = gradV;
    ctx.fillRect(0, 0, 64, 128);
    ctx.globalCompositeOperation = 'source-over';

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
    podeColetarAgua,
    estaNoLimbo,
    onAtivarClones,
    onAtivarBombaFumaca,
    onEncerrarClones,
    onSomColetaPoder,
    onSomAbsorverPoder,
    onSomAtivarPoder,
    cargasPorPoder = null,
}) {
    const obterCargasMaximas = info =>
        (cargasPorPoder && typeof cargasPorPoder[info.id] === 'number'
            ? cargasPorPoder[info.id]
            : info.cargasMaximas) || 3;
    const criarSlotVazio = () => ({
        poderId: null,
        cargasRestantes: 0,
        cargasMaximas: 3,
        ativo: false,
        tempoRestante: 0,
        duracaoAtual: 10,
        animacaoPendente: false,
        ultimoIcone: null,
    });

    const estado = {
        slots: [criarSlotVazio(), criarSlotVazio(), criarSlotVazio()],
        slotAtivoIdx: -1,
        bombaFumacaDisponivelEmMs: 0,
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
        clonesAtivo: false,
        supervelocidadeAtiva: false,
        escalaTempoMundo: 1, // 1.0 normal | 0.33 (3x mais lento p/ o mundo) durante Supervelocidade
        multiplicadorVelocidade: 1,
        aguaGotas: 0,
    };

    // Pré-carrega os ícones WebP de estúdio para exibição instantânea sem piscar
    for (const id of LISTA_IDS) {
        const imgPreload = new Image();
        imgPreload.src = CATALOGO_PODERES[id].imagem;
    }

    // --- 1. HUD DOS 3 SLOTS DE PODER (DENTRO DE #powerSlot1/2/3 NO CELULAR + DOCK NO PC) + ÁGUA + LENTE RAIO-X ---
    const hudRoot = document.createElement('div');
    hudRoot.id = 'hidefallPowerHud';
    hudRoot.innerHTML = `
        <style>
            /* Dock espelho de 3 bolinhas visível apenas no Desktop (onde #rightTouchZone fica oculto) */
            #hfDesktopPowerDock {
                position: fixed;
                right: max(18px, env(safe-area-inset-right));
                bottom: max(22px, env(safe-area-inset-bottom));
                z-index: 25;
                display: none;
                align-items: center;
                gap: 12px;
            }
            @media (hover: hover) and (pointer: fine) {
                #hfDesktopPowerDock { display: flex; }
            }
            .hf-desktop-slot {
                position: relative;
                width: 54px;
                height: 54px;
                padding: 0;
                border-radius: 9999px;
                border: 1px solid rgba(255, 255, 255, 0.22);
                background: rgba(10, 15, 30, 0.84);
                color: #fff;
                display: flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                overflow: visible;
                box-shadow: 0 6px 18px rgba(0,0,0,0.44);
                transition: transform 140ms ease, box-shadow 220ms ease, opacity 200ms ease;
            }
            .hf-desktop-slot:active { transform: scale(0.92); }
            .hf-slot-key {
                position: absolute;
                top: -6px;
                left: -4px;
                z-index: 5;
                width: 17px;
                height: 17px;
                border-radius: 9999px;
                background: rgba(15, 23, 42, 0.92);
                border: 1px solid rgba(255, 255, 255, 0.28);
                color: #e2e8f0;
                font-size: 9px;
                font-weight: 800;
                display: flex;
                align-items: center;
                justify-content: center;
                pointer-events: none;
            }

            /* Estilo aplicado diretamente nos 3 botões de poder (#powerSlot1/2/3 no celular e .hf-desktop-slot no PC) */
            .hf-power-slot-btn {
                overflow: visible !important;
            }
            .hf-power-slot-btn.hf-preenchido {
                border-color: transparent !important;
                background: transparent !important;
            }
            .hf-power-slot-btn.hf-ativo {
                animation: hfPulsoAtivo 1.1s ease-in-out infinite;
            }
            .hf-power-slot-btn.hf-impacto {
                animation: hfBtnImpacto 0.46s cubic-bezier(0.22, 1, 0.36, 1);
            }
            .hf-slot-svg {
                position: absolute;
                inset: -4px;
                width: calc(100% + 8px);
                height: calc(100% + 8px);
                pointer-events: none;
                transform: rotate(-90deg);
                z-index: 4;
            }
            .hf-slot-flash {
                position: absolute;
                inset: -5px;
                border-radius: 9999px;
                border: 2px solid transparent;
                pointer-events: none;
                opacity: 0;
                transform: scale(0.86);
                z-index: 5;
            }
            .hf-slot-flash.pulso {
                animation: hfImpactRing 0.58s cubic-bezier(0.16, 1, 0.3, 1) forwards;
            }
            /* Recorte circular perfeito garantindo que o desenho fique 100% DENTRO da bolinha em qualquer celular */
            .hf-slot-clip {
                position: absolute;
                inset: 0;
                width: 100%;
                height: 100%;
                border-radius: 9999px;
                overflow: hidden;
                clip-path: circle(50% at 50% 50%);
                -webkit-clip-path: circle(50% at 50% 50%);
                display: flex;
                align-items: center;
                justify-content: center;
                pointer-events: none;
                z-index: 2;
            }
            .hf-slot-vazio-ring {
                width: 62%;
                height: 62%;
                border-radius: 9999px;
                border: 1px solid rgba(255, 255, 255, 0.16);
                pointer-events: none;
            }
            .hf-slot-art {
                position: absolute;
                inset: 0;
                width: 100%;
                height: 100%;
                object-fit: cover;
                border-radius: 9999px;
                display: block;
                pointer-events: none;
                filter: saturate(1.12) contrast(1.04);
            }
            .hf-slot-clip::after {
                content: '';
                position: absolute;
                inset: 0;
                border-radius: 9999px;
                background: linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(0,0,0,0) 48%, rgba(2,6,23,0.72) 100%);
                opacity: 0;
                transition: opacity 180ms ease;
                pointer-events: none;
            }
            .hf-power-slot-btn.hf-preenchido .hf-slot-clip::after {
                opacity: 1;
            }
            .hf-slot-timer {
                position: absolute;
                bottom: 2px;
                left: 50%;
                transform: translateX(-50%);
                z-index: 3;
                font-size: 9px;
                font-weight: 900;
                letter-spacing: 0.03em;
                padding: 1px 5px;
                border-radius: 9999px;
                background: rgba(2, 6, 23, 0.86);
                border: 1px solid rgba(255, 255, 255, 0.22);
                color: #fef08a;
                text-shadow: 0 1px 3px rgba(0,0,0,0.9);
                line-height: 1.2;
                white-space: nowrap;
                pointer-events: none;
            }
            .hf-slot-timer:empty { display: none; }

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
                z-index: 31;
                display: flex;
                align-items: center;
                gap: 8px;
                padding: 6px 10px;
                border-radius: 9999px;
                background: rgba(10, 18, 34, 0.82);
                border: 1px solid rgba(125, 211, 252, 0.28);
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
                position: absolute;
                left: calc(100% + 8px);
                top: 50%;
                white-space: nowrap;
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
                transform: translate(4px, -50%) scale(0.92);
                transition: opacity 240ms ease, transform 240ms ease;
            }
            #hfWaterToast.visivel {
                opacity: 1;
                transform: translateY(-50%) scale(1);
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
            <div id="hfWaterToast" aria-live="polite"></div>
        </div>
        <div id="hfWaterFly" aria-hidden="true"></div>

        <div id="hfXrayLens" aria-hidden="true"></div>
        <div id="hfSpeedAura" aria-hidden="true"></div>
        <div id="hfTimeSlowAura" aria-hidden="true" style="position:fixed;inset:0;pointer-events:none;z-index:14;opacity:0;transition:opacity 240ms ease;background:radial-gradient(circle at 50% 50%, rgba(6,182,212,0) 44%, rgba(6,182,212,0.16) 78%, rgba(14,165,233,0.42) 100%);box-shadow:inset 0 0 60px rgba(34,211,238,0.45);"></div>
        <div id="hfPickupFlash" aria-hidden="true"></div>
        <div id="hfPowerFly" aria-hidden="true"></div>

        <div id="hfDesktopPowerDock" aria-label="Slots de poderes">
            <button id="hfDesktopSlot1" class="hf-desktop-slot" type="button" title="Poder 1 (Tecla 1)"><span class="hf-slot-key">1</span></button>
            <button id="hfDesktopSlot2" class="hf-desktop-slot" type="button" title="Poder 2 (Tecla 2)"><span class="hf-slot-key">2</span></button>
            <button id="hfDesktopSlot3" class="hf-desktop-slot" type="button" title="Poder 3 (Tecla 3)"><span class="hf-slot-key">3</span></button>
        </div>
    `;
    document.body.appendChild(hudRoot);

    const flyCard = hudRoot.querySelector('#hfPowerFly');
    const pickupFlash = hudRoot.querySelector('#hfPickupFlash');
    const xrayLens = hudRoot.querySelector('#hfXrayLens');
    const speedAura = hudRoot.querySelector('#hfSpeedAura');
    const timeSlowAura = hudRoot.querySelector('#hfTimeSlowAura');
    const waterHud = hudRoot.querySelector('#hfWaterHud');
    const waterToast = hudRoot.querySelector('#hfWaterToast');
    const waterFly = hudRoot.querySelector('#hfWaterFly');
    const dropEls = Array.from(hudRoot.querySelectorAll('.hf-drop'));

    // Geometria exata de 1 única linha fina dividida em 3 arcos com 3 espacinhos
    const R = 30.5;
    const CIRC = 2 * Math.PI * R;
    const GAP = 9.2;
    const SEG = CIRC / 3 - GAP;

    function prepararBotaoSlot(btn, slotIdx, ehDesktop) {
        if (!btn) return null;
        btn.classList.add('hf-power-slot-btn');
        // Mantém a badge de tecla (1/2/3) se for desktop; limpa o conteúdo placeholder interno nos slots mobile
        const keyBadge = ehDesktop ? btn.querySelector('.hf-slot-key') : null;
        btn.innerHTML = '';
        if (keyBadge) btn.appendChild(keyBadge);

        const flashRing = document.createElement('div');
        flashRing.className = 'hf-slot-flash';
        flashRing.setAttribute('aria-hidden', 'true');

        const svgNS = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('class', 'hf-slot-svg');
        svg.setAttribute('viewBox', '0 0 66 66');
        svg.setAttribute('aria-hidden', 'true');

        const arcsBg = [];
        const arcsAtivos = [];
        for (let i = 0; i < 3; i++) {
            const bg = document.createElementNS(svgNS, 'circle');
            bg.setAttribute('cx', '33');
            bg.setAttribute('cy', '33');
            bg.setAttribute('r', String(R));
            bg.setAttribute('fill', 'none');
            bg.setAttribute('stroke', 'rgba(255,255,255,0.16)');
            bg.setAttribute('stroke-width', '2.4');
            bg.setAttribute('stroke-linecap', 'round');
            bg.setAttribute('stroke-dasharray', `${SEG} ${CIRC - SEG}`);
            bg.setAttribute('stroke-dashoffset', `${-(i * (CIRC / 3))}`);
            svg.appendChild(bg);
            arcsBg.push(bg);
        }
        for (let i = 0; i < 3; i++) {
            const ac = document.createElementNS(svgNS, 'circle');
            ac.setAttribute('cx', '33');
            ac.setAttribute('cy', '33');
            ac.setAttribute('r', String(R));
            ac.setAttribute('fill', 'none');
            ac.setAttribute('stroke', '#fde68a');
            ac.setAttribute('stroke-width', '2.6');
            ac.setAttribute('stroke-linecap', 'round');
            ac.style.opacity = '0';
            svg.appendChild(ac);
            arcsAtivos.push(ac);
        }

        const clip = document.createElement('div');
        clip.className = 'hf-slot-clip';
        clip.innerHTML = '<span class="hf-slot-vazio-ring"></span>';

        const timer = document.createElement('span');
        timer.className = 'hf-slot-timer';

        btn.append(flashRing, svg, clip, timer);
        btn.addEventListener('pointerdown', e => {
            e.stopPropagation();
            ativarPoder(slotIdx);
        });

        return { btn, flashRing, clip, timer, arcsBg, arcsAtivos, ultimoIcone: null };
    }

    // Cada um dos 3 slots conecta diretamente na bolinha mobile (#powerSlot1/2/3) E no espelho desktop (#hfDesktopSlot1/2/3)
    const slotsUI = [0, 1, 2].map(idx => {
        const mobileBtn = document.getElementById(`powerSlot${idx + 1}`);
        const desktopBtn = hudRoot.querySelector(`#hfDesktopSlot${idx + 1}`);
        const alvos = [
            prepararBotaoSlot(mobileBtn, idx, false),
            prepararBotaoSlot(desktopBtn, idx, true),
        ].filter(Boolean);
        return { idx, alvos };
    });

    function obterBotaoVisivelDoSlot(slotIdx) {
        const ui = slotsUI[slotIdx];
        if (!ui) return null;
        for (const alvo of ui.alvos) {
            const rect = alvo.btn.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) return alvo.btn;
        }
        return ui.alvos[0]?.btn || null;
    }

    function atualizarArcosUI() {
        for (let slotIdx = 0; slotIdx < 3; slotIdx++) {
            const slot = estado.slots[slotIdx];
            const info = slot.poderId ? CATALOGO_PODERES[slot.poderId] : null;
            const mostrarPoder = Boolean(info && slot.cargasRestantes > 0 && (!slot.animacaoPendente || slot.ativo));
            const infoVisivel = mostrarPoder ? info : null;
            const cor = infoVisivel ? infoVisivel.cor : '#94a3b8';

            const fracaoAtual = slot.ativo && slot.duracaoAtual > 0
                ? Math.max(0, Math.min(1, slot.tempoRestante / slot.duracaoAtual))
                : 1;

            for (const alvo of slotsUI[slotIdx].alvos) {
                alvo.btn.classList.toggle('hf-preenchido', Boolean(infoVisivel));
                alvo.btn.classList.toggle('hf-ativo', slot.ativo);
                alvo.btn.style.boxShadow = infoVisivel
                    ? (slot.ativo
                        ? `0 0 20px ${infoVisivel.brilho}, 0 6px 16px rgba(0,0,0,0.48)`
                        : `0 0 10px ${infoVisivel.brilho}, 0 6px 16px rgba(0,0,0,0.42)`)
                    : '';

                const chaveIcone = infoVisivel ? infoVisivel.id : 'vazio';
                if (alvo.ultimoIcone !== chaveIcone) {
                    alvo.ultimoIcone = chaveIcone;
                    if (infoVisivel) {
                        alvo.btn.setAttribute('aria-label', `${infoVisivel.nome} (${slot.cargasRestantes}/3)`);
                        alvo.clip.innerHTML = `<img class="hf-slot-art" src="${infoVisivel.imagem}" alt="" draggable="false" />`;
                        const imgEl = alvo.clip.querySelector('.hf-slot-art');
                        if (imgEl) {
                            imgEl.onerror = () => { alvo.clip.textContent = infoVisivel.icone; };
                        }
                    } else {
                        alvo.btn.setAttribute('aria-label', `Espaço de poder ${slotIdx + 1} vazio`);
                        alvo.clip.innerHTML = '<span class="hf-slot-vazio-ring"></span>';
                    }
                }

                const recarga = infoVisivel?.id === 'bomba_fumaca'
                    ? Math.max(0, Math.ceil((estado.bombaFumacaDisponivelEmMs - agoraMs()) / 1000))
                    : 0;
                alvo.timer.textContent = slot.ativo
                    ? `${Math.ceil(slot.tempoRestante)}s`
                    : recarga > 0 ? `${recarga}s` : (infoVisivel ? `${slot.cargasRestantes}/3` : '');

                for (let i = 0; i < 3; i++) {
                    const bg = alvo.arcsBg[i];
                    bg.style.opacity = infoVisivel ? '1' : '0';
                    const arc = alvo.arcsAtivos[i];
                    arc.setAttribute('stroke', cor);
                    let preenchimento = 0;
                    if (infoVisivel) {
                        if (i < slot.cargasRestantes - (slot.ativo ? 1 : 0)) {
                            preenchimento = 1;
                        } else if (slot.ativo && i === slot.cargasRestantes - 1) {
                            preenchimento = fracaoAtual;
                        }
                    }
                    const len = Math.max(0.001, SEG * preenchimento);
                    arc.style.opacity = preenchimento > 0.01 ? '1' : '0';
                    arc.setAttribute('stroke-dasharray', `${len} ${CIRC - len}`);
                    arc.setAttribute('stroke-dashoffset', `${-(i * (CIRC / 3))}`);
                }
            }
        }
    }

    function atualizarAguaUI() {
        dropEls.forEach((el, idx) => {
            el.classList.toggle('cheia', idx < estado.aguaGotas);
        });
    }

    // --- 2. VFX 3D LEVE DE ABSORÇÃO COM OBJECT POOLING (ZERO CRIAÇÃO DE MATERIAL/SHADER DURANTE A PARTIDA!) ---
    const texOndaChoque = criarTexturaOndaChoque(scene);
    const matOndaPool = new BABYLON.StandardMaterial('hfVfxWavePoolMat', scene);
    matOndaPool.emissiveTexture = texOndaChoque;
    matOndaPool.opacityTexture = texOndaChoque;
    matOndaPool.emissiveColor = BABYLON.Color3.White();
    matOndaPool.disableLighting = true;
    matOndaPool.disableDepthWrite = true;
    matOndaPool.alphaMode = BABYLON.Engine.ALPHA_ADD;
    matOndaPool.backFaceCulling = false;
    matOndaPool.alpha = 0.85;

    const ondaPool = BABYLON.MeshBuilder.CreateDisc('hfVfxWavePool', {
        radius: 0.9,
        tessellation: 20,
    }, scene);
    ondaPool.rotation.x = Math.PI / 2;
    ondaPool.material = matOndaPool;
    ondaPool.isPickable = false;
    ondaPool.setEnabled(false);

    const matPart1Pool = new BABYLON.StandardMaterial('hfVfxP1PoolMat', scene);
    matPart1Pool.emissiveColor = BABYLON.Color3.White();
    matPart1Pool.disableLighting = true;
    matPart1Pool.disableDepthWrite = true;
    matPart1Pool.alphaMode = BABYLON.Engine.ALPHA_ADD;
    matPart1Pool.alpha = 0.95;

    const matPart2Pool = new BABYLON.StandardMaterial('hfVfxP2PoolMat', scene);
    matPart2Pool.emissiveColor = BABYLON.Color3.White();
    matPart2Pool.disableLighting = true;
    matPart2Pool.disableDepthWrite = true;
    matPart2Pool.alphaMode = BABYLON.Engine.ALPHA_ADD;
    matPart2Pool.alpha = 0.95;

    const QTD_PARTICULAS_POOL = 10;
    const particulasPool = [];
    for (let i = 0; i < QTD_PARTICULAS_POOL; i++) {
        const pMesh = BABYLON.MeshBuilder.CreateSphere(`hfVfxSparkPool_${i}`, {
            diameter: 0.12,
            segments: 3,
        }, scene);
        pMesh.material = (i % 2 === 0) ? matPart1Pool : matPart2Pool;
        pMesh.isPickable = false;
        pMesh.setEnabled(false);
        particulasPool.push({
            mesh: pMesh,
            angInicial: 0,
            raioBase: 0.45,
            velAngular: 5.5,
            velRadial: 1.5,
            velSubida: 2.0,
            yOffset: 0.25,
        });
    }

    const vfxPoolEstado = {
        ativo: false,
        tipo: 'poder',
        idade: 0,
        duracao: 0.72,
        baseX: 0,
        baseY: 0,
        baseZ: 0,
    };

    function dispararVfxAbsorcao(posicao, corHex, tipo = 'poder') {
        if (!posicao) return;
        const corPrincipal = BABYLON.Color3.FromHexString(corHex || (tipo === 'agua' ? '#1e90ff' : '#fde68a'));
        matOndaPool.emissiveColor.copyFrom(corPrincipal);
        matPart1Pool.emissiveColor.copyFrom(corPrincipal);
        if (tipo === 'agua') {
            matPart2Pool.emissiveColor.set(0.85, 0.96, 1.0);
        } else {
            matPart2Pool.emissiveColor.set(1.0, 0.88, 0.35);
        }
        matOndaPool.alpha = 0.85;
        matPart1Pool.alpha = 0.95;
        matPart2Pool.alpha = 0.95;

        vfxPoolEstado.ativo = true;
        vfxPoolEstado.tipo = tipo;
        vfxPoolEstado.idade = 0;
        vfxPoolEstado.baseX = posicao.x;
        vfxPoolEstado.baseY = posicao.y;
        vfxPoolEstado.baseZ = posicao.z;

        ondaPool.position.set(posicao.x, posicao.y + 0.05, posicao.z);
        ondaPool.scaling.set(0.4, 0.4, 0.4);
        ondaPool.setEnabled(true);

        for (let i = 0; i < QTD_PARTICULAS_POOL; i++) {
            const p = particulasPool[i];
            p.angInicial = (i / QTD_PARTICULAS_POOL) * Math.PI * 2 + Math.random() * 0.35;
            p.raioBase = tipo === 'agua' ? (0.25 + Math.random() * 0.25) : (0.45 + (i % 3) * 0.14);
            p.velAngular = tipo === 'agua' ? 0 : (5.2 + Math.random() * 2.4);
            p.velRadial = tipo === 'agua' ? (1.45 + Math.random() * 1.1) : 0;
            p.velSubida = tipo === 'agua' ? (2.5 + Math.random() * 1.1) : (1.9 + Math.random() * 0.8);
            p.yOffset = 0.2 + Math.random() * 0.35;
            p.mesh.position.set(posicao.x, posicao.y + 0.35, posicao.z);
            p.mesh.scaling.set(0.8, 0.8, 0.8);
            p.mesh.setEnabled(true);
        }
    }

    function atualizarVfxAbsorcao(dt) {
        if (!vfxPoolEstado.ativo) return;
        vfxPoolEstado.idade += dt;
        const t = Math.min(1, vfxPoolEstado.idade / vfxPoolEstado.duracao);

        if (t >= 1) {
            vfxPoolEstado.ativo = false;
            ondaPool.setEnabled(false);
            for (let i = 0; i < QTD_PARTICULAS_POOL; i++) particulasPool[i].mesh.setEnabled(false);
            return;
        }

        const easeOut = 1 - (1 - t) * (1 - t);
        const escOnda = 0.4 + 2.2 * easeOut;
        ondaPool.scaling.set(escOnda, escOnda, escOnda);
        matOndaPool.alpha = 0.85 * (1 - t);

        const alphaPart = 0.95 * (1 - t * t);
        matPart1Pool.alpha = alphaPart;
        matPart2Pool.alpha = alphaPart;
        const escPart = Math.max(0.05, (1 - t * 0.85) * (t < 0.15 ? t / 0.15 : 1));
        const idade = vfxPoolEstado.idade;

        for (let i = 0; i < QTD_PARTICULAS_POOL; i++) {
            const p = particulasPool[i];
            if (vfxPoolEstado.tipo === 'agua') {
                const r = p.raioBase + p.velRadial * idade;
                const y = vfxPoolEstado.baseY + p.yOffset + p.velSubida * idade - 3.6 * idade * idade;
                p.mesh.position.set(
                    vfxPoolEstado.baseX + Math.cos(p.angInicial) * r,
                    Math.max(vfxPoolEstado.baseY + 0.06, y),
                    vfxPoolEstado.baseZ + Math.sin(p.angInicial) * r,
                );
            } else {
                const ang = p.angInicial + p.velAngular * idade;
                const r = p.raioBase * (1 + 0.35 * Math.sin(t * Math.PI)) * (1 - 0.55 * t);
                const y = vfxPoolEstado.baseY + p.yOffset + p.velSubida * idade;
                p.mesh.position.set(
                    vfxPoolEstado.baseX + Math.cos(ang) * r,
                    y,
                    vfxPoolEstado.baseZ + Math.sin(ang) * r,
                );
            }
            p.mesh.scaling.set(escPart, escPart, escPart);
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

    function dispararImpactoBotaoPoder(slotIdx, info) {
        const ui = slotsUI[slotIdx];
        if (!ui) return;
        for (const alvo of ui.alvos) {
            alvo.btn.classList.remove('hf-impacto');
            alvo.flashRing.classList.remove('pulso');
            void alvo.btn.offsetWidth;

            alvo.flashRing.style.borderColor = info.cor;
            alvo.flashRing.style.boxShadow = `0 0 22px ${info.brilho}, inset 0 0 12px ${info.brilho}`;
            alvo.btn.classList.add('hf-impacto');
            alvo.flashRing.classList.add('pulso');
        }
    }

    // Animação de coleta de poder em 3 etapas:
    // Etapa 1 (0ms): VFX 3D + flash rápido
    // Etapa 2 (0ms -> 1650ms): Card GRANDE no canto superior direito com arte real WebP
    // Etapa 3 (1650ms -> 2250ms): Sucção suave até o centro exato da bolinha do slot vazio (#powerSlot1/2/3)
    function animarColetaPoder3Etapas(slotIdx, info) {
        // Se havia uma coleta anterior em voo, finaliza o slot anterior imediatamente para não travar vazio
        for (let i = 0; i < 3; i++) {
            if (i !== slotIdx && estado.slots[i].animacaoPendente) {
                estado.slots[i].animacaoPendente = false;
            }
        }
        cancelarTimers(timersColetaPoder);
        estado.slots[slotIdx].animacaoPendente = true;
        atualizarArcosUI();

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
            <div class="hf-fly-tag">SLOT ${slotIdx + 1} · PODER COLETADO</div>
            <div class="hf-fly-frame">
                <img src="${info.imagem}" alt="" draggable="false" />
            </div>
            <div class="hf-fly-nome">${info.nome}</div>
            <div class="hf-fly-sub">${obterCargasMaximas(info)} ${obterCargasMaximas(info) === 1 ? 'uso' : 'usos'} · ${info.duracaoSegundos}s${info.intervaloSegundos ? ` · recarga ${info.intervaloSegundos}s` : ''}</div>
        `;
        void flyCard.offsetWidth;

        // Entrada elástica (scale 0.65 -> 1.0)
        flyCard.classList.add('visivel');
        flyCard.style.transition = 'transform 380ms cubic-bezier(0.34, 1.56, 0.64, 1), opacity 220ms ease-out';
        flyCard.style.opacity = '1';
        flyCard.style.transform = 'translate3d(0, 0, 0) scale(1)';

        // Etapa 3 (1650ms -> 2250ms): Sucção para o centro exato da bolinha daquele slot
        const tSuccao = setTimeout(() => {
            const cardRect = flyCard.getBoundingClientRect();
            const btnAlvo = obterBotaoVisivelDoSlot(slotIdx);
            const btnRect = btnAlvo ? btnAlvo.getBoundingClientRect() : { left: window.innerWidth - 60, top: window.innerHeight - 80, width: 52, height: 52 };
            const dx = (btnRect.left + btnRect.width / 2) - (cardRect.left + cardRect.width / 2);
            const dy = (btnRect.top + btnRect.height / 2) - (cardRect.top + cardRect.height / 2);

            flyCard.style.transition = 'transform 600ms cubic-bezier(0.38, 0.02, 0.72, 0.22), opacity 580ms ease-in';
            flyCard.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(0.22)`;
            flyCard.style.opacity = '0.08';
        }, 1650);

        // Chegada na bolinha (~2250ms): impacto + flash luminoso + arte real DENTRO da bolinha + 3 arcos finos
        const tChegada = setTimeout(() => {
            flyCard.style.transition = 'none';
            flyCard.style.opacity = '0';
            flyCard.classList.remove('visivel');
            estado.slots[slotIdx].animacaoPendente = false;
            atualizarArcosUI();
            dispararImpactoBotaoPoder(slotIdx, info);
        }, 2250);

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

    // --- 4. ROLETAGEM COM JUIZ ONISCIENTE (EVITA REPETIR PODERES JÁ EQUIPADOS NOS OUTROS SLOTS) ---
    function roletarPoder() {
        const jaEquipados = new Set(estado.slots.map(s => s.poderId).filter(Boolean));
        let candidatos = LISTA_IDS.filter(id => !jaEquipados.has(id));
        if (candidatos.length === 0) {
            candidatos = LISTA_IDS.filter(id => id !== estado.ultimoPoderSorteado);
        }
        if (candidatos.length === 0) candidatos = LISTA_IDS;
        const escolhido = candidatos[Math.floor(Math.random() * candidatos.length)];
        estado.ultimoPoderSorteado = escolhido;
        estado.historicoRoleta.push(escolhido);
        return CATALOGO_PODERES[escolhido];
    }

    let ultimaPosicaoJogador = spawnPos ? { x: spawnPos.x, y: spawnPos.y, z: spawnPos.z } : null;

    function encontrarPrimeiroSlotVazio() {
        return estado.slots.findIndex(s => !s.poderId || s.cargasRestantes <= 0);
    }

    function coletarPoderMisterioso(posicaoVfx, poderIdForcado = null) {
        let slotIdx = encontrarPrimeiroSlotVazio();
        if (slotIdx === -1) {
            if (!poderIdForcado) return false; // 3 slots cheios em partida -> nunca sobrescreve!
            slotIdx = estado.slots.findIndex(s => !s.ativo);
            if (slotIdx === -1) return false;
        }

        const sorteado =
            poderIdForcado && CATALOGO_PODERES[poderIdForcado]
                ? CATALOGO_PODERES[poderIdForcado]
                : roletarPoder();
        const slot = estado.slots[slotIdx];
        slot.poderId = sorteado.id;
        const cargasSlot = obterCargasMaximas(sorteado);
        slot.cargasMaximas = cargasSlot;
        slot.cargasRestantes = cargasSlot;
        slot.ativo = false;
        slot.tempoRestante = 0;
        slot.duracaoAtual = sorteado.duracaoSegundos;

        dispararVfxAbsorcao(posicaoVfx || ultimaPosicaoJogador, sorteado.cor, 'poder');
        onSomColetaPoder?.(sorteado.id, posicaoVfx || ultimaPosicaoJogador);
        window.setTimeout(() => onSomAbsorverPoder?.(), 260);
        animarColetaPoder3Etapas(slotIdx, sorteado);
        return true;
    }

    function limparSlots() {
        if (estado.ativo) encerrarPoderAtual();
        for (let i = 0; i < estado.slots.length; i++) {
            const slot = estado.slots[i];
            slot.poderId = null;
            slot.cargasMaximas = 0;
            slot.cargasRestantes = 0;
            slot.ativo = false;
            slot.tempoRestante = 0;
            slot.duracaoAtual = 0;
            slot.animacaoPendente = false;
        }
        atualizarArcosUI();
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
        '255, 244, 196',
        '255, 192, 42',
        '235, 140, 12',
    );
    const matHaloCard = new BABYLON.StandardMaterial('matHaloChaoCard', scene);
    matHaloCard.emissiveTexture = texHaloCard;
    matHaloCard.opacityTexture = texHaloCard;
    matHaloCard.emissiveColor = new BABYLON.Color3(1.0, 0.78, 0.16);
    matHaloCard.disableLighting = true;
    matHaloCard.disableDepthWrite = true;
    matHaloCard.alphaMode = BABYLON.Engine.ALPHA_ADD;
    matHaloCard.backFaceCulling = false;
    matHaloCard.alpha = 0.68;

    const texFeixeCard = criarTexturaFeixeSuave(scene, 'feixeCardTex', '255, 232, 145', '245, 172, 24');
    const matFeixeCard = new BABYLON.StandardMaterial('matFeixeCard', scene);
    matFeixeCard.emissiveTexture = texFeixeCard;
    matFeixeCard.opacityTexture = texFeixeCard;
    matFeixeCard.emissiveColor = new BABYLON.Color3(1.0, 0.78, 0.18);
    matFeixeCard.disableLighting = true;
    matFeixeCard.disableDepthWrite = true;
    matFeixeCard.alphaMode = BABYLON.Engine.ALPHA_ADD;
    matFeixeCard.backFaceCulling = false;
    matFeixeCard.alpha = 0.26;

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
        '195, 238, 255',
        '38, 148, 255',
        '12, 95, 245',
    );
    const matHaloAgua = new BABYLON.StandardMaterial('matHaloChaoAgua', scene);
    matHaloAgua.emissiveTexture = texHaloAgua;
    matHaloAgua.opacityTexture = texHaloAgua;
    matHaloAgua.emissiveColor = new BABYLON.Color3(0.16, 0.62, 1.0);
    matHaloAgua.disableLighting = true;
    matHaloAgua.disableDepthWrite = true;
    matHaloAgua.alphaMode = BABYLON.Engine.ALPHA_ADD;
    matHaloAgua.backFaceCulling = false;
    matHaloAgua.alpha = 0.68;

    const texFeixeAgua = criarTexturaFeixeSuave(scene, 'feixeAguaTex', '180, 232, 255', '32, 145, 255');
    const matFeixeAgua = new BABYLON.StandardMaterial('matFeixeAgua', scene);
    matFeixeAgua.emissiveTexture = texFeixeAgua;
    matFeixeAgua.opacityTexture = texFeixeAgua;
    matFeixeAgua.emissiveColor = new BABYLON.Color3(0.16, 0.64, 1.0);
    matFeixeAgua.disableLighting = true;
    matFeixeAgua.disableDepthWrite = true;
    matFeixeAgua.alphaMode = BABYLON.Engine.ALPHA_ADD;
    matFeixeAgua.backFaceCulling = false;
    matFeixeAgua.alpha = 0.22;

    const cardsMapa = [];
    // Ruas internas reais da Cidade (sempre no asfalto aberto, obrigando a sair de trás dos prédios, nunca fora do limite!)
    const poolRuasCards = [
        [0, 11],
        [0, -11],
        [-25.5, 11],
        [25.5, -11],
        [-13, 0],
        [13, 0],
        [-13, 22],
        [13, -22],
    ].sort(() => Math.random() - 0.5);
    const pontosCards = poolRuasCards.slice(0, 4);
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

        // Luz real aditiva no chão (técnica da Torre de Teletransporte) + feixe vertical suave
        const halo = BABYLON.MeshBuilder.CreateDisc(`powerCardHalo_${idx}`, {
            radius: 1.25,
            tessellation: 24,
        }, scene);
        halo.rotation.x = Math.PI / 2;
        halo.position.set(p.x, p.y + 0.025, p.z);
        halo.material = matHaloCard;
        halo.isPickable = false;

        const feixe = BABYLON.MeshBuilder.CreatePlane(`powerCardFeixe_${idx}`, {
            width: 1.15,
            height: 1.45,
        }, scene);
        feixe.position.set(p.x, p.y + 0.72, p.z);
        feixe.billboardMode = BABYLON.Mesh.BILLBOARDMODE_Y;
        feixe.material = matFeixeCard;
        feixe.isPickable = false;

        cardsMapa.push({
            root,
            orbita,
            halo,
            feixe,
            groundY: p.y,
            baseY: p.y + 1.08,
            fase: idx * 1.4,
            cooldown: 0,
        });
    });

    const aguasMapa = [];
    // Garrafinhas de água sempre no asfalto de ruas internas da zona jogável
    const poolRuasAguas = [
        [3.2, 22],
        [-3.2, -22],
        [-25.5, -11],
        [25.5, 11],
        [14, 22],
        [-14, -22],
    ].sort(() => Math.random() - 0.5);
    const pontosAguas = poolRuasAguas.slice(0, 3);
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

        // Luz real azul aditiva no chão (técnica da Torre de Teletransporte) + feixe vertical suave
        const halo = BABYLON.MeshBuilder.CreateDisc(`waterHalo_${idx}`, {
            radius: 1.12,
            tessellation: 24,
        }, scene);
        halo.rotation.x = Math.PI / 2;
        halo.position.set(p.x, p.y + 0.025, p.z);
        halo.material = matHaloAgua;
        halo.isPickable = false;

        const feixe = BABYLON.MeshBuilder.CreatePlane(`waterFeixe_${idx}`, {
            width: 0.96,
            height: 1.25,
        }, scene);
        feixe.position.set(p.x, p.y + 0.62, p.z);
        feixe.billboardMode = BABYLON.Mesh.BILLBOARDMODE_Y;
        feixe.material = matFeixeAgua;
        feixe.isPickable = false;

        aguasMapa.push({
            root,
            halo,
            feixe,
            groundY: p.y,
            baseY: p.y + 0.88,
            fase: idx * 1.9,
            cooldown: 0,
        });
    });

    // --- 6. EFEITOS VISUAIS DOS 3 PODERES ---
    const controladorRaioX = criarControladorRaioX(scene);
    const controladorPredador = criarControladorPredador(scene, malhasJogador, sombras);

    function sincronizarLenteRaioXOverlay(ligado) {
        estado.raioXAtivo = ligado;
        const h = window.innerHeight || 720;
        const diametroPx = Math.round(controladorRaioX.focusRadius * 2 * h);
        xrayLens.style.width = `${diametroPx}px`;
        xrayLens.style.height = `${diametroPx}px`;
        xrayLens.style.opacity = ligado ? '1' : '0';
        xrayLens.style.transform = ligado ? 'translate(-50%, -50%) scale(1)' : 'translate(-50%, -50%) scale(0.86)';
    }

    function ativarPoder(slotIdx) {
        if (estaNoLimbo?.()) return;
        // Regra anti-duplo-clique acidental: não ativa enquanto um poder ainda está descarregando!
        if (estado.ativo) return;
        const idx = typeof slotIdx === 'number'
            ? slotIdx
            : estado.slots.findIndex(s => s.poderId && s.cargasRestantes > 0);
        if (idx < 0 || idx > 2) return;
        const slot = estado.slots[idx];
        if (!slot || !slot.poderId || slot.cargasRestantes <= 0) return;

        const info = CATALOGO_PODERES[slot.poderId];
        const agora = agoraMs();
        if (info.id === 'bomba_fumaca' && agora < estado.bombaFumacaDisponivelEmMs) return;
        const intervalo = info.intervaloSegundos ?? info.duracaoSegundos;
        slot.animacaoPendente = false;
        slot.ativo = true;
        slot.duracaoAtual = intervalo;
        slot.tempoRestante = intervalo;

        estado.slotAtivoIdx = idx;
        estado.poderId = info.id;
        estado.ativo = true;
        estado.duracaoAtual = intervalo;
        estado.tempoRestante = intervalo;
        estado.expiraEmMs = agora + intervalo * 1000;
        estado.cargasRestantes = slot.cargasRestantes;
        onSomAtivarPoder?.(info.id, estado.expiraEmMs - agoraMs());

        if (info.id === 'adrenalina') {
            estado.multiplicadorVelocidade = 1.4;
            speedAura.style.opacity = '1';
        } else if (info.id === 'invisibilidade') {
            controladorPredador.definirAtivo(true, false);
        } else if (info.id === 'raio_x') {
            controladorRaioX.definirAtivo(true);
            sincronizarLenteRaioXOverlay(true);
        } else if (info.id === 'bomba_fumaca') {
            estado.bombaFumacaDisponivelEmMs = estado.expiraEmMs;
            onAtivarBombaFumaca?.();
        } else if (info.id === 'clones') {
            estado.clonesAtivo = true;
            onAtivarClones?.(info.duracaoSegundos);
        } else if (info.id === 'supervelocidade') {
            estado.supervelocidadeAtiva = true;
            estado.escalaTempoMundo = 0.20;
            estado.multiplicadorVelocidade = 1.18;
            if (timeSlowAura) timeSlowAura.style.opacity = '1';
        }
        atualizarArcosUI();
    }

    function encerrarPoderAtual() {
        const idx = estado.slotAtivoIdx;
        const slot = idx >= 0 ? estado.slots[idx] : null;
        const tipo = estado.poderId;

        estado.ativo = false;
        estado.tempoRestante = 0;
        estado.expiraEmMs = 0;
        estado.slotAtivoIdx = -1;
        estado.poderId = null;

        if (slot) {
            slot.ativo = false;
            slot.tempoRestante = 0;
            slot.cargasRestantes = Math.max(0, slot.cargasRestantes - 1);
            if (slot.cargasRestantes <= 0) {
                slot.poderId = null;
            }
        }

        if (tipo === 'adrenalina') {
            estado.multiplicadorVelocidade = 1;
            speedAura.style.opacity = '0';
        } else if (tipo === 'invisibilidade') {
            controladorPredador.definirAtivo(false, false);
        } else if (tipo === 'raio_x') {
            controladorRaioX.definirAtivo(false);
            sincronizarLenteRaioXOverlay(false);
        } else if (tipo === 'clones') {
            estado.clonesAtivo = false;
            onEncerrarClones?.();
        } else if (tipo === 'supervelocidade') {
            estado.supervelocidadeAtiva = false;
            estado.escalaTempoMundo = 1;
            estado.multiplicadorVelocidade = 1;
            if (timeSlowAura) timeSlowAura.style.opacity = '0';
        }

        atualizarArcosUI();
    }

    function ouvirAtalhoPoder(e) {
        if (e.repeat) return;
        if (e.code === 'Digit1') ativarPoder(0);
        else if (e.code === 'Digit2') ativarPoder(1);
        else if (e.code === 'Digit3') ativarPoder(2);
        else if (e.code === 'KeyE') ativarPoder();
    }
    window.addEventListener('keydown', ouvirAtalhoPoder);
    scene.onDisposeObservable.addOnce(() => {
        window.removeEventListener('keydown', ouvirAtalhoPoder);
        cancelarTimers(timersColetaPoder);
        cancelarTimers(timersColetaAgua);
    });

    atualizarArcosUI();
    atualizarAguaUI();

    let ultimoSegArcoAtivo = -1;
    function atualizarArcoAtivoTick(slotIdx, slot) {
        const ui = slotsUI[slotIdx];
        if (!ui || !slot) return;
        const arcIdx = slot.cargasRestantes - 1;
        if (arcIdx < 0 || arcIdx > 2) return;
        const fracao = slot.duracaoAtual > 0 ? Math.max(0, Math.min(1, slot.tempoRestante / slot.duracaoAtual)) : 0;
        const len = Math.max(0.001, SEG * fracao);
        const segInt = Math.ceil(slot.tempoRestante);
        const textoMudou = segInt !== ultimoSegArcoAtivo;
        if (textoMudou) ultimoSegArcoAtivo = segInt;

        for (const alvo of ui.alvos) {
            alvo.arcsAtivos[arcIdx].setAttribute('stroke-dasharray', `${len.toFixed(2)} ${(CIRC - len).toFixed(2)}`);
            if (textoMudou) alvo.timer.textContent = `${segInt}s`;
        }
    }

    let tempo = 0;
    let ultimoSegRecargaFumaca = 0;
    function atualizar(dt, playerPosRaw, { atualizarDuracao = true } = {}) {
        tempo += dt;
        const agora = agoraMs();
        const playerPos = estaNoLimbo?.() ? null : playerPosRaw;
        if (playerPos) {
            ultimaPosicaoJogador = { x: playerPos.x, y: playerPos.y, z: playerPos.z };
        }

        // 0. Atualiza VFX 3D ativos de absorção (Object Pool — zero alocação!)
        if (vfxPoolEstado.ativo) {
            atualizarVfxAbsorcao(dt);
        }

        // 1. Anima e verifica coleta dos Cards Misteriosos (?)
        // Regra rígida: 3 bolinhas independentes — preenche o próximo slot vazio; se os 3 estiverem cheios, passa direto!
        const temSlotVazio = encontrarPrimeiroSlotVazio() !== -1;
        for (const item of cardsMapa) {
            if (item.respawnEmMs && agora < item.respawnEmMs) {
                continue;
            } else if (item.respawnEmMs) {
                item.respawnEmMs = 0;
                item.root.setEnabled(true);
                item.halo.setEnabled(true);
                item.feixe.setEnabled(true);
            }
            const ondaFlut = Math.sin(tempo * 2.8 + item.fase);
            item.root.rotation.y += dt * 1.85;
            item.root.position.y = item.baseY + ondaFlut * 0.14;
            item.orbita.rotation.y -= dt * 3.1;
            item.orbita.rotation.z = Math.sin(tempo * 1.7 + item.fase) * 0.25;

            // Pulso suave da luz dourada no chão + feixe vertical
            const escHalo = 0.94 + ondaFlut * 0.10;
            item.halo.scaling.set(escHalo, escHalo, 1);
            item.halo.visibility = 0.82 + ondaFlut * 0.16;
            item.feixe.visibility = 0.78 + ondaFlut * 0.20;

            if (!temSlotVazio || !playerPos) continue;

            const dx = playerPos.x - item.root.position.x;
            const dz = playerPos.z - item.root.position.z;
            if (dx * dx + dz * dz < 1.35 * 1.35) {
                const coletou = coletarPoderMisterioso({ x: item.root.position.x, y: item.groundY, z: item.root.position.z });
                if (coletou) {
                    item.root.setEnabled(false);
                    item.halo.setEnabled(false);
                    item.feixe.setEnabled(false);
                    item.respawnEmMs = agora + 18_000;
                }
            }
        }

        // 2. Anima e verifica coleta das Garrafinhas de Água
        // Regra rígida: 3/3 gotas cheias -> passa direto por dentro sem acontecer nada!
        for (const item of aguasMapa) {
            if (item.respawnEmMs && agora < item.respawnEmMs) {
                continue;
            } else if (item.respawnEmMs) {
                item.respawnEmMs = 0;
                item.root.setEnabled(true);
                item.halo.setEnabled(true);
                item.feixe.setEnabled(true);
            }
            const ondaFlut = Math.sin(tempo * 3.1 + item.fase);
            item.root.rotation.y += dt * 1.55;
            item.root.position.y = item.baseY + ondaFlut * 0.11;

            const escHalo = 0.92 + ondaFlut * 0.10;
            item.halo.scaling.set(escHalo, escHalo, 1);
            item.halo.visibility = 0.82 + ondaFlut * 0.16;
            item.feixe.visibility = 0.76 + ondaFlut * 0.20;

            const podePegarAgua = podeColetarAgua ? podeColetarAgua() : estado.aguaGotas < 3;
            if (!podePegarAgua || !playerPos) continue;

            const dx = playerPos.x - item.root.position.x;
            const dz = playerPos.z - item.root.position.z;
            if (dx * dx + dz * dz < 1.28 * 1.28) {
                item.root.setEnabled(false);
                item.halo.setEnabled(false);
                item.feixe.setEnabled(false);
                item.respawnEmMs = agora + 20_000;
                estado.aguaGotas = Math.min(3, estado.aguaGotas + 1);
                atualizarAguaUI();
                dispararVfxAbsorcao({ x: item.root.position.x, y: item.groundY, z: item.root.position.z }, '#1e90ff', 'agua');
                animarColetaAguaHUD(false);
                onColetarAgua?.(estado.aguaGotas);
            }
        }

        // 3. Atualiza shaders GLSL (Predador + Raio-X) e os prazos reais dos slots.
        estado.progressoInvisibilidade = controladorPredador.atualizar(dt, playerPos);
        controladorRaioX.atualizar(dt, playerPos);
        if (atualizarDuracao) atualizarDuracaoPoder();
    }

    function atualizarDuracaoPoder() {
        const agora = agoraMs();
        if (!estado.ativo && estado.bombaFumacaDisponivelEmMs > 0) {
            const recarga = Math.max(0, Math.ceil((estado.bombaFumacaDisponivelEmMs - agora) / 1000));
            if (recarga !== ultimoSegRecargaFumaca) {
                ultimoSegRecargaFumaca = recarga;
                atualizarArcosUI();
            }
            if (recarga === 0) estado.bombaFumacaDisponivelEmMs = 0;
        }
        if (estado.ativo && estado.slotAtivoIdx >= 0) {
            const slot = estado.slots[estado.slotAtivoIdx];
            const restanteSeg = Math.max(0, (estado.expiraEmMs - agora) / 1000);
            estado.tempoRestante = restanteSeg;
            if (slot) slot.tempoRestante = restanteSeg;
            if (restanteSeg <= 0) {
                ultimoSegArcoAtivo = -1;
                encerrarPoderAtual();
            } else {
                atualizarArcoAtivoTick(estado.slotAtivoIdx, slot);
            }
        }
    }

    function definirAguaGotas(qtd) {
        estado.aguaGotas = Math.max(0, Math.min(3, Math.round(qtd)));
        atualizarAguaUI();
    }

    function resetarParaRespawn() {
        if (estado.ativo) {
            encerrarPoderAtual();
        }
        for (let i = 0; i < estado.slots.length; i++) {
            estado.slots[i] = criarSlotVazio();
        }
        estado.slotAtivoIdx = -1;
        estado.poderId = null;
        estado.cargasRestantes = 0;
        estado.ativo = false;
        estado.tempoRestante = 0;
        estado.aguaGotas = 0;
        atualizarArcosUI();
        atualizarAguaUI();
    }

    function listarColetaveisAtivos() {
        const agora = performance.now();
        const lista = [];
        for (let i = 0; i < cardsMapa.length; i++) {
            const item = cardsMapa[i];
            if (item.respawnEmMs && agora < item.respawnEmMs) continue;
            lista.push({
                id: `poder_${i}`,
                tipo: 'poder',
                x: item.root.position.x,
                z: item.root.position.z,
            });
        }
        for (let i = 0; i < aguasMapa.length; i++) {
            const item = aguasMapa[i];
            if (item.respawnEmMs && agora < item.respawnEmMs) continue;
            lista.push({
                id: `agua_${i}`,
                tipo: 'agua',
                x: item.root.position.x,
                z: item.root.position.z,
            });
        }
        return lista;
    }

    function coletarItemPorBot(itemId) {
        if (typeof itemId !== 'string') return null;
        const agora = performance.now();
        if (itemId.startsWith('agua_')) {
            const idx = Number(itemId.slice(5));
            const item = aguasMapa[idx];
            if (!item || (item.respawnEmMs && agora < item.respawnEmMs)) return null;
            item.root.setEnabled(false);
            item.halo.setEnabled(false);
            item.feixe.setEnabled(false);
            item.respawnEmMs = agora + 20_000;
            dispararVfxAbsorcao({ x: item.root.position.x, y: item.groundY, z: item.root.position.z }, '#1e90ff', 'agua');
            return { tipo: 'agua' };
        }
        if (itemId.startsWith('poder_')) {
            const idx = Number(itemId.slice(6));
            const item = cardsMapa[idx];
            if (!item || (item.respawnEmMs && agora < item.respawnEmMs)) return null;
            item.root.setEnabled(false);
            item.halo.setEnabled(false);
            item.feixe.setEnabled(false);
            item.respawnEmMs = agora + 18_000;
            const poderId = PODERES_DOS_BOTS[Math.floor(Math.random() * PODERES_DOS_BOTS.length)];
            dispararVfxAbsorcao(
                { x: item.root.position.x, y: item.groundY, z: item.root.position.z },
                CATALOGO_PODERES[poderId]?.corHex || '#fde68a',
                'poder'
            );
            return { tipo: 'poder', poderId };
        }
        return null;
    }

    function ativarChuvaPoderes() {
        const pontosAvenidaCards = [
            [-2.4, -20],
            [2.4, -7],
            [-2.4, 7],
            [2.4, 20],
        ];
        cardsMapa.forEach((item, idx) => {
            if (!item.origPos) {
                item.origPos = { x: item.root.position.x, z: item.root.position.z, groundY: item.groundY };
            }
            const [ax, az] = pontosAvenidaCards[idx % pontosAvenidaCards.length];
            const p = encontrarPontoNaRua(ax, az);
            item.groundY = p.y;
            item.baseY = p.y + 1.08;
            item.root.position.set(p.x, item.baseY, p.z);
            item.halo.position.set(p.x, p.y + 0.04, p.z);
            item.feixe.position.set(p.x, p.y + 0.65, p.z);
            item.cooldown = 0;
            item.respawnEmMs = 0;
            item.root.setEnabled(true);
            item.halo.setEnabled(true);
            item.feixe.setEnabled(true);
        });

        const pontosAvenidaAguas = [
            [0.0, -14],
            [0.0, 14],
            [2.6, 0],
        ];
        aguasMapa.forEach((item, idx) => {
            if (!item.origPos) {
                item.origPos = { x: item.root.position.x, z: item.root.position.z, groundY: item.groundY };
            }
            const [ax, az] = pontosAvenidaAguas[idx % pontosAvenidaAguas.length];
            const p = encontrarPontoNaRua(ax, az);
            item.groundY = p.y;
            item.baseY = p.y + 0.88;
            item.root.position.set(p.x, item.baseY, p.z);
            item.halo.position.set(p.x, p.y + 0.04, p.z);
            item.feixe.position.set(p.x, p.y + 0.62, p.z);
            item.cooldown = 0;
            item.respawnEmMs = 0;
            item.root.setEnabled(true);
            item.halo.setEnabled(true);
            item.feixe.setEnabled(true);
        });
    }

    function encerrarChuvaPoderes() {
        cardsMapa.forEach(item => {
            if (!item.origPos) return;
            const { x, z, groundY } = item.origPos;
            item.groundY = groundY;
            item.baseY = groundY + 1.08;
            item.root.position.set(x, item.baseY, z);
            item.halo.position.set(x, groundY + 0.04, z);
            item.feixe.position.set(x, groundY + 0.65, z);
        });
        aguasMapa.forEach(item => {
            if (!item.origPos) return;
            const { x, z, groundY } = item.origPos;
            item.groundY = groundY;
            item.baseY = groundY + 0.88;
            item.root.position.set(x, item.baseY, z);
            item.halo.position.set(x, groundY + 0.04, z);
            item.feixe.position.set(x, groundY + 0.62, z);
        });
    }

    function trazerColetavelParaFrente(tipo, pos) {
        const lista = tipo === 'agua' ? aguasMapa : cardsMapa;
        const item = lista[0];
        if (!item || !pos) return;
        const groundY = pos.y ?? item.groundY ?? 0;
        item.groundY = groundY;
        item.baseY = groundY + (tipo === 'agua' ? 0.88 : 1.08);
        item.root.position.set(pos.x, item.baseY, pos.z);
        item.halo.position.set(pos.x, groundY + 0.04, pos.z);
        item.feixe.position.set(pos.x, groundY + (tipo === 'agua' ? 0.62 : 0.65), pos.z);
        item.cooldown = 0;
        item.respawnEmMs = 0;
        item.root.setEnabled(true);
        item.halo.setEnabled(true);
        item.feixe.setEnabled(true);
    }

    return {
        estado,
        atualizar,
        atualizarDuracaoPoder,
        ativarPoder,
        coletarPoderMisterioso,
        limparSlots,
        trazerColetavelParaFrente,
        definirAguaGotas,
        resetarParaRespawn,
        listarColetaveisAtivos,
        coletarItemPorBot,
        ativarChuvaPoderes,
        encerrarChuvaPoderes,
    };
}
