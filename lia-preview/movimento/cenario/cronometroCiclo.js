/**
 * Cronômetro Regressivo de Ciclo Dia ↔ Noite (7 minutos por período) — HIDEFALL.
 *
 * - Baseado em Timestamp real (`agoraMs()`), 100% independente de FPS (15 FPS = 60 FPS).
 * - Conta sempre de trás para frente a partir de 07:00 (420 segundos).
 * - Quando o Dia chega em 00:00, ativa automaticamente o Modo Noite e reinicia 07:00.
 * - Pronto para Supabase: basta chamar `sincronizarInicioPartida(startedAtMs)` com o timestamp
 *   da partida (`matches.started_at`) para todos os celulares exibirem o mesmo segundo exato.
 */

import { agoraMs } from './relogioSincronizado.js';

export function criarCronometroCiclo({
    duracaoSegundos = 7 * 60,
    inicioPartidaMs = null,
    papelJogador = null,
    encerrarNoFimDaNoite = false,
    onTrocarPeriodo,
} = {}) {
    const duracaoMs = duracaoSegundos * 1000;
    const estado = {
        periodo: 'dia', // 'dia' | 'noite'
        tempoRestante: duracaoSegundos,
        duracaoSegundos,
        inicioPartidaMs: inicioPartidaMs ?? agoraMs(),
        ciclosCompletos: 0,
        pausado: false,
        encerrarNoFimDaNoite: Boolean(encerrarNoFimDaNoite),
    };

    const ehCacador = papelJogador === 'cacador';
    const textoPapel = papelJogador ? (ehCacador ? 'CAÇADOR' : 'FUGITIVO') : '';

    const root = document.createElement('div');
    root.id = 'hidefallCycleClock';
    root.innerHTML = `
        <style>
            #hfClockPill {
                position: fixed;
                top: max(12px, env(safe-area-inset-top));
                left: 50%;
                transform: translateX(-50%);
                z-index: 26;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 7px;
                padding: 5px 14px;
                border-radius: 9999px;
                background: rgba(10, 15, 30, 0.86);
                border: 1px solid rgba(253, 224, 71, 0.38);
                box-shadow: 0 6px 20px rgba(0, 0, 0, 0.42);
                color: #f8fafc;
                font-family: 'Inter', system-ui, sans-serif;
                pointer-events: none;
                white-space: nowrap;
                transition: border-color 300ms ease, box-shadow 300ms ease;
            }
            #hfClockPill.noite {
                border-color: rgba(167, 139, 250, 0.55);
                box-shadow: 0 6px 22px rgba(91, 33, 182, 0.38);
            }
            #hfClockPill.alerta {
                border-color: rgba(251, 146, 60, 0.85);
                animation: hfClockPulse 0.9s ease-in-out infinite;
            }
            #hfClockLabel {
                display: inline-block;
                width: 38px;
                text-align: right;
                font-size: 10px;
                font-weight: 800;
                letter-spacing: 0.14em;
                text-transform: uppercase;
                color: #fde68a;
            }
            #hfClockPill.noite #hfClockLabel { color: #c4b5fd; }
            #hfClockTime {
                display: inline-block;
                width: 44px;
                text-align: center;
                font-size: 13px;
                font-weight: 900;
                font-variant-numeric: tabular-nums;
                font-feature-settings: "tnum" 1;
                letter-spacing: 0.04em;
                color: #ffffff;
            }
            #hfClockSep {
                width: 1px;
                height: 11px;
                background: rgba(255, 255, 255, 0.22);
            }
            #hfClockRole {
                display: inline-block;
                min-width: 62px;
                text-align: center;
                font-size: 10px;
                font-weight: 900;
                letter-spacing: 0.12em;
                text-transform: uppercase;
                color: ${ehCacador ? '#fbbf24' : '#38bdf8'};
            }
            #hfClockBanner {
                position: fixed;
                top: max(50px, calc(env(safe-area-inset-top) + 42px));
                left: 50%;
                transform: translateX(-50%) translateY(-6px);
                z-index: 44;
                pointer-events: none;
                opacity: 0;
                padding: 5px 18px;
                background: linear-gradient(90deg, rgba(10,16,32,0) 0%, rgba(10,16,32,0.88) 18%, rgba(10,16,32,0.88) 82%, rgba(10,16,32,0) 100%);
                color: #fff;
                font-size: 10px;
                font-weight: 900;
                letter-spacing: 0.13em;
                text-transform: uppercase;
                white-space: nowrap;
                transition: opacity 280ms ease, transform 280ms ease;
                --hf-clock-line: rgba(167, 139, 250, 0.75);
            }
            #hfClockBanner::before,
            #hfClockBanner::after {
                content: '';
                position: absolute;
                left: 0;
                right: 0;
                height: 1px;
                background: linear-gradient(90deg, rgba(0,0,0,0) 0%, var(--hf-clock-line) 20%, var(--hf-clock-line) 80%, rgba(0,0,0,0) 100%);
            }
            #hfClockBanner::before { top: 0; }
            #hfClockBanner::after { bottom: 0; }
            #hfClockBanner.visivel {
                opacity: 1;
                transform: translateX(-50%) translateY(0);
            }
            @keyframes hfClockPulse {
                0%, 100% { transform: translateX(-50%) scale(1); }
                50% { transform: translateX(-50%) scale(1.03); }
            }
        </style>
        <div id="hfClockPill" role="timer" aria-label="Tempo do ciclo dia e noite">
            <span id="hfClockLabel">DIA</span>
            <span id="hfClockTime">07:00</span>
            ${textoPapel ? `<span id="hfClockSep" aria-hidden="true"></span><span id="hfClockRole">${textoPapel}</span>` : ''}
        </div>
        <div id="hfClockBanner" aria-live="polite"></div>
    `;
    document.body.appendChild(root);

    const pill = root.querySelector('#hfClockPill');
    const labelEl = root.querySelector('#hfClockLabel');
    const timeEl = root.querySelector('#hfClockTime');
    const bannerEl = root.querySelector('#hfClockBanner');

    let ultimoSegundoRender = -1;
    let timerBanner = 0;

    function formatarMMSS(segundos) {
        const s = Math.max(0, Math.ceil(segundos));
        const min = Math.floor(s / 60);
        const seg = s % 60;
        return `${String(min).padStart(2, '0')}:${String(seg).padStart(2, '0')}`;
    }

    function mostrarAvisoPeriodo(periodo) {
        const ehNoite = periodo === 'noite';
        if (typeof window.__hidefallBannerCentral === 'function') {
            window.__hidefallBannerCentral({
                titulo: ehNoite ? 'A NOITE CHEGOU' : 'O DIA AMANHECEU',
                subtitulo: '07:00',
                corTexto: ehNoite ? '#c4b5fd' : '#fde047',
                corLinha: ehNoite ? 'rgba(167, 139, 250, 0.85)' : 'rgba(253, 224, 71, 0.85)',
                duracaoMs: 3200,
            });
            return;
        }
        if (timerBanner) clearTimeout(timerBanner);
        if (ehNoite) {
            bannerEl.textContent = 'A NOITE CHEGOU · 07:00';
            bannerEl.style.setProperty('--hf-clock-line', 'rgba(167, 139, 250, 0.8)');
        } else {
            bannerEl.textContent = 'O DIA AMANHECEU · 07:00';
            bannerEl.style.setProperty('--hf-clock-line', 'rgba(253, 224, 71, 0.8)');
        }
        bannerEl.classList.add('visivel');
        timerBanner = setTimeout(() => bannerEl.classList.remove('visivel'), 3200);
    }

    function sincronizarUI() {
        const ehNoite = estado.periodo === 'noite';
        pill.classList.toggle('noite', ehNoite);
        pill.classList.toggle('alerta', estado.tempoRestante <= 15);
        labelEl.textContent = ehNoite ? 'NOITE' : 'DIA';
        const segAtual = Math.max(0, Math.ceil(estado.tempoRestante));
        if (segAtual !== ultimoSegundoRender) {
            ultimoSegundoRender = segAtual;
            timeEl.textContent = formatarMMSS(segAtual);
        }
    }

    function sincronizarInicioPartida(startedAtMs) {
        if (!Number.isFinite(startedAtMs)) return;
        estado.inicioPartidaMs = startedAtMs;
        ultimoSegundoRender = -1;
        atualizar(0, false);
    }

    function definirPeriodo(novoPeriodo, exibirAviso = false) {
        const alvo = novoPeriodo === 'noite' ? 'noite' : 'dia';
        // Reposiciona o marco de início para o período escolhido começar exatamente em 07:00
        estado.inicioPartidaMs = alvo === 'noite' ? agoraMs() - duracaoMs : agoraMs();
        estado.periodo = alvo;
        estado.tempoRestante = estado.duracaoSegundos;
        ultimoSegundoRender = -1;
        sincronizarUI();
        onTrocarPeriodo?.(estado.periodo);
        if (exibirAviso) mostrarAvisoPeriodo(estado.periodo);
    }

    function atualizar(_dt, permitirAviso = true) {
        if (estado.pausado) return;
        const decorridoMs = Math.max(0, agoraMs() - estado.inicioPartidaMs);

        // Regra oficial: ao finalizar a Noite em partida, o tempo congela em NOITE 00:00 (não amanhece o Dia!)
        if (estado.encerrarNoFimDaNoite && decorridoMs >= duracaoMs * 2) {
            estado.periodo = 'noite';
            estado.tempoRestante = 0;
            estado.ciclosCompletos = 1;
            estado.pausado = true;
            ultimoSegundoRender = -1;
            sincronizarUI();
            return;
        }

        const indicePeriodo = Math.floor(decorridoMs / duracaoMs);
        const novoPeriodo = indicePeriodo % 2 === 0 ? 'dia' : 'noite';
        const restoMs = duracaoMs - (decorridoMs % duracaoMs);

        estado.tempoRestante = restoMs / 1000;
        estado.ciclosCompletos = Math.floor(indicePeriodo / 2);

        if (novoPeriodo !== estado.periodo) {
            estado.periodo = novoPeriodo;
            ultimoSegundoRender = -1;
            onTrocarPeriodo?.(estado.periodo);
            if (permitirAviso) mostrarAvisoPeriodo(estado.periodo);
        }
        sincronizarUI();
    }

    sincronizarUI();

    return {
        estado,
        atualizar,
        definirPeriodo,
        sincronizarInicioPartida,
    };
}
