/**
 * HUD do Juiz Onisciente — HIDEFALL.
 *
 * Renderiza dois elementos leves de zero impacto em GPU/FPS:
 * 1. Ranking Vivo v2 (lateral direita, sem caixa externa, mesmo porte exato dos avisos da direita):
 *    - 3 linhas flutuantes com barra lateral dourada / prata / bronze, `1º`/`2º`/`3º` sem `#` nem troféu, e setas `▲`/`▼`.
 *    - Aparece após o atraso configurado em `REGRAS_JUIZ_PADRAO.rankingVivo` depois de uma captura.
 * 2. Pop-up de Medalha Conquistada (faixa com bordas em gradiente transparente + ícone WebP oficial + contador `×N`).
 */

import { REGRAS_JUIZ_PADRAO } from '@/game/engine/regrasJuiz';
import type { EventoMedalhaJuiz, MedalhaId, ParticipanteSnapshotJuiz } from '@/game/engine/juizOnisciente';

export const ICONES_MEDALHA: Record<MedalhaId, string> = {
    furtividade_ativa: '/app/img/medalhas/furtividade-ativa.webp',
    fuga_restauracao: '/app/img/medalhas/fuga-no-limite.webp',
    fuga_no_limite: '/app/img/medalhas/fuga-no-limite.webp',
    rastreador: '/app/img/medalhas/rastreador.webp',
    predador_alfa: '/app/img/medalhas/predador-alfa.webp',
};

export interface HudJuizInstancia {
    mostrarRankingVivo: (ordenados: ParticipanteSnapshotJuiz[]) => void;
    mostrarMedalha: (ev: EventoMedalhaJuiz) => void;
    mostrarAvisoPortalVermelho: (texto: string) => void;
    destruir: () => void;
}

export function criarHudJuiz(): HudJuizInstancia {
    document.getElementById('hfJuizHudRoot')?.remove();

    const root = document.createElement('div');
    root.id = 'hfJuizHudRoot';
    root.innerHTML = `
        <style>
            #hfJuizHudRoot {
                position: fixed;
                inset: 0;
                pointer-events: none;
                z-index: 47;
                font-family: 'Inter', system-ui, sans-serif;
            }
            /* Ranking Vivo v2: sem caixa externa, mesmo porte compacto dos avisos à direita (10px, padding 5px 12px) */
            #hfLiveRanking {
                position: fixed;
                top: max(124px, calc(env(safe-area-inset-top) + 116px));
                right: max(12px, env(safe-area-inset-right));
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
                width: 34px;
                height: 34px;
                flex-shrink: 0;
            }
            .hf-medal-img {
                width: 34px;
                height: 34px;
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
        </style>
        <div id="hfLiveRanking" aria-live="polite" aria-label="Ranking ao vivo da rodada"></div>
        <div id="hfMedalPopup" aria-live="polite"></div>
    `;
    document.body.appendChild(root);

    const rankEl = root.querySelector('#hfLiveRanking') as HTMLElement;
    const medalEl = root.querySelector('#hfMedalPopup') as HTMLElement;

    let ultimoMapaPos = new Map<string, number>();
    let timerRankDelay = 0;
    let timerRankHide = 0;
    let timerMedalHide = 0;

    function mostrarRankingVivo(ordenados: ParticipanteSnapshotJuiz[]): void {
        if (!ordenados.length) return;
        if (timerRankDelay) window.clearTimeout(timerRankDelay);
        if (timerRankHide) window.clearTimeout(timerRankHide);

        const top3 = ordenados.slice(0, 3);
        const novoMapa = new Map<string, number>();
        ordenados.forEach((p, idx) => novoMapa.set(p.id, idx + 1));

        timerRankDelay = window.setTimeout(() => {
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
        }, REGRAS_JUIZ_PADRAO.rankingVivo.atrasoAposCapturaMs);
    }

    function mostrarMedalha(ev: EventoMedalhaJuiz): void {
        if (!ev.ehLocal) return;
        if (timerMedalHide) window.clearTimeout(timerMedalHide);

        const imgSrc = ICONES_MEDALHA[ev.medalhaId] || ICONES_MEDALHA.furtividade_ativa;
        const qtyBadge = ev.quantidade > 1 ? `<span class="hf-medal-qty">×${ev.quantidade}</span>` : '';
        const corLinha =
            ev.medalhaId === 'furtividade_ativa'
                ? 'rgba(56, 189, 248, 0.8)'
                : ev.medalhaId === 'fuga_no_limite' || ev.medalhaId === 'fuga_restauracao'
                  ? 'rgba(52, 211, 153, 0.82)'
                  : 'rgba(251, 191, 36, 0.82)';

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
        timerMedalHide = window.setTimeout(() => {
            medalEl.classList.remove('visivel');
        }, 3400);
    }

    function mostrarAvisoPortalVermelho(texto: string): void {
        if (timerMedalHide) window.clearTimeout(timerMedalHide);
        medalEl.style.setProperty('--hf-medal-line', 'rgba(244, 63, 94, 0.88)');
        medalEl.innerHTML = `
            <div class="hf-medal-text" style="align-items:center;">
                <span class="hf-medal-title" style="color:#fda4af;">${texto}</span>
                <span class="hf-medal-sub">UM PORTAL VERMELHO SE ABRIU NAS PROXIMIDADES</span>
            </div>
        `;
        medalEl.classList.add('visivel');
        timerMedalHide = window.setTimeout(() => {
            medalEl.classList.remove('visivel');
        }, 3200);
    }

    function destruir(): void {
        if (timerRankDelay) window.clearTimeout(timerRankDelay);
        if (timerRankHide) window.clearTimeout(timerRankHide);
        if (timerMedalHide) window.clearTimeout(timerMedalHide);
        root.remove();
    }

    return {
        mostrarRankingVivo,
        mostrarMedalha,
        mostrarAvisoPortalVermelho,
        destruir,
    };
}
