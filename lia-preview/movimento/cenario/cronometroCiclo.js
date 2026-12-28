/**
 * Cronômetro Regressivo de Ciclo Dia ↔ Noite (7 minutos por período) — HIDEFALL.
 *
 * - Conta sempre de trás para frente a partir de 07:00 (420 segundos).
 * - Quando o Dia chega em 00:00, ativa automaticamente o Modo Noite e reinicia 07:00.
 * - Quando a Noite chega em 00:00, volta automaticamente para o Modo Dia e reinicia 07:00.
 * - Não altera o céu procedural nem dispara eventos noturnos (zumbi/abdução) nesta etapa.
 */

export function criarCronometroCiclo({ duracaoSegundos = 7 * 60, onTrocarPeriodo } = {}) {
    const estado = {
        periodo: 'dia', // 'dia' | 'noite'
        tempoRestante: duracaoSegundos,
        duracaoSegundos,
        ciclosCompletos: 0,
        pausado: false,
    };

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
                gap: 7px;
                padding: 5px 13px;
                border-radius: 9999px;
                background: rgba(10, 15, 30, 0.72);
                backdrop-filter: blur(10px);
                -webkit-backdrop-filter: blur(10px);
                border: 1px solid rgba(253, 224, 71, 0.35);
                box-shadow: 0 6px 20px rgba(0, 0, 0, 0.38);
                color: #f8fafc;
                font-family: 'Inter', system-ui, sans-serif;
                pointer-events: none;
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
            #hfClockIcon { font-size: 13px; line-height: 1; }
            #hfClockLabel {
                font-size: 10px;
                font-weight: 800;
                letter-spacing: 0.14em;
                text-transform: uppercase;
                color: #fde68a;
            }
            #hfClockPill.noite #hfClockLabel { color: #c4b5fd; }
            #hfClockTime {
                font-size: 13px;
                font-weight: 900;
                font-variant-numeric: tabular-nums;
                letter-spacing: 0.06em;
                color: #ffffff;
            }
            #hfClockBanner {
                position: fixed;
                top: 62px;
                left: 50%;
                transform: translateX(-50%) translateY(-8px) scale(0.92);
                z-index: 44;
                pointer-events: none;
                opacity: 0;
                padding: 9px 22px;
                border-radius: 9999px;
                background: rgba(10, 15, 30, 0.88);
                border: 1.5px solid rgba(167, 139, 250, 0.75);
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.55);
                color: #fff;
                font-size: 12px;
                font-weight: 900;
                letter-spacing: 0.14em;
                text-transform: uppercase;
                transition: opacity 320ms ease, transform 320ms ease;
            }
            #hfClockBanner.visivel {
                opacity: 1;
                transform: translateX(-50%) translateY(0) scale(1);
            }
            @keyframes hfClockPulse {
                0%, 100% { transform: translateX(-50%) scale(1); }
                50% { transform: translateX(-50%) scale(1.04); }
            }
        </style>
        <div id="hfClockPill" role="timer" aria-label="Tempo do ciclo dia e noite">
            <span id="hfClockIcon">☀️</span>
            <span id="hfClockLabel">DIA</span>
            <span id="hfClockTime">07:00</span>
        </div>
        <div id="hfClockBanner" aria-live="polite"></div>
    `;
    document.body.appendChild(root);

    const pill = root.querySelector('#hfClockPill');
    const iconEl = root.querySelector('#hfClockIcon');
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
        if (timerBanner) clearTimeout(timerBanner);
        if (periodo === 'noite') {
            bannerEl.textContent = '🌙 A NOITE CHEGOU · 07:00';
            bannerEl.style.borderColor = 'rgba(167, 139, 250, 0.8)';
        } else {
            bannerEl.textContent = '☀️ O DIA AMANHECEU · 07:00';
            bannerEl.style.borderColor = 'rgba(253, 224, 71, 0.8)';
        }
        bannerEl.classList.add('visivel');
        timerBanner = setTimeout(() => bannerEl.classList.remove('visivel'), 3200);
    }

    function sincronizarUI() {
        const ehNoite = estado.periodo === 'noite';
        pill.classList.toggle('noite', ehNoite);
        pill.classList.toggle('alerta', estado.tempoRestante <= 15);
        iconEl.textContent = ehNoite ? '🌙' : '☀️';
        labelEl.textContent = ehNoite ? 'NOITE' : 'DIA';
        const segAtual = Math.max(0, Math.ceil(estado.tempoRestante));
        if (segAtual !== ultimoSegundoRender) {
            ultimoSegundoRender = segAtual;
            timeEl.textContent = formatarMMSS(segAtual);
        }
    }

    function definirPeriodo(novoPeriodo, exibirAviso = false) {
        estado.periodo = novoPeriodo === 'noite' ? 'noite' : 'dia';
        estado.tempoRestante = estado.duracaoSegundos;
        ultimoSegundoRender = -1;
        sincronizarUI();
        onTrocarPeriodo?.(estado.periodo);
        if (exibirAviso) mostrarAvisoPeriodo(estado.periodo);
    }

    function atualizar(dt) {
        if (estado.pausado) return;
        estado.tempoRestante -= dt;
        if (estado.tempoRestante <= 0) {
            const proximo = estado.periodo === 'dia' ? 'noite' : 'dia';
            if (proximo === 'dia') estado.ciclosCompletos++;
            definirPeriodo(proximo, true);
            return;
        }
        sincronizarUI();
    }

    sincronizarUI();

    return {
        estado,
        atualizar,
        definirPeriodo,
    };
}
