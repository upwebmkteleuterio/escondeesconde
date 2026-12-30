/**
 * Playground QA Gym — HIDEFALL.
 *
 * Painel interativo de testes visuais, sonoros e de UI montado EXCLUSIVAMENTE
 * na rota `/playground` (`modoCena === 'playground'`). Nunca existe em partidas reais.
 *
 * Permite validar em 1 clique:
 * - Coroa 3D do Líder (fixa para inspeção ou fade real de 6s)
 * - Portal Vermelho 3D do Juiz (na frente do personagem, com ou sem som braam)
 * - Todos os 5 Poderes (revelação + sucção para o slot + ativação real)
 * - Coletáveis físicos 3D (Card ? e Garrafinha de Água) na frente do jogador
 * - Todos os 7 Avisos Centrais unificados (mesmo motor)
 * - Todas as Medalhas (pop-up + som + sucção na bandeja + teste de fila) e Ranking Vivo v2
 * - Alternância rápida Dia / Noite para inspecionar brilhos e transparências
 */

import type { EfeitosJuiz3D } from '@/game/engine/efeitosJuiz3D';
import type { HudJuizInstancia } from '@/game/engine/hudJuiz';
import type { MedalhaId, ParticipanteSnapshotJuiz } from '@/game/engine/juizOnisciente';
import type { audioEngine as AudioEngineType } from '@/game/audio/audioEngine';

export interface PlaygroundGymDeps {
    obterPosFrente: (distMetros?: number) => { x: number; y: number; z: number };
    obterPlayerNode: () => any;
    efeitosJuiz3D: EfeitosJuiz3D | null;
    hudJuiz: HudJuizInstancia | null;
    sistemaPoderes: any;
    sistemaEstamina: any;
    audioEngine: typeof AudioEngineType;
    definirClima: (modo: 'dia' | 'noite') => void;
    obterUsarVfxNovo: () => boolean;
    definirUsarVfxNovo: (ativo: boolean) => void;
    dispararVfxAbsorcaoNovo: (poderId?: string) => void;
}

export interface PlaygroundGymInstancia {
    destruir: () => void;
}

const MEDALHAS_QA: Array<{
    id: MedalhaId;
    titulo: string;
    descricao: string;
    pontos: number;
}> = [
    {
        id: 'furtividade_ativa',
        titulo: 'Furtividade Ativa',
        descricao: '45s em movimento sem ser visto',
        pontos: 2,
    },
    {
        id: 'fuga_restauracao',
        titulo: 'Fuga Limpa',
        descricao: 'Escapou após perder ≥35% da vida',
        pontos: 1,
    },
    {
        id: 'fuga_no_limite',
        titulo: 'Fuga no Limite',
        descricao: 'Sobreviveu por um triz (≥75% drenada)',
        pontos: 2,
    },
    {
        id: 'coletor_ousado',
        titulo: 'Coletor Ousado',
        descricao: 'Coletou item perto do Caçador sem ser visto',
        pontos: 3,
    },
    {
        id: 'visao_de_aguia',
        titulo: 'Visão de Águia',
        descricao: 'Avistou um fugitivo a longa distância (≥22m)',
        pontos: 1,
    },
    {
        id: 'golpe_de_poder',
        titulo: 'Golpe de Poder',
        descricao: 'Capturou um fugitivo com poder ativo',
        pontos: 1,
    },
    {
        id: 'emboscada_dimensional',
        titulo: 'Emboscada Dimensional',
        descricao: 'Capturou logo após sair do Portal Vermelho',
        pontos: 2,
    },
    {
        id: 'sexto_sentido',
        titulo: 'Sexto Sentido',
        descricao: 'Capturou alvo invisível ou entre clones',
        pontos: 4,
    },
];

export function criarPlaygroundGym(deps: PlaygroundGymDeps): PlaygroundGymInstancia {
    document.getElementById('hfPlaygroundGym')?.remove();

    const root = document.createElement('div');
    root.id = 'hfPlaygroundGym';
    root.innerHTML = `
        <style>
            #hfPlaygroundGym {
                position: fixed;
                right: max(12px, env(safe-area-inset-right));
                top: max(58px, calc(env(safe-area-inset-top) + 52px));
                z-index: 60;
                font-family: 'Inter', system-ui, sans-serif;
                display: flex;
                flex-direction: column;
                align-items: flex-end;
                gap: 6px;
                pointer-events: none;
            }
            #hfQaToggleBtn {
                pointer-events: auto;
                display: inline-flex;
                align-items: center;
                gap: 6px;
                padding: 7px 12px;
                border-radius: 9999px;
                background: linear-gradient(135deg, rgba(15, 24, 48, 0.94), rgba(24, 38, 72, 0.94));
                border: 1px solid rgba(251, 191, 36, 0.65);
                color: #fde68a;
                font-size: 11px;
                font-weight: 900;
                letter-spacing: 0.1em;
                text-transform: uppercase;
                cursor: pointer;
                box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5);
                transition: transform 140ms ease, border-color 140ms ease;
            }
            #hfQaToggleBtn:active {
                transform: scale(0.96);
            }
            #hfQaQuickRow {
                display: flex;
                align-items: center;
                gap: 6px;
            }
            #hfQaQuickVfxBtn {
                pointer-events: auto;
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 7px 11px;
                border-radius: 9999px;
                background: linear-gradient(135deg, rgba(180, 83, 9, 0.92), rgba(217, 119, 6, 0.92));
                border: 1px solid rgba(253, 230, 138, 0.85);
                color: #fffbeb;
                font-size: 11px;
                font-weight: 900;
                letter-spacing: 0.06em;
                text-transform: uppercase;
                cursor: pointer;
                box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5);
                transition: transform 120ms ease;
            }
            #hfQaQuickVfxBtn:active {
                transform: scale(0.94);
            }
            #hfQaDrawer {
                pointer-events: auto;
                width: min(310px, calc(100vw - 24px));
                max-height: calc(100vh - 135px);
                overflow-y: auto;
                padding: 12px;
                border-radius: 16px;
                background: rgba(9, 15, 31, 0.93);
                border: 1px solid rgba(251, 191, 36, 0.35);
                box-shadow: 0 14px 36px rgba(0, 0, 0, 0.65);
                backdrop-filter: blur(8px);
                display: none;
                flex-direction: column;
                gap: 10px;
                color: #e2e8f0;
            }
            #hfQaDrawer.aberto {
                display: flex;
            }
            .hf-qa-sec {
                display: flex;
                flex-direction: column;
                gap: 5px;
                padding-bottom: 8px;
                border-bottom: 1px solid rgba(255, 255, 255, 0.08);
            }
            .hf-qa-sec:last-child {
                border-bottom: none;
                padding-bottom: 0;
            }
            .hf-qa-title {
                font-size: 10px;
                font-weight: 900;
                letter-spacing: 0.12em;
                text-transform: uppercase;
                color: #fbbf24;
            }
            .hf-qa-grid {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 5px;
            }
            .hf-qa-btn {
                padding: 6px 8px;
                border-radius: 9px;
                background: rgba(30, 41, 74, 0.85);
                border: 1px solid rgba(148, 163, 184, 0.25);
                color: #f8fafc;
                font-size: 11px;
                font-weight: 700;
                cursor: pointer;
                text-align: center;
                line-height: 1.2;
                transition: background 120ms ease, transform 100ms ease, border-color 120ms ease;
            }
            .hf-qa-btn:hover {
                background: rgba(51, 65, 110, 0.92);
                border-color: rgba(251, 191, 36, 0.55);
            }
            .hf-qa-btn:active {
                transform: scale(0.96);
            }
            .hf-qa-btn.gold {
                background: rgba(120, 72, 12, 0.45);
                border-color: rgba(251, 191, 36, 0.55);
                color: #fde68a;
            }
            .hf-qa-btn.red {
                background: rgba(127, 29, 29, 0.45);
                border-color: rgba(248, 113, 113, 0.5);
                color: #fecaca;
            }
            .hf-qa-btn.cyan {
                background: rgba(14, 74, 110, 0.45);
                border-color: rgba(56, 189, 248, 0.45);
                color: #bae6fd;
            }
            .hf-qa-btn.full {
                grid-column: 1 / -1;
            }
        </style>
        <div id="hfQaQuickRow">
            <button id="hfQaQuickVfxBtn" type="button" title="Disparar absorção correndo">✨ VFX</button>
            <button id="hfQaToggleBtn" type="button">QA GYM ▾</button>
        </div>
        <div id="hfQaDrawer">
            <div class="hf-qa-sec">
                <div class="hf-qa-title">Coroa 3D do Líder</div>
                <div class="hf-qa-grid">
                    <button class="hf-qa-btn gold" data-qa="coroa-fixa">Ligar Coroa (Fixa)</button>
                    <button class="hf-qa-btn" data-qa="coroa-fade">Coroa (Fade 6s)</button>
                    <button class="hf-qa-btn full" data-qa="coroa-off">Desligar Coroa</button>
                </div>
            </div>

            <div class="hf-qa-sec">
                <div class="hf-qa-title">Portal Vermelho 3D (Juiz)</div>
                <div class="hf-qa-grid">
                    <button class="hf-qa-btn red" data-qa="portal-som">Abrir à Frente + Som</button>
                    <button class="hf-qa-btn red" data-qa="portal-3d">Abrir Só 3D</button>
                    <button class="hf-qa-btn full" data-qa="portal-off">Fechar Portal Vermelho</button>
                </div>
            </div>

            <div class="hf-qa-sec">
                <div class="hf-qa-title">Poderes & Coletáveis 3D</div>
                <div class="hf-qa-grid">
                    <button class="hf-qa-btn cyan" data-qa="poder-adrenalina">Dar Adrenalina</button>
                    <button class="hf-qa-btn cyan" data-qa="poder-invisibilidade">Dar Invisibilidade</button>
                    <button class="hf-qa-btn cyan" data-qa="poder-raio_x">Dar Raio-X</button>
                    <button class="hf-qa-btn cyan" data-qa="poder-clones">Dar Clones</button>
                    <button class="hf-qa-btn cyan" data-qa="poder-supervelocidade">Dar Parar Tempo</button>
                    <button class="hf-qa-btn" data-qa="poder-limpar">Limpar Slots</button>
                    <button class="hf-qa-btn gold" data-qa="spawn-card">Trazer Card ? à Frente</button>
                    <button class="hf-qa-btn cyan" data-qa="spawn-agua">Trazer Água à Frente</button>
                    <button class="hf-qa-btn" data-qa="dar-agua">+1 Água (HUD)</button>
                    <button class="hf-qa-btn gold" data-qa="chuva-on">Chuva de Poderes</button>
                    <button class="hf-qa-btn gold full" id="hfQaVfxToggle" data-qa="vfx-toggle">VFX Coleta: Novo 5 Camadas (ON)</button>
                    <button class="hf-qa-btn cyan full" data-qa="vfx-disparar">Testar Absorção 5 Camadas Agora</button>
                </div>
            </div>

            <div class="hf-qa-sec">
                <div class="hf-qa-title">Avisos Centrais (Motor Único)</div>
                <div class="hf-qa-grid">
                    <button class="hf-qa-btn red" data-qa="banner-cacador">Caçador</button>
                    <button class="hf-qa-btn cyan" data-qa="banner-fugitivo">Fugitivo</button>
                    <button class="hf-qa-btn gold" data-qa="banner-lider">Líder da Rodada</button>
                    <button class="hf-qa-btn" data-qa="banner-dia">Dia</button>
                    <button class="hf-qa-btn" data-qa="banner-noite">Noite</button>
                    <button class="hf-qa-btn red" data-qa="banner-perigo">Perigo Iminente</button>
                    <button class="hf-qa-btn gold full" data-qa="banner-chuva">Chuva de Poderes</button>
                </div>
            </div>

            <div class="hf-qa-sec">
                <div class="hf-qa-title">Medalhas (Fugitivo &amp; Caçador) &amp; Ranking</div>
                <div class="hf-qa-grid">
                    <button class="hf-qa-btn gold" data-qa="med-furtividade_ativa">Furtividade (+2)</button>
                    <button class="hf-qa-btn gold" data-qa="med-fuga_restauracao">Fuga Limpa (+1)</button>
                    <button class="hf-qa-btn gold" data-qa="med-fuga_no_limite">Fuga Limite (+2)</button>
                    <button class="hf-qa-btn gold" data-qa="med-coletor_ousado">Coletor Ousado (+3)</button>
                    <button class="hf-qa-btn red" data-qa="med-visao_de_aguia">Visão Águia (+1)</button>
                    <button class="hf-qa-btn red" data-qa="med-golpe_de_poder">Golpe Poder (+1)</button>
                    <button class="hf-qa-btn red" data-qa="med-emboscada_dimensional">Emboscada (+2)</button>
                    <button class="hf-qa-btn red" data-qa="med-sexto_sentido">Sexto Sentido (+4)</button>
                    <button class="hf-qa-btn full" data-qa="med-fila">Testar Fila (2 Seguidas)</button>
                    <button class="hf-qa-btn full cyan" data-qa="ranking-vivo">Mostrar Ranking Vivo (Lateral)</button>
                </div>
            </div>

            <div class="hf-qa-sec">
                <div class="hf-qa-title">Iluminação Rápida</div>
                <div class="hf-qa-grid">
                    <button class="hf-qa-btn" data-qa="clima-dia">Modo Dia</button>
                    <button class="hf-qa-btn" data-qa="clima-noite">Modo Noite</button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(root);

    const toggleBtn = root.querySelector('#hfQaToggleBtn') as HTMLButtonElement;
    const quickVfxBtn = root.querySelector('#hfQaQuickVfxBtn') as HTMLButtonElement;
    const drawer = root.querySelector('#hfQaDrawer') as HTMLDivElement;

    const fecharDrawer = () => {
        drawer.classList.remove('aberto');
        toggleBtn.textContent = 'QA GYM ▾';
    };

    const poderesCiclo = ['adrenalina', 'invisibilidade', 'raio_x', 'clones', 'supervelocidade'];
    let vfxCicloIdx = 0;
    const dispararVfxCiclo = () => {
        const poderId = poderesCiclo[vfxCicloIdx % poderesCiclo.length];
        vfxCicloIdx++;
        deps.dispararVfxAbsorcaoNovo(poderId);
    };

    const contagemQa: Partial<Record<MedalhaId, number>> = {};

    const dispararMedalha = (id: MedalhaId) => {
        const info = MEDALHAS_QA.find((m) => m.id === id) || MEDALHAS_QA[0];
        const qtd = (contagemQa[info.id] || 0) + 1;
        contagemQa[info.id] = qtd;
        deps.audioEngine.tocarSfx('medalha-conquista', 0.56);
        deps.hudJuiz?.mostrarMedalha({
            participanteId: 'voce',
            ehLocal: true,
            medalhaId: info.id,
            titulo: info.titulo,
            subtitulo: info.descricao,
            quantidade: qtd,
            peso: info.pontos,
        });
    };

    const onToggle = () => {
        const aberto = drawer.classList.toggle('aberto');
        toggleBtn.textContent = aberto ? 'QA GYM ▴' : 'QA GYM ▾';
    };

    const onQuickVfx = () => {
        dispararVfxCiclo();
    };

    const onClickDrawer = (ev: Event) => {
        const btn = (ev.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-qa]');
        if (!btn) return;
        const acao = btn.dataset.qa || '';

        if (acao === 'coroa-fixa') {
            deps.efeitosJuiz3D?.ativarCoroaLider(deps.obterPlayerNode(), true);
        } else if (acao === 'coroa-fade') {
            deps.efeitosJuiz3D?.ativarCoroaLider(deps.obterPlayerNode(), false);
        } else if (acao === 'coroa-off') {
            deps.efeitosJuiz3D?.desativarCoroaLider();
        } else if (acao === 'portal-som' || acao === 'portal-3d') {
            const p = deps.obterPosFrente(4.2);
            deps.efeitosJuiz3D?.abrirPortalVermelho(p.x, p.y, p.z);
            if (acao === 'portal-som') {
                deps.audioEngine.tocarSfx('portal-vermelho-braam', 0.68);
                deps.hudJuiz?.mostrarAvisoPortalVermelho('PERIGO IMINENTE');
            }
        } else if (acao === 'portal-off') {
            deps.efeitosJuiz3D?.fecharPortalVermelho();
        } else if (acao.startsWith('poder-')) {
            const sub = acao.replace('poder-', '');
            if (sub === 'limpar') {
                deps.sistemaPoderes?.limparSlots?.();
            } else {
                const pos = deps.obterPosFrente(1.2);
                deps.sistemaPoderes?.coletarPoderMisterioso?.(pos, sub);
            }
        } else if (acao === 'spawn-card') {
            deps.sistemaPoderes?.trazerColetavelParaFrente?.('card', deps.obterPosFrente(4.2));
            fecharDrawer();
        } else if (acao === 'spawn-agua') {
            deps.sistemaPoderes?.trazerColetavelParaFrente?.('agua', deps.obterPosFrente(4.2));
            fecharDrawer();
        } else if (acao === 'dar-agua') {
            deps.sistemaEstamina?.adicionarAgua?.(1);
            deps.audioEngine.tocarSfx('agua-coleta', 0.85);
        } else if (acao === 'chuva-on') {
            deps.sistemaPoderes?.ativarChuvaPoderes?.();
            deps.hudJuiz?.mostrarAvisoChuvaPoderes(30);
            fecharDrawer();
        } else if (acao === 'vfx-toggle') {
            const novo = !deps.obterUsarVfxNovo();
            deps.definirUsarVfxNovo(novo);
            btn.textContent = novo ? 'VFX Coleta: Novo 5 Camadas (ON)' : 'VFX Coleta: Clássico (Original)';
            btn.classList.toggle('gold', novo);
        } else if (acao === 'vfx-disparar') {
            fecharDrawer();
            dispararVfxCiclo();
        } else if (acao === 'banner-cacador') {
            deps.hudJuiz?.mostrarBannerCentral({
                titulo: 'VOCÊ É O CAÇADOR',
                subtitulo: 'Encontre os fugitivos antes do amanhecer',
                corTexto: '#fecaca',
                corLinha: 'rgba(248, 113, 113, 0.92)',
                duracaoMs: 3200,
            });
        } else if (acao === 'banner-fugitivo') {
            deps.hudJuiz?.mostrarBannerCentral({
                titulo: 'VOCÊ É FUGITIVO',
                subtitulo: 'Esconda-se, corra e sobreviva até o fim',
                corTexto: '#bae6fd',
                corLinha: 'rgba(56, 189, 248, 0.92)',
                duracaoMs: 3200,
            });
        } else if (acao === 'banner-lider') {
            deps.hudJuiz?.mostrarBannerCentral({
                titulo: 'LÍDER DA RODADA',
                subtitulo: 'Você inicia esta rodada com regalias ativas',
                corTexto: '#fde68a',
                corLinha: 'rgba(251, 191, 36, 0.95)',
                duracaoMs: 3200,
            });
        } else if (acao === 'banner-dia') {
            deps.hudJuiz?.mostrarBannerCentral({
                titulo: 'DIA',
                subtitulo: 'Visibilidade total — cuidado ao cruzar a avenida',
                corTexto: '#fef08a',
                corLinha: 'rgba(250, 204, 21, 0.9)',
                duracaoMs: 2800,
            });
        } else if (acao === 'banner-noite') {
            deps.hudJuiz?.mostrarBannerCentral({
                titulo: 'NOITE',
                subtitulo: 'Último ciclo — os becos ficam mais perigosos',
                corTexto: '#c4b5fd',
                corLinha: 'rgba(139, 92, 246, 0.92)',
                duracaoMs: 2800,
            });
        } else if (acao === 'banner-perigo') {
            deps.hudJuiz?.mostrarAvisoPortalVermelho('PERIGO IMINENTE');
        } else if (acao === 'banner-chuva') {
            deps.hudJuiz?.mostrarAvisoChuvaPoderes(30);
        } else if (acao.startsWith('med-')) {
            const sub = acao.replace('med-', '');
            if (sub === 'fila') {
                dispararMedalha('furtividade_ativa');
                dispararMedalha('coletor_ousado');
            } else {
                dispararMedalha(sub as MedalhaId);
            }
        } else if (acao === 'ranking-vivo') {
            const exemplo: ParticipanteSnapshotJuiz[] = [
                {
                    id: 'voce',
                    nome: 'Você',
                    papel: 'fugitivo',
                    ehLocal: true,
                    x: 0,
                    z: 0,
                    capturado: false,
                    capturasFeitas: 0,
                    capturasSofridas: 0,
                    secondsSpotted: 3.2,
                    sendoVisto: false,
                    vida: 100,
                    regenerando: false,
                },
                {
                    id: 'bot_1',
                    nome: 'Maya',
                    papel: 'fugitivo',
                    ehLocal: false,
                    x: 0,
                    z: 0,
                    capturado: false,
                    capturasFeitas: 0,
                    capturasSofridas: 1,
                    secondsSpotted: 14.5,
                    sendoVisto: false,
                    vida: 80,
                    regenerando: false,
                },
                {
                    id: 'bot_2',
                    nome: 'Bruno',
                    papel: 'fugitivo',
                    ehLocal: false,
                    x: 0,
                    z: 0,
                    capturado: false,
                    capturasFeitas: 0,
                    capturasSofridas: 2,
                    secondsSpotted: 29.1,
                    sendoVisto: false,
                    vida: 60,
                    regenerando: false,
                },
            ];
            deps.hudJuiz?.mostrarRankingVivo(exemplo);
        } else if (acao === 'clima-dia') {
            deps.definirClima('dia');
        } else if (acao === 'clima-noite') {
            deps.definirClima('noite');
        }
    };

    toggleBtn.addEventListener('click', onToggle);
    quickVfxBtn.addEventListener('click', onQuickVfx);
    drawer.addEventListener('click', onClickDrawer);

    return {
        destruir: () => {
            toggleBtn.removeEventListener('click', onToggle);
            quickVfxBtn.removeEventListener('click', onQuickVfx);
            drawer.removeEventListener('click', onClickDrawer);
            root.remove();
        },
    };
}
