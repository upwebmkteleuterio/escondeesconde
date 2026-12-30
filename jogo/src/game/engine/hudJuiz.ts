/**
 * HUD do Juiz Onisciente — HIDEFALL.
 *
 * Renderiza três elementos leves de zero impacto em GPU/FPS:
 * 1. Bandeja de Medalhas Conquistadas (`#hfMedalTray`) no topo esquerdo, logo abaixo de Vida → Estamina → Água:
 *    - Quando o jogador conquista uma medalha, o pop-up aparece e a medalha voa ("é sugada") até a bandeja com `×N`.
 * 2. Ranking Vivo v2 (`#hfLiveRanking`) no topo direito, compartilhando exatamente o mesmo slot do aviso da direita:
 *    - Aguarda os avisos de captura saírem para aparecer no mesmo lugar, nunca empilhando sobre os botões de poder!
 * 3. Pop-up de Medalha / Alerta de Portal Vermelho com linhas superior e inferior em gradiente transparente.
 */

import { REGRAS_JUIZ_PADRAO } from '@/game/engine/regrasJuiz';
import type { EventoMedalhaJuiz, MedalhaId, ParticipanteSnapshotJuiz } from '@/game/engine/juizOnisciente';

const BASE_URL = (import.meta.env.BASE_URL || '/app/').replace(/\/?$/, '/');

export const ICONES_MEDALHA: Record<MedalhaId, string> = {
    furtividade_ativa: `${BASE_URL}img/medalhas/furtividade-ativa.webp`,
    fuga_restauracao: `${BASE_URL}img/medalhas/fuga-limpa.webp`,
    fuga_no_limite: `${BASE_URL}img/medalhas/fuga-no-limite.webp`,
    coletor_ousado: `${BASE_URL}img/medalhas/coletor-ousado.webp`,
    visao_de_aguia: `${BASE_URL}img/medalhas/visao-de-aguia.webp`,
    golpe_de_poder: `${BASE_URL}img/medalhas/golpe-de-poder.webp`,
    emboscada_dimensional: `${BASE_URL}img/medalhas/emboscada-dimensional.webp`,
    sexto_sentido: `${BASE_URL}img/medalhas/sexto-sentido.webp`,
};

export interface OpcoesBannerCentral {
    titulo: string;
    subtitulo?: string;
    corTexto?: string;
    corLinha?: string;
    duracaoMs?: number;
}

export interface HudJuizInstancia {
    mostrarBandeja: () => void;
    mostrarBannerCentral: (opcoes: OpcoesBannerCentral) => void;
    mostrarRankingVivo: (ordenados: ParticipanteSnapshotJuiz[]) => void;
    mostrarMedalha: (ev: EventoMedalhaJuiz) => void;
    mostrarAvisoPortalVermelho: (texto: string) => void;
    mostrarAvisoChuvaPoderes: (duracaoSeg: number) => void;
    destruir: () => void;
}

export function criarHudJuiz(
    papelJogador: 'cacador' | 'fugitivo' = 'fugitivo',
    iniciarOculto = false,
    mostrarTodasNaBandeja = false
): HudJuizInstancia {
    document.getElementById('hfJuizHudRoot')?.remove();

    // Pré-carrega todos os ícones WebP de medalhas para aparecerem instantaneamente no pop-up e na bandeja
    for (const url of Object.values(ICONES_MEDALHA)) {
        const pre = new Image();
        pre.decoding = 'async';
        pre.src = url;
    }

    const medalhasDoPapel: MedalhaId[] = mostrarTodasNaBandeja
        ? [
              'furtividade_ativa',
              'fuga_restauracao',
              'fuga_no_limite',
              'coletor_ousado',
              'visao_de_aguia',
              'golpe_de_poder',
              'emboscada_dimensional',
              'sexto_sentido',
          ]
        : papelJogador === 'cacador'
          ? ['visao_de_aguia', 'golpe_de_poder', 'emboscada_dimensional', 'sexto_sentido']
          : ['furtividade_ativa', 'fuga_restauracao', 'fuga_no_limite', 'coletor_ousado'];

    const root = document.createElement('div');
    root.id = 'hfJuizHudRoot';
    root.innerHTML = `
        <style>
            #hfJuizHudRoot {
                position: fixed;
                inset: 0;
                pointer-events: none;
                z-index: 65;
                font-family: 'Inter', system-ui, sans-serif;
            }
            /* Bandeja de Medalhas Conquistadas no topo esquerdo (abaixo de Vida -> Estamina -> Água) */
            #hfMedalTray {
                position: fixed;
                left: max(16px, env(safe-area-inset-left));
                top: max(102px, calc(env(safe-area-inset-top) + 92px));
                display: flex;
                flex-wrap: wrap;
                max-width: 150px;
                align-items: center;
                gap: 6px;
                z-index: 25;
                opacity: ${iniciarOculto ? '0' : '1'};
                transition: opacity 280ms ease;
            }
            #hfMedalTray.visivel {
                opacity: 1;
            }
            .hf-tray-medal {
                position: relative;
                width: 30px;
                height: 30px;
                border-radius: 9px;
                background: rgba(10, 16, 32, 0.78);
                border: 1px solid rgba(251, 191, 36, 0.55);
                display: flex;
                align-items: center;
                justify-content: center;
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
                transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 240ms ease, filter 260ms ease, opacity 260ms ease, border-color 260ms ease;
            }
            .hf-tray-medal.bloqueada {
                border-color: rgba(255, 255, 255, 0.14);
                filter: grayscale(1);
                opacity: 0.36;
                box-shadow: none;
            }
            .hf-tray-medal.pulso {
                transform: scale(1.22);
                box-shadow: 0 0 18px rgba(251, 191, 36, 0.85);
            }
            .hf-tray-medal img {
                width: 24px;
                height: 24px;
                object-fit: contain;
                display: block;
            }
            .hf-tray-qty {
                position: absolute;
                right: -5px;
                bottom: -4px;
                padding: 1px 4px;
                border-radius: 9999px;
                background: #0d162c;
                border: 1px solid rgba(251, 191, 36, 0.85);
                color: #fde68a;
                font-size: 8px;
                font-weight: 900;
                line-height: 1.1;
            }
            /* Medalha voando (efeito de sucção do centro até a bandeja no topo esquerdo) */
            .hf-fly-medal {
                position: fixed;
                left: 50%;
                top: 22dvh;
                width: 42px;
                height: 42px;
                margin-left: -21px;
                margin-top: -21px;
                z-index: 60;
                pointer-events: none;
                will-change: transform, opacity;
                transition: transform 520ms cubic-bezier(0.22, 1, 0.36, 1), opacity 520ms ease;
            }
            .hf-fly-medal img {
                width: 100%;
                height: 100%;
                object-fit: contain;
                filter: drop-shadow(0 0 12px rgba(251, 191, 36, 0.85));
            }

            /* Ranking Vivo v2: compartilha EXATAMENTE o mesmo slot do aviso da direita (68px do topo) — nunca encosta nos poderes! */
            #hfLiveRanking {
                position: fixed;
                top: max(68px, calc(env(safe-area-inset-top) + 64px));
                right: max(14px, env(safe-area-inset-right));
                display: flex;
                flex-direction: column;
                align-items: flex-end;
                gap: 5px;
                opacity: 0;
                transform: translateX(12px);
                transition: opacity 240ms ease, transform 240ms ease;
            }
            #hfLiveRanking.visivel {
                opacity: 1;
                transform: translateX(0);
            }
            .hf-rank-row {
                display: inline-flex;
                align-items: center;
                gap: 8px;
                min-width: 132px;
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
            }
            .hf-rank-bar {
                width: 2.5px;
                height: 13px;
                border-radius: 9999px;
                flex-shrink: 0;
            }
            .hf-rank-row.pos-1 .hf-rank-bar { background: #fbbf24; box-shadow: 0 0 7px rgba(251,191,36,0.75); }
            .hf-rank-row.pos-1 .hf-rank-pos { color: #fde68a; }
            .hf-rank-row.pos-2 .hf-rank-bar { background: #cbd5e1; }
            .hf-rank-row.pos-2 .hf-rank-pos { color: #e2e8f0; }
            .hf-rank-row.pos-3 .hf-rank-bar { background: #d97706; }
            .hf-rank-row.pos-3 .hf-rank-pos { color: #fdba74; }
            .hf-rank-row.eh-voce { border-color: rgba(251, 191, 36, 0.48); }
            .hf-rank-name { flex: 1; text-align: left; }
            .hf-rank-delta { font-size: 9px; font-weight: 900; }
            .hf-rank-delta.up { color: #34d399; }
            .hf-rank-delta.down { color: #fb7185; }

            /* Pop-up de Medalha Conquistada (faixa compacta com bordas em gradiente transparente) */
            #hfMedalPopup {
                position: fixed;
                top: max(18dvh, calc(env(safe-area-inset-top) + 74px));
                left: 50%;
                transform: translateX(-50%) translateY(-8px);
                display: inline-flex;
                align-items: center;
                gap: 10px;
                padding: 7px 22px 7px 14px;
                background: linear-gradient(90deg, rgba(10,16,32,0) 0%, rgba(10,16,32,0.92) 15%, rgba(10,16,32,0.92) 85%, rgba(10,16,32,0) 100%);
                opacity: 0;
                transition: opacity 260ms ease, transform 260ms ease;
                white-space: nowrap;
                --hf-medal-line: rgba(251, 191, 36, 0.78);
            }
            #hfMedalPopup::before,
            #hfMedalPopup::after {
                content: '';
                position: absolute;
                left: 0;
                right: 0;
                height: 1px;
                background: linear-gradient(90deg, rgba(0,0,0,0) 0%, var(--hf-medal-line) 20%, var(--hf-medal-line) 80%, rgba(0,0,0,0) 100%);
            }
            #hfMedalPopup::before { top: 0; }
            #hfMedalPopup::after { bottom: 0; }
            #hfMedalPopup.visivel {
                opacity: 1;
                transform: translateX(-50%) translateY(0);
            }
            .hf-medal-img-wrap {
                position: relative;
                width: 32px;
                height: 32px;
                flex-shrink: 0;
            }
            .hf-medal-img {
                width: 32px;
                height: 32px;
                object-fit: contain;
                display: block;
            }
            .hf-medal-qty {
                position: absolute;
                right: -5px;
                bottom: -3px;
                padding: 1px 4px;
                border-radius: 9999px;
                background: #0f172a;
                border: 1px solid rgba(251, 191, 36, 0.85);
                color: #fde68a;
                font-size: 9px;
                font-weight: 900;
                line-height: 1.1;
            }
            .hf-medal-text {
                display: flex;
                flex-direction: column;
                align-items: flex-start;
                line-height: 1.15;
            }
            .hf-medal-title {
                font-size: 11px;
                font-weight: 900;
                letter-spacing: 0.12em;
                color: #fde68a;
                text-transform: uppercase;
            }
            .hf-medal-sub {
                font-size: 9px;
                font-weight: 700;
                letter-spacing: 0.06em;
                color: #cbd5e1;
            }
            /* Motor Único de Avisos Centrais (mesma altura, fonte e bordas em gradiente transparente para TODOS os avisos!) */
            #hfCentralBanner {
                position: fixed;
                top: max(24dvh, calc(env(safe-area-inset-top) + 92px));
                left: 50%;
                transform: translateX(-50%) translateY(-6px);
                z-index: 50;
                pointer-events: none;
                opacity: 0;
                max-width: 92vw;
                padding: 7px 22px;
                background: linear-gradient(90deg, rgba(10,16,32,0) 0%, rgba(10,16,32,0.88) 18%, rgba(10,16,32,0.88) 82%, rgba(10,16,32,0) 100%);
                font-family: 'Inter', system-ui, sans-serif;
                text-align: center;
                white-space: nowrap;
                transition: opacity 280ms ease, transform 280ms ease;
                --hf-central-line: rgba(251, 191, 36, 0.8);
            }
            #hfCentralBanner::before,
            #hfCentralBanner::after {
                content: '';
                position: absolute;
                left: 0;
                right: 0;
                height: 1px;
                background: linear-gradient(90deg, rgba(0,0,0,0) 0%, var(--hf-central-line) 20%, var(--hf-central-line) 80%, rgba(0,0,0,0) 100%);
            }
            #hfCentralBanner::before { top: 0; }
            #hfCentralBanner::after { bottom: 0; }
            #hfCentralBanner.visivel {
                opacity: 1;
                transform: translateX(-50%) translateY(0);
            }
            .hf-central-title {
                font-size: clamp(11px, 2.2vw, 15px);
                font-weight: 900;
                letter-spacing: 0.12em;
                text-transform: uppercase;
            }
            .hf-central-sub {
                font-size: clamp(10px, 1.9vw, 13px);
                font-weight: 800;
                letter-spacing: 0.1em;
                text-transform: uppercase;
                color: #f8fafc;
            }
        </style>
        <div id="hfMedalTray" aria-label="Medalhas conquistadas na rodada"></div>
        <div id="hfLiveRanking" aria-live="polite" aria-label="Ranking ao vivo da rodada"></div>
        <div id="hfCentralBanner" role="status" aria-live="polite"></div>
        <div id="hfMedalPopup" aria-live="polite"></div>
    `;
    document.body.appendChild(root);

    const trayEl = root.querySelector('#hfMedalTray') as HTMLElement;
    const rankEl = root.querySelector('#hfLiveRanking') as HTMLElement;
    const centralEl = root.querySelector('#hfCentralBanner') as HTMLElement;
    const medalEl = root.querySelector('#hfMedalPopup') as HTMLElement;

    const medalhasNaBandeja = new Map<MedalhaId, number>();
    let ultimoMapaPos = new Map<string, number>();
    let timerRankDelay = 0;
    let timerRankHide = 0;
    let timerMedalHide = 0;
    let timerFly = 0;

    function normalizarSlotMedalha(id: MedalhaId): MedalhaId {
        return id;
    }

    function atualizarBandeja(idDestaque?: MedalhaId): void {
        const slotDestaque = idDestaque ? normalizarSlotMedalha(idDestaque) : undefined;
        trayEl.innerHTML = medalhasDoPapel
            .map(id => {
                const qtd = medalhasNaBandeja.get(id) || 0;
                const src = ICONES_MEDALHA[id] || ICONES_MEDALHA.furtividade_ativa;
                const clsEstado = qtd > 0 ? '' : ' bloqueada';
                const clsPulso = id === slotDestaque ? ' pulso' : '';
                const badgeQtd = qtd > 0 ? `<span class="hf-tray-qty">×${qtd}</span>` : '';
                return `
                    <div class="hf-tray-medal${clsEstado}${clsPulso}" data-medal="${id}">
                        <img src="${src}" alt="${id}" />
                        ${badgeQtd}
                    </div>
                `;
            })
            .join('');
        if (slotDestaque) {
            window.setTimeout(() => {
                trayEl.querySelector(`[data-medal="${slotDestaque}"]`)?.classList.remove('pulso');
            }, 340);
        }
    }

    // Renderiza imediatamente desde o início da partida as medalhas do papel em cinza (0 conquistadas)
    atualizarBandeja();

    function animarSuccaoMedalha(medalhaId: MedalhaId, imgSrc: string): void {
        const slotId = normalizarSlotMedalha(medalhaId);
        const slotEl = trayEl.querySelector(`[data-medal="${slotId}"]`) as HTMLElement | null;
        const voadora = document.createElement('div');
        voadora.className = 'hf-fly-medal';
        voadora.innerHTML = `<img src="${imgSrc}" alt="" />`;
        root.appendChild(voadora);

        const rectAlvo = (slotEl || trayEl).getBoundingClientRect();
        const destinoX = rectAlvo.left + rectAlvo.width * 0.5;
        const destinoY = rectAlvo.top + rectAlvo.height * 0.5;
        const origemX = window.innerWidth * 0.5;
        const origemY = window.innerHeight * 0.22;
        const dx = destinoX - origemX;
        const dy = destinoY - origemY;

        requestAnimationFrame(() => {
            voadora.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(0.55)`;
            voadora.style.opacity = '0.25';
        });

        window.setTimeout(() => {
            voadora.remove();
            atualizarBandeja(slotId);
        }, 520);
    }

    function exibirRankingQuandoAvisosSairem(ordenados: ParticipanteSnapshotJuiz[], tentativasRestantes: number): void {
        const feedEl = document.getElementById('hfThirdPartyFeed');
        const temAvisoVisivel = Boolean(feedEl && feedEl.querySelector('.hf-feed-chip.visivel'));
        if (temAvisoVisivel && tentativasRestantes > 0) {
            timerRankDelay = window.setTimeout(() => {
                exibirRankingQuandoAvisosSairem(ordenados, tentativasRestantes - 1);
            }, 350);
            return;
        }

        const top3 = ordenados.slice(0, 3);
        const novoMapa = new Map<string, number>();
        ordenados.forEach((p, idx) => novoMapa.set(p.id, idx + 1));

        rankEl.innerHTML = top3
            .map((p, idx) => {
                const pos = idx + 1;
                const prev = ultimoMapaPos.get(p.id);
                let deltaHtml = '';
                if (typeof prev === 'number' && prev !== pos) {
                    deltaHtml =
                        pos < prev
                            ? '<span class="hf-rank-delta up">▲</span>'
                            : '<span class="hf-rank-delta down">▼</span>';
                }
                const clsVoce = p.ehLocal ? ' eh-voce' : '';
                return `
                    <div class="hf-rank-row pos-${pos}${clsVoce}">
                        <span class="hf-rank-bar" aria-hidden="true"></span>
                        <span class="hf-rank-pos">${pos}º</span>
                        <span class="hf-rank-name">${p.nome}</span>
                        ${deltaHtml}
                    </div>
                `;
            })
            .join('');
        ultimoMapaPos = novoMapa;
        rankEl.classList.add('visivel');

        timerRankHide = window.setTimeout(() => {
            rankEl.classList.remove('visivel');
        }, REGRAS_JUIZ_PADRAO.rankingVivo.duracaoExibicaoMs);
    }

    function mostrarRankingVivo(ordenados: ParticipanteSnapshotJuiz[]): void {
        if (!ordenados.length) return;
        if (timerRankDelay) window.clearTimeout(timerRankDelay);
        if (timerRankHide) window.clearTimeout(timerRankHide);

        timerRankDelay = window.setTimeout(() => {
            // Aguarda os avisos da direita saírem para ocupar o mesmo espaço sem nunca encostar nos poderes!
            exibirRankingQuandoAvisosSairem(ordenados, 10);
        }, REGRAS_JUIZ_PADRAO.rankingVivo.atrasoAposCapturaMs);
    }

    const filaMedalhas: EventoMedalhaJuiz[] = [];
    let exibindoMedalha = false;

    function processarFilaMedalhas(): void {
        if (exibindoMedalha || filaMedalhas.length === 0) return;
        const ev = filaMedalhas.shift()!;
        exibindoMedalha = true;

        const imgSrc = ICONES_MEDALHA[ev.medalhaId] || ICONES_MEDALHA.furtividade_ativa;
        const qtyBadge = ev.quantidade > 1 ? `<span class="hf-medal-qty">×${ev.quantidade}</span>` : '';
        const corLinha =
            ev.medalhaId === 'furtividade_ativa'
                ? 'rgba(56, 189, 248, 0.8)'
                : ev.medalhaId === 'fuga_no_limite' || ev.medalhaId === 'fuga_restauracao'
                  ? 'rgba(52, 211, 153, 0.82)'
                  : 'rgba(251, 191, 36, 0.82)';

        const slotKey = normalizarSlotMedalha(ev.medalhaId);
        medalhasNaBandeja.set(slotKey, (medalhasNaBandeja.get(slotKey) || 0) + 1);

        medalEl.style.setProperty('--hf-medal-line', corLinha);
        medalEl.innerHTML = `
            <div class="hf-medal-img-wrap">
                <img class="hf-medal-img" src="${imgSrc}" alt="${ev.titulo}" />
                ${qtyBadge}
            </div>
            <div class="hf-medal-text">
                <span class="hf-medal-title">${ev.titulo}</span>
                <span class="hf-medal-sub">${ev.subtitulo} · +${ev.peso} pt${ev.peso > 1 ? 's' : ''}</span>
            </div>
        `;
        medalEl.classList.add('visivel');

        // Regras oficiais de leitura:
        // - 1ª vez da medalha: 3.0s | Repetida: 2.0s | Com fila pendente (2+ seguidas): 1.0s!
        const temProximaNaFila = filaMedalhas.length > 0;
        const duracaoExibicaoMs = temProximaNaFila ? 1000 : ev.quantidade === 1 ? 3000 : 2000;

        timerFly = window.setTimeout(() => {
            medalEl.classList.remove('visivel');
            animarSuccaoMedalha(ev.medalhaId, imgSrc);
            timerMedalHide = window.setTimeout(() => {
                exibindoMedalha = false;
                processarFilaMedalhas();
            }, 340);
        }, duracaoExibicaoMs);
    }

    function mostrarMedalha(ev: EventoMedalhaJuiz): void {
        if (!ev.ehLocal) return;
        filaMedalhas.push(ev);
        processarFilaMedalhas();
    }

    let timerCentralHide = 0;

    function mostrarBannerCentral({
        titulo,
        subtitulo,
        corTexto = '#f8fafc',
        corLinha = 'rgba(251, 191, 36, 0.8)',
        duracaoMs = 3200,
    }: OpcoesBannerCentral): void {
        if (timerCentralHide) window.clearTimeout(timerCentralHide);
        centralEl.style.setProperty('--hf-central-line', corLinha);
        centralEl.innerHTML = subtitulo
            ? `<span class="hf-central-title" style="color:${corTexto};">${titulo}</span><span class="hf-central-sub">&nbsp;—&nbsp;${subtitulo}</span>`
            : `<span class="hf-central-title" style="color:${corTexto};">${titulo}</span>`;
        centralEl.classList.add('visivel');
        timerCentralHide = window.setTimeout(() => {
            centralEl.classList.remove('visivel');
        }, duracaoMs);
    }

    (window as any).__hidefallBannerCentral = mostrarBannerCentral;

    function mostrarAvisoPortalVermelho(texto: string): void {
        mostrarBannerCentral({
            titulo: texto,
            subtitulo: 'PERIGO NAS PROXIMIDADES — MOVA-SE',
            corTexto: '#fda4af',
            corLinha: 'rgba(244, 63, 94, 0.88)',
            duracaoMs: 3200,
        });
    }

    function mostrarAvisoChuvaPoderes(duracaoSeg: number): void {
        mostrarBannerCentral({
            titulo: 'CHUVA DE PODERES',
            subtitulo: `AVENIDA CENTRAL LIBERADA POR ${Math.round(duracaoSeg)}S`,
            corTexto: '#fef08a',
            corLinha: 'rgba(250, 204, 21, 0.92)',
            duracaoMs: 3600,
        });
    }

    function destruir(): void {
        if (timerRankDelay) window.clearTimeout(timerRankDelay);
        if (timerRankHide) window.clearTimeout(timerRankHide);
        if (timerMedalHide) window.clearTimeout(timerMedalHide);
        if (timerFly) window.clearTimeout(timerFly);
        if (timerCentralHide) window.clearTimeout(timerCentralHide);
        if ((window as any).__hidefallBannerCentral === mostrarBannerCentral) {
            delete (window as any).__hidefallBannerCentral;
        }
        filaMedalhas.length = 0;
        root.remove();
    }

    function mostrarBandeja(): void {
        trayEl.classList.add('visivel');
        trayEl.style.opacity = '1';
    }

    return {
        mostrarBandeja,
        mostrarBannerCentral,
        mostrarRankingVivo,
        mostrarMedalha,
        mostrarAvisoPortalVermelho,
        mostrarAvisoChuvaPoderes,
        destruir,
    };
}
