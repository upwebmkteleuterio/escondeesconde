import { useState } from 'react';
import BotaoVoltar from '@/components/BotaoVoltar';
import { useNavegacaoCinematica } from '@/components/TransicaoTela';
import { GAME_RULES } from '@/game/rules/gameRules';
import { REGRAS_JUIZ_PADRAO } from '@/game/engine/regrasJuiz';
import { MAX_PASSOS_POR_QUADRO, SIMULACAO_HZ } from '@/game/engine/relogioSimulacao';

type AbaRegras = 'vida' | 'estamina' | 'poderes' | 'bots' | 'juiz' | 'ranking' | 'supabase';

const ABAS: { id: AbaRegras; label: string }[] = [
    { id: 'vida', label: 'Vida & Captura' },
    { id: 'estamina', label: 'Estamina & Água' },
    { id: 'poderes', label: 'Poderes (3)' },
    { id: 'bots', label: 'IA dos Bots' },
    { id: 'juiz', label: 'Juiz Onisciente' },
    { id: 'ranking', label: 'Ranking & Fim' },
    { id: 'supabase', label: 'Blueprint Supabase' },
];

export default function RulesBlueprintScreen() {
    const { navegar: navigate } = useNavegacaoCinematica();
    const [aba, setAba] = useState<AbaRegras>('vida');

    return (
        <main className="h-full w-full overflow-y-auto bg-[#0b1021] text-slate-100">
            <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8 sm:py-8">
                <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                    <div className="flex items-center gap-3">
                        <BotaoVoltar
                            onClick={() => navigate('/', { replace: true })}
                            ariaLabel="Voltar para o início"
                        />
                        <div>
                            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-amber-300">
                                {GAME_RULES.meta.nomeJogo} · Blueprint v{GAME_RULES.meta.versaoBlueprint}
                            </p>
                            <h1 className="text-xl font-extrabold tracking-wide text-white sm:text-2xl">
                                Central Visual de Regras &amp; Banco de Dados
                            </h1>
                        </div>
                    </div>
                    <span className="rounded-full border border-sky-400/30 bg-sky-500/15 px-3.5 py-1 text-xs font-semibold text-sky-200">
                        Ciclo Dia/Noite: {GAME_RULES.meta.cicloDiaNoiteMinutos} min
                    </span>
                </header>

                {/* Abas de navegação */}
                <div className="mb-6 flex flex-wrap gap-2" role="tablist">
                    {ABAS.map(item => (
                        <button
                            key={item.id}
                            type="button"
                            role="tab"
                            aria-selected={aba === item.id}
                            onClick={() => setAba(item.id)}
                            className={`rounded-full border px-4 py-2 text-xs font-bold tracking-wide transition sm:text-sm ${
                                aba === item.id
                                    ? 'border-amber-300/80 bg-amber-400/20 text-amber-100 shadow-[0_0_18px_rgba(251,191,36,0.22)]'
                                    : 'border-white/15 bg-white/5 text-slate-300 hover:bg-white/10'
                            }`}
                        >
                            {item.label}
                        </button>
                    ))}
                </div>

                {/* ABA 1: VIDA & CAPTURA */}
                {aba === 'vida' && (
                    <section className="grid gap-4 sm:grid-cols-2">
                        <article className="rounded-3xl border border-sky-400/25 bg-sky-500/10 p-5 text-sm text-slate-200">
                            <h2 className="mb-2 font-bold text-sky-200">Simulação e relógio da partida</h2>
                            <p>{GAME_RULES.simulacaoLocal.resumo}</p>
                            <p className="mt-2 text-xs">{SIMULACAO_HZ} passos por segundo, com recuperação de até {MAX_PASSOS_POR_QUADRO} passos por quadro.</p>
                            <p className="mt-2 text-xs">{GAME_RULES.simulacaoLocal.clocks} {GAME_RULES.simulacaoLocal.retomada}</p>
                        </article>
                        <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                            <h2 className="mb-3 text-base font-bold text-rose-300">❤️ Decaimento &amp; Regeneração</h2>
                            <ul className="space-y-2.5 text-sm text-slate-200">
                                <li>
                                    <strong>Perda sob visão do Caçador:</strong>{' '}
                                    <span className="font-mono text-rose-300">-{GAME_RULES.vidaECaptura.decaimentoPorSegundoPct}% / segundo</span>{' '}
                                    ({GAME_RULES.vidaECaptura.tempoAteCapturaPorVisaoSegundos}s até zerar).
                                </li>
                                <li>
                                    <strong>Limite de alcance da visão:</strong>{' '}
                                    <span className="font-mono text-amber-300">
                                        {GAME_RULES.vidaECaptura.limiteVisaoQuadras} quadras ({GAME_RULES.vidaECaptura.limiteVisaoMetros}m)
                                    </span>{' '}
                                    — {GAME_RULES.vidaECaptura.regraLimiteVisao}
                                </li>
                                <li>
                                    <strong>Cobertura válida:</strong> {GAME_RULES.vidaECaptura.protecaoExigida}
                                </li>
                                <li>
                                    <strong>Exceção Visão Raio-X (50% da distância):</strong>{' '}
                                    <span className="font-mono text-violet-300">
                                        {GAME_RULES.vidaECaptura.limiteVisaoRaioXQuadras} quadra ({GAME_RULES.vidaECaptura.limiteVisaoRaioXMetros}m)
                                    </span>{' '}
                                    — <span className="text-violet-200">{GAME_RULES.vidaECaptura.regraRaioXNaVisao}</span>
                                </li>
                                <li>
                                    <strong>Recuperação escondido:</strong> após{' '}
                                    <span className="font-mono text-emerald-300">{GAME_RULES.vidaECaptura.tempoEscondidoParaRegenerarSegundos}s</span>{' '}
                                    fora de visão, regenera{' '}
                                    <span className="font-mono text-emerald-300">+{GAME_RULES.vidaECaptura.regeneracaoPorSegundoPct}% / s</span>.
                                </li>
                                <li>
                                    <strong>Toque direto (pique-pega):</strong> captura instantânea (vida zera na hora).
                                </li>
                                <li>
                                    <strong>Limbo &amp; Renascimento ({GAME_RULES.vidaECaptura.tempoLimboSegundos}s):</strong>{' '}
                                    <span className="text-sky-200">{GAME_RULES.vidaECaptura.regraRenascimento}</span>
                                </li>
                                <li>
                                    <strong>Partida de Ranking (14 min):</strong>{' '}
                                    <span className="text-amber-200">{GAME_RULES.vidaECaptura.regraPartidaContinua}</span>
                                </li>
                            </ul>
                        </div>

                        <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                            <h2 className="mb-3 text-base font-bold text-amber-300">🏷️ Vocabulário &amp; Feedbacks</h2>
                            <ul className="space-y-2.5 text-sm text-slate-200">
                                <li><strong>Quem busca:</strong> {GAME_RULES.meta.vocabulario.papelBusca}</li>
                                <li><strong>Quem se esconde:</strong> {GAME_RULES.meta.vocabulario.papelFuga}</li>
                                <li><strong>Ação de zerar vida:</strong> {GAME_RULES.meta.vocabulario.acaoEliminar}</li>
                                <li><strong>Sem ser capturado:</strong> {GAME_RULES.meta.vocabulario.semSerCapturado}</li>
                                <li><strong>Alerta visual visto:</strong> {GAME_RULES.vidaECaptura.feedbackVisualVisto}</li>
                                <li><strong>Alerta regeneração:</strong> {GAME_RULES.vidaECaptura.feedbackVisualRegenerando}</li>
                            </ul>
                        </div>
                    </section>
                )}

                {/* ABA 2: ESTAMINA & ÁGUA */}
                {aba === 'estamina' && (
                    <section className="grid gap-4 sm:grid-cols-2">
                        <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                            <h2 className="mb-3 text-base font-bold text-sky-300">💧 Hidratação (Água Corporal)</h2>
                            <ul className="space-y-2.5 text-sm text-slate-200">
                                <li>
                                    <strong>Limite de água:</strong>{' '}
                                    <span className="font-mono text-sky-300">{GAME_RULES.estaminaEHidratacao.cargasMaximasAgua} gotas</span>{' '}
                                    ({GAME_RULES.estaminaEHidratacao.duracaoAguaPorGotaSegundos}s de corrida por gota).
                                </li>
                                <li>
                                    <strong>Corrida livre fixa:</strong>{' '}
                                    <span className="font-mono text-amber-300">{GAME_RULES.estaminaEHidratacao.segundosCorridaLivreAntesDeConsumir}s</span>{' '}
                                    — {GAME_RULES.estaminaEHidratacao.regraCorridaLivre}
                                </li>
                                <li><strong>Ordem de queima:</strong> {GAME_RULES.estaminaEHidratacao.ordemConsumo}</li>
                                <li><strong>Item no mapa:</strong> {GAME_RULES.estaminaEHidratacao.aguaColetavelVisivel}</li>
                            </ul>
                        </div>

                        <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                            <h2 className="mb-3 text-base font-bold text-cyan-300">⚡ Estamina — Modo Aventura (Opção A)</h2>
                            <ul className="space-y-2.5 text-sm text-slate-200">
                                <li>
                                    <strong>Duração da estamina cheia:</strong>{' '}
                                    <span className="font-mono text-cyan-300">{GAME_RULES.estaminaEHidratacao.duracaoEstaminaCheiaSegundos}s</span>.
                                </li>
                                {GAME_RULES.estaminaEHidratacao.niveisEstamina.map(item => (
                                    <li key={item.nivel}>
                                        <strong className="text-amber-200">{item.nivel}:</strong> {item.regra}
                                    </li>
                                ))}
                                <li>
                                    <strong>Respirada turbo:</strong>{' '}
                                    <span className="font-mono text-emerald-300">{GAME_RULES.estaminaEHidratacao.recuperacaoExaustoDelaySegundos}s</span>{' '}
                                    parado puxando o ar acelera a recarga (mas andar também recarrega sempre!).
                                </li>
                            </ul>
                        </div>
                    </section>
                )}

                {/* ABA 3: PODERES */}
                {aba === 'poderes' && (
                    <section className="space-y-4">
                        <div className="rounded-3xl border border-amber-300/25 bg-amber-400/10 p-4 text-sm text-amber-100">
                            <strong>Regra dos poderes.</strong> Cada poder tem sua duração e quantidade de cargas.
                            A interface mostra os usos nos arcos em volta do botão e bloqueia uma nova ativação durante
                            o descarregamento. {GAME_RULES.poderes.coletaDescricao}
                        </div>

                        <div className="grid gap-4 md:grid-cols-3">
                            {GAME_RULES.poderes.lista.map(p => (
                                <article key={p.id} className="rounded-3xl border border-white/10 bg-white/5 p-5">
                                    <div className="mb-2 flex items-center justify-between">
                                        <span className="text-2xl">{p.icone}</span>
                                        <span className="rounded-full border border-white/15 bg-black/30 px-2.5 py-0.5 font-mono text-xs text-amber-200">
                                            {p.duracaoSegundos}s · {p.cargasMaximas}×
                                        </span>
                                    </div>
                                    <h3 className="mb-1 text-base font-extrabold text-white">{p.nome}</h3>
                                    <p className="mb-3 text-xs text-slate-300">{p.resumo}</p>
                                    <ul className="space-y-1.5 text-xs text-slate-200">
                                        {p.detalhes.map((d, idx) => (
                                            <li key={idx}>• {d}</li>
                                        ))}
                                    </ul>
                                </article>
                            ))}
                        </div>
                    </section>
                )}

                {/* ABA: IA DOS BOTS */}
                {aba === 'bots' && (
                    <section className="space-y-5">
                        {/* BASE COMUM */}
                        <div className="rounded-3xl border border-emerald-300/30 bg-emerald-400/10 p-5 text-sm text-emerald-100">
                            <p className="font-bold text-emerald-200">🤖 Base Comum — Fair Play (Zero Trapaça) &amp; Velocidade Padrão Única</p>
                            <p className="mt-1.5 text-slate-100">{GAME_RULES.inteligenciaBots.velocidadePadraoUnica}</p>
                            <p className="mt-1.5 text-xs text-emerald-200/95">
                                <strong>Zero Trapaça:</strong> {GAME_RULES.inteligenciaBots.fairPlayZeroTrapaca}
                            </p>
                            <p className="mt-1 text-xs text-slate-200">
                                <strong>Arquitetura &amp; Reação:</strong> {GAME_RULES.inteligenciaBots.arquitetura} ({GAME_RULES.inteligenciaBots.tempoReacaoHumano})
                            </p>
                            <div className="mt-3 rounded-xl border border-emerald-300/20 bg-slate-950/60 px-3 py-2 font-mono text-[11px] text-emerald-200/90">
                                <span className="font-sans text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                                    ✓ Validação da Lógica (Motor):{' '}
                                </span>
                                {GAME_RULES.inteligenciaBots.logicaBaseComum}
                            </div>
                        </div>

                        <article className="rounded-3xl border border-emerald-300/25 bg-white/5 p-5">
                            <h2 className="mb-3 text-base font-bold text-emerald-300">Navegação e recuperação dos bots</h2>
                            <dl className="space-y-3 text-sm text-slate-200">
                                {GAME_RULES.inteligenciaBots.navegacaoERecuperacao.map(({ titulo, regra }) => (
                                    <div key={titulo}>
                                        <dt className="font-semibold text-white">{titulo}</dt>
                                        <dd className="mt-0.5">{regra}</dd>
                                    </div>
                                ))}
                            </dl>
                        </article>

                        {/* INTELIGÊNCIA DO CAÇADOR */}
                        <div className="space-y-3">
                            <div className="flex items-center gap-2">
                                <span className="rounded-full border border-rose-400/40 bg-rose-500/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-rose-200">
                                    🎯 Inteligência do Caçador
                                </span>
                                <span className="text-xs text-slate-400">Estratégia de caça, coleta e uso tático dos 5 poderes</span>
                            </div>
                            <div className="grid gap-4 md:grid-cols-2">
                                {GAME_RULES.inteligenciaBots.blocosCacador.map(bloco => (
                                    <article
                                        key={bloco.titulo}
                                        className="flex flex-col justify-between rounded-3xl border border-rose-300/20 bg-rose-500/5 p-5"
                                    >
                                        <div>
                                            <h2 className="mb-2.5 text-sm font-bold text-rose-200">{bloco.titulo}</h2>
                                            <ul className="space-y-2 text-xs leading-relaxed text-slate-200">
                                                {bloco.regras.map((regra, idx) => (
                                                    <li key={idx}>• {regra}</li>
                                                ))}
                                            </ul>
                                        </div>
                                        <div className="mt-4 rounded-xl border border-white/10 bg-slate-950/65 px-3 py-2 font-mono text-[11px] leading-snug text-slate-300">
                                            <span className="font-sans text-[10px] font-bold uppercase tracking-wider text-rose-300">
                                                ✓ Validação da Lógica:{' '}
                                            </span>
                                            {bloco.logicaValidacao}
                                        </div>
                                    </article>
                                ))}
                            </div>
                        </div>

                        {/* INTELIGÊNCIA DOS FUGITIVOS */}
                        <div className="space-y-3">
                            <div className="flex items-center gap-2">
                                <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-sky-200">
                                    🏃 Inteligência dos Fugitivos
                                </span>
                                <span className="text-xs text-slate-400">Sobrevivência, cobertura real e coleta segura</span>
                            </div>
                            <div className="grid gap-4 md:grid-cols-2">
                                {GAME_RULES.inteligenciaBots.blocosFugitivo.map(bloco => (
                                    <article
                                        key={bloco.titulo}
                                        className="flex flex-col justify-between rounded-3xl border border-sky-300/20 bg-sky-500/5 p-5"
                                    >
                                        <div>
                                            <h2 className="mb-2.5 text-sm font-bold text-sky-200">{bloco.titulo}</h2>
                                            <ul className="space-y-2 text-xs leading-relaxed text-slate-200">
                                                {bloco.regras.map((regra, idx) => (
                                                    <li key={idx}>• {regra}</li>
                                                ))}
                                            </ul>
                                        </div>
                                        <div className="mt-4 rounded-xl border border-white/10 bg-slate-950/65 px-3 py-2 font-mono text-[11px] leading-snug text-slate-300">
                                            <span className="font-sans text-[10px] font-bold uppercase tracking-wider text-sky-300">
                                                ✓ Validação da Lógica:{' '}
                                            </span>
                                            {bloco.logicaValidacao}
                                        </div>
                                    </article>
                                ))}
                            </div>
                        </div>

                        {/* VETOR EMOCIONAL & PERSONALIDADES */}
                        <div className="grid gap-4 md:grid-cols-2">
                            <article className="rounded-3xl border border-white/10 bg-white/5 p-5">
                                <h2 className="mb-3 text-base font-bold text-amber-300">💓 Vetor Emocional</h2>
                                <ul className="space-y-2 text-xs text-slate-200">
                                    {GAME_RULES.inteligenciaBots.vetorEmocional.map(e => (
                                        <li key={e.nome}>
                                            <strong className="text-amber-200">{e.nome}:</strong> {e.efeito}
                                        </li>
                                    ))}
                                </ul>
                            </article>

                            <article className="rounded-3xl border border-white/10 bg-white/5 p-5">
                                <h2 className="mb-3 text-base font-bold text-slate-100">🎭 3 Personalidades Únicas</h2>
                                <ul className="space-y-1.5 text-xs text-slate-200">
                                    {GAME_RULES.inteligenciaBots.personalidades.map(p => (
                                        <li key={p.nome}>
                                            <strong className="text-white">{p.nome}:</strong> {p.detalhes}
                                        </li>
                                    ))}
                                </ul>
                            </article>
                        </div>
                    </section>
                )}

                {/* ABA 4: JUIZ ONISCIENTE */}
                {aba === 'juiz' && (
                    <section className="space-y-4">
                        <div className="rounded-3xl border border-violet-400/25 bg-white/5 p-5">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <h2 className="text-base font-bold text-violet-300">
                                    🧠 Arquitetura em 2 Camadas: Constituição + Juiz Onisciente (AI Director)
                                </h2>
                                <span className="rounded-full border border-violet-300/30 bg-violet-400/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-violet-200">
                                    regrasJuiz.ts → juizOnisciente.ts · 1 Hz
                                </span>
                            </div>
                            <div className="grid gap-3 text-xs text-slate-200 sm:grid-cols-2">
                                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                                    <p className="mb-1 font-bold text-amber-200">1. Constituição / Leis (regrasJuiz.ts)</p>
                                    <p className="text-slate-300">
                                        Fonte única de verdade com todos os tempos, raios, cargas e limites. O Juiz lê esse arquivo e futuramente pode ajustar parâmetros ao vivo sem mexer no motor 3D.
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                                    <p className="mb-1 font-bold text-violet-200">2. O Juiz (juizOnisciente.ts)</p>
                                    <p className="text-slate-300">
                                        Observa todos os jogadores 1×/segundo (zero impacto em FPS), detecta estagnação por raio, orquestra o Portal Vermelho, valida Medalhas de Mérito e ordena o Ranking Vivo.
                                    </p>
                                </div>
                            </div>
                            <div className="mt-3 space-y-2 text-xs text-slate-300">
                                <p><strong className="text-white">Onde executa:</strong> {GAME_RULES.juizOnisciente.ondeRoda}</p>
                                <p><strong className="text-white">Roleta de Caçador:</strong> {GAME_RULES.juizOnisciente.cicloJustoCacador}</p>
                                <p><strong className="text-white">Roleta de Poderes:</strong> {GAME_RULES.juizOnisciente.roletagemIndividual}</p>
                            </div>
                        </div>

                        <div className="grid gap-4 lg:grid-cols-2">
                            {/* Portal Vermelho do Caçador */}
                            <article className="rounded-3xl border border-rose-400/25 bg-white/5 p-5">
                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="text-base font-extrabold text-rose-300">
                                        🔴 Portal Vermelho do Caçador (Anti-Camping)
                                    </h3>
                                    <span className="rounded-full border border-rose-300/30 bg-rose-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-rose-200">
                                        Máx {REGRAS_JUIZ_PADRAO.portalVermelho.maxPortaisSimultaneos} ativo
                                    </span>
                                </div>
                                <ul className="space-y-1.5 text-xs text-slate-200">
                                    <li>
                                        • <strong className="text-white">Gatilho por Raio:</strong> Fugitivo estagnado por{' '}
                                        <span className="font-mono text-rose-200">{REGRAS_JUIZ_PADRAO.portalVermelho.tempoEstagnacaoSeg}s</span>{' '}
                                        dentro de um raio de{' '}
                                        <span className="font-mono text-rose-200">{REGRAS_JUIZ_PADRAO.portalVermelho.raioEstagnacaoMetros}m</span>{' '}
                                        (quem se esgueira em movimento nunca é punido).
                                    </li>
                                    <li>
                                        • <strong className="text-white">Janela &amp; Som Exclusivo:</strong> Surge próximo ao Caçador por{' '}
                                        <span className="font-mono text-rose-200">{REGRAS_JUIZ_PADRAO.portalVermelho.duracaoPortalSeg}s</span>{' '}
                                        e dispara o som sombrio (<span className="font-mono text-rose-200">portal-vermelho-braam</span>) <strong>exclusivamente no celular do fugitivo alvo</strong>.
                                    </li>
                                    <li>
                                        • <strong className="text-white">Cooldown Global:</strong>{' '}
                                        <span className="font-mono text-rose-200">{REGRAS_JUIZ_PADRAO.portalVermelho.cooldownGlobalSeg}s (Dia)</span>{' '}
                                        → cai para{' '}
                                        <span className="font-mono text-rose-200">{REGRAS_JUIZ_PADRAO.portalVermelho.cooldownGlobalNoiteSeg}s (Noite)</span>{' '}
                                        para aumentar a pressão na reta final.
                                    </li>
                                    <li>
                                        • <strong className="text-white">Anti-Perseguição:</strong> O mesmo alvo ganha{' '}
                                        <span className="font-mono text-rose-200">{REGRAS_JUIZ_PADRAO.portalVermelho.imunidadeAlvoSeg}s</span>{' '}
                                        de imunidade após um portal ser aberto contra ele.
                                    </li>
                                    <li>
                                        • <strong className="text-white">Anti-Sequestro (Parede Oposta):</strong> Teleporta o Caçador para{' '}
                                        <span className="font-mono text-rose-200">
                                            {REGRAS_JUIZ_PADRAO.portalVermelho.distSaidaMinMetros}–{REGRAS_JUIZ_PADRAO.portalVermelho.distSaidaMaxMetros}m
                                        </span>{' '}
                                        na parede oposta do prédio, sempre sem linha de visão direta.
                                    </li>
                                </ul>
                            </article>

                            {/* Sistema de Líder & Níveis de Poder */}
                            <article className="rounded-3xl border border-amber-300/25 bg-white/5 p-5">
                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="text-base font-extrabold text-amber-300">
                                        👑 Sistema de Líder &amp; Cargas de Poder
                                    </h3>
                                    <span className="rounded-full border border-amber-300/30 bg-amber-400/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-200">
                                        Teto anti-snowball: {REGRAS_JUIZ_PADRAO.lider.tetoStreakConsecutivo}x
                                    </span>
                                </div>
                                <ul className="space-y-1.5 text-xs text-slate-200">
                                    <li>
                                        • <strong className="text-white">Parar o Tempo &amp; Clones (Poderes Avançados):</strong>{' '}
                                        <span className="font-mono text-amber-200">{REGRAS_JUIZ_PADRAO.lider.cargasPoderAvancadoNormal} carga</span>{' '}
                                        padrão → <span className="font-mono text-amber-200">{REGRAS_JUIZ_PADRAO.lider.cargasPoderAvancadoLider1x} cargas</span>{' '}
                                        (Líder 1x) → <span className="font-mono text-amber-200">{REGRAS_JUIZ_PADRAO.lider.cargasPoderAvancadoLider2xMax} cargas</span>{' '}
                                        (Líder 2x+, teto máximo). Demais poderes mantêm{' '}
                                        <span className="font-mono text-amber-200">{REGRAS_JUIZ_PADRAO.lider.cargasPoderSimples} cargas</span>.
                                    </li>
                                    <li>
                                        • <strong className="text-white">Água Inicial do Líder:</strong> Começa a rodada com o reservatório cheio (
                                        <span className="font-mono text-sky-300">{REGRAS_JUIZ_PADRAO.lider.aguaInicialMaxima ? '3/3 gotas' : 'Padrão'}</span>).
                                    </li>
                                    <li>
                                        • <strong className="text-white">Coroa Dourada 3D:</strong> Flutua acima do Líder nos primeiros{' '}
                                        <span className="font-mono text-amber-200">{REGRAS_JUIZ_PADRAO.lider.duracaoCoroaInicioSeg}s</span>{' '}
                                        e desaparece suavemente para não entregar esconderijo.
                                    </li>
                                    <li>
                                        • <strong className="text-white">Troca Imediata:</strong> Se outro jogador vencer a rodada, o líder anterior perde todas as regalias imediatamente (zero acúmulo permanente de RPG entre sessões).
                                    </li>
                                </ul>
                            </article>
                        </div>

                        {/* Barra de Energia Invisível da Sala & Chuva de Poderes */}
                        <div className="rounded-3xl border border-amber-400/25 bg-white/5 p-5">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <h3 className="text-base font-extrabold text-amber-200">
                                    ⚡ Barra de Energia Invisível (0–100) &amp; Chuva de Poderes no Dia
                                </h3>
                                <span className="rounded-full border border-amber-300/35 bg-amber-400/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-200">
                                    Limiar &lt; {REGRAS_JUIZ_PADRAO.energiaEChuva.limiarDisparoChuva}% · {REGRAS_JUIZ_PADRAO.energiaEChuva.duracaoChuvaSeg}s · Máx {REGRAS_JUIZ_PADRAO.energiaEChuva.maxChuvasNoDia}×/Dia
                                </span>
                            </div>
                            <div className="grid gap-2.5 text-xs sm:grid-cols-2">
                                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                                    <p className="font-bold text-amber-200">Termômetro Global (0 a 100)</p>
                                    <p className="mt-1 text-slate-300">
                                        Decai <span className="font-mono text-white">-{REGRAS_JUIZ_PADRAO.energiaEChuva.decaimentoPorSeg}/s</span> e recarrega a cada ação real:
                                        Captura <span className="font-mono text-emerald-300">+{REGRAS_JUIZ_PADRAO.energiaEChuva.ganhoCaptura}</span>,
                                        Fuga <span className="font-mono text-emerald-300">+{REGRAS_JUIZ_PADRAO.energiaEChuva.ganhoFuga}</span>,
                                        Poder <span className="font-mono text-emerald-300">+{REGRAS_JUIZ_PADRAO.energiaEChuva.ganhoUsoPoder}</span>,
                                        Coleta <span className="font-mono text-emerald-300">+{REGRAS_JUIZ_PADRAO.energiaEChuva.ganhoColetaItem}</span>.
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                                    <p className="font-bold text-sky-200">Chuva de Poderes na Avenida Central</p>
                                    <p className="mt-1 text-slate-300">
                                        Se a Energia cair abaixo de <span className="font-mono text-white">{REGRAS_JUIZ_PADRAO.energiaEChuva.limiarDisparoChuva}%</span> (ou seca global de{' '}
                                        <span className="font-mono text-white">{REGRAS_JUIZ_PADRAO.energiaEChuva.secaCapturaSeg}s</span> sem captura +{' '}
                                        <span className="font-mono text-white">{REGRAS_JUIZ_PADRAO.energiaEChuva.secaVisaoCacadorSeg}s</span> sem visão), libera cards e águas na pista central por{' '}
                                        <span className="font-mono text-amber-200">{REGRAS_JUIZ_PADRAO.energiaEChuva.duracaoChuvaSeg}s</span> com aviso na tela.
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Medalhas de Mérito & Ranking Vivo */}
                        <div className="rounded-3xl border border-emerald-400/20 bg-white/5 p-5">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <h3 className="text-base font-extrabold text-emerald-300">
                                    🏅 Medalhas de Mérito (com Pesos), Fila de Pop-ups &amp; Ranking Vivo
                                </h3>
                                <span className="rounded-full border border-emerald-300/30 bg-emerald-400/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-200">
                                    Pop-up: 3s (1ª vez) · 2s (repetida) · 1s (fila)
                                </span>
                            </div>
                            <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-sky-300">
                                Medalhas do Fugitivo (4)
                            </p>
                            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                                    <div className="flex items-center gap-2">
                                        <img src="/app/img/medalhas/furtividade-ativa.webp" alt="Furtividade Ativa" className="h-8 w-8 object-contain" />
                                        <p className="font-bold text-emerald-200">
                                            Furtividade Ativa · +{REGRAS_JUIZ_PADRAO.medalhas.pesos.furtividade_ativa} pts
                                        </p>
                                    </div>
                                    <p className="mt-1.5 text-slate-300">
                                        Acumular <span className="font-mono text-white">{REGRAS_JUIZ_PADRAO.medalhas.furtividadeAtivaSeg}s</span> em movimento real (<span className="font-mono text-white">&ge;0,8 m/s</span>) sem ser visto. Pausas curtas apenas pausam a contagem; ser visto zera.
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                                    <div className="flex items-center gap-2">
                                        <img src="/app/img/medalhas/fuga-limpa.webp" alt="Fuga Limpa" className="h-8 w-8 object-contain" />
                                        <p className="font-bold text-sky-200">
                                            Fuga Limpa · +{REGRAS_JUIZ_PADRAO.medalhas.pesos.fuga_restauracao} pt
                                        </p>
                                    </div>
                                    <p className="mt-1.5 text-slate-300">
                                        Ser visto (vida &lt; <span className="font-mono text-white">{REGRAS_JUIZ_PADRAO.medalhas.fugaRestauracaoVidaAbaixoDe}%</span>) e <strong className="text-white">escapar e regenerar até 100%</strong> (estritamente 1 por fuga).
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                                    <div className="flex items-center gap-2">
                                        <img src="/app/img/medalhas/fuga-no-limite.webp" alt="Fuga no Limite" className="h-8 w-8 object-contain" />
                                        <p className="font-bold text-emerald-300">
                                            Fuga no Limite · +{REGRAS_JUIZ_PADRAO.medalhas.pesos.fuga_no_limite} pts
                                        </p>
                                    </div>
                                    <p className="mt-1.5 text-slate-300">
                                        Ser visto até vida crítica (&lt; <span className="font-mono text-white">{REGRAS_JUIZ_PADRAO.medalhas.fugaNoLimiteVidaAbaixoDe}%</span>) e escapar e regenerar até 100% sem ser capturado.
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                                    <div className="flex items-center gap-2">
                                        <img src="/app/img/medalhas/coletor-ousado.webp" alt="Coletor Ousado" className="h-8 w-8 object-contain" />
                                        <p className="font-bold text-violet-200">
                                            Coletor Ousado · +{REGRAS_JUIZ_PADRAO.medalhas.pesos.coletor_ousado} pts
                                        </p>
                                    </div>
                                    <p className="mt-1.5 text-slate-300">
                                        Coletar Água ou Poder na rua com o Caçador a até{' '}
                                        <span className="font-mono text-white">{REGRAS_JUIZ_PADRAO.medalhas.coletorOusadoDistMaxMetros}m</span>{' '}
                                        sem ser visto (por trás / flanco).
                                    </p>
                                </div>
                            </div>

                            <p className="mb-2 mt-4 text-[11px] font-extrabold uppercase tracking-wider text-rose-300">
                                Medalhas Táticas do Caçador (4)
                            </p>
                            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                                <div className="rounded-2xl border border-rose-400/20 bg-black/25 p-3">
                                    <div className="flex items-center gap-2">
                                        <img src="/app/img/medalhas/visao-de-aguia.webp" alt="Visão de Águia" className="h-8 w-8 object-contain" />
                                        <p className="font-bold text-amber-200">
                                            Visão de Águia · +{REGRAS_JUIZ_PADRAO.medalhas.pesos.visao_de_aguia} pt
                                        </p>
                                    </div>
                                    <p className="mt-1.5 text-slate-300">
                                        Capturar um fugitivo avistado a longa distância (<span className="font-mono text-white">&ge;{REGRAS_JUIZ_PADRAO.medalhas.visaoAguiaDistMinMetros}m</span>).
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-rose-400/20 bg-black/25 p-3">
                                    <div className="flex items-center gap-2">
                                        <img src="/app/img/medalhas/golpe-de-poder.webp" alt="Golpe de Poder" className="h-8 w-8 object-contain" />
                                        <p className="font-bold text-orange-200">
                                            Golpe de Poder · +{REGRAS_JUIZ_PADRAO.medalhas.pesos.golpe_de_poder} pt
                                        </p>
                                    </div>
                                    <p className="mt-1.5 text-slate-300">
                                        Capturar um fugitivo enquanto está com qualquer poder ativo (Adrenalina, Invisibilidade, Raio-X, Clones ou Parar Tempo).
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-rose-400/20 bg-black/25 p-3">
                                    <div className="flex items-center gap-2">
                                        <img src="/app/img/medalhas/emboscada-dimensional.webp" alt="Emboscada Dimensional" className="h-8 w-8 object-contain" />
                                        <p className="font-bold text-rose-200">
                                            Emboscada Dimensional · +{REGRAS_JUIZ_PADRAO.medalhas.pesos.emboscada_dimensional} pts
                                        </p>
                                    </div>
                                    <p className="mt-1.5 text-slate-300">
                                        Atravessar o Portal Vermelho do Juiz e capturar um fugitivo dentro da janela tática de{' '}
                                        <span className="font-mono text-white">{REGRAS_JUIZ_PADRAO.medalhas.emboscadaDimensionalJanelaSeg}s</span>.
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-fuchsia-400/25 bg-black/25 p-3">
                                    <div className="flex items-center gap-2">
                                        <img src="/app/img/medalhas/sexto-sentido.webp" alt="Sexto Sentido" className="h-8 w-8 object-contain" />
                                        <p className="font-bold text-fuchsia-200">
                                            Sexto Sentido · +{REGRAS_JUIZ_PADRAO.medalhas.pesos.sexto_sentido} pts
                                        </p>
                                    </div>
                                    <p className="mt-1.5 text-slate-300">
                                        Capturar um fugitivo que estava com <strong className="text-white">Invisibilidade</strong> ativa ou acertar o alvo real em meio aos <strong className="text-white">Clones</strong>.
                                    </p>
                                </div>
                            </div>
                            <p className="mt-3 text-[11px] text-slate-400">
                                💡 <strong className="text-slate-200">Roadmap Etapa 4 (Noite Temática):</strong> <em>Luzes no Céu</em> (postes piscando → apagão → abdução OVNI) e <em>Pique-Bandeira</em> entram como módulos adicionais lidos pela mesma Constituição do Juiz.
                            </p>
                        </div>
                    </section>
                )}

                {/* ABA 5: RANKING & FIM DE PARTIDA */}
                {aba === 'ranking' && (
                    <section className="space-y-4">
                        {/* Regra de Ouro dos 2 Modais Sequenciais */}
                        <div className="rounded-3xl border border-amber-300/30 bg-amber-400/10 p-5 text-sm text-amber-100">
                            <p className="font-bold text-amber-200">🏆 Arquitetura de Fim de Partida (2 Modais Sequenciais)</p>
                            <p className="mt-1.5 text-slate-100">{GAME_RULES.rankingEFimDePartida.principioSeparacao}</p>
                            <p className="mt-1 text-xs text-amber-200/90">{GAME_RULES.rankingEFimDePartida.transicaoEntreModais}</p>
                        </div>

                        {/* Os 2 Modais lado a lado */}
                        <div className="grid gap-4 lg:grid-cols-2">
                            {/* Modal 1: Fugitivos */}
                            <article className="rounded-3xl border border-amber-400/20 bg-white/5 p-5">
                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                    <h2 className="text-base font-extrabold text-amber-300">
                                        🏃 {GAME_RULES.rankingEFimDePartida.modalFugitivos.titulo}
                                    </h2>
                                    <span className="rounded-full border border-amber-300/30 bg-amber-400/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-200">
                                        Destaque se &ge; {GAME_RULES.rankingEFimDePartida.modalFugitivos.minimoFugitivosParaDestaque} Fugitivos
                                    </span>
                                </div>

                                <p className="mb-3 text-xs text-slate-300">
                                    {GAME_RULES.rankingEFimDePartida.modalFugitivos.regraMinimoFugitivos}
                                </p>

                                {/* 2 Cards no topo */}
                                <div className="mb-4 grid grid-cols-2 gap-2">
                                    {GAME_RULES.rankingEFimDePartida.modalFugitivos.cardsTopo.map(card => (
                                        <div
                                            key={card.titulo}
                                            className="rounded-2xl border border-amber-300/20 bg-amber-400/10 p-3"
                                        >
                                            <p className="text-xs font-bold text-amber-200">{card.titulo}</p>
                                            <p className="mt-0.5 text-[11px] text-slate-300">{card.escopo}</p>
                                        </div>
                                    ))}
                                </div>

                                <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                                    Ordenação, Desempates &amp; Empate
                                </h3>
                                <ul className="mb-4 space-y-1.5 text-xs text-slate-200">
                                    {GAME_RULES.rankingEFimDePartida.modalFugitivos.criteriosOrdenacao.map((item, idx) => (
                                        <li key={idx}>• {item}</li>
                                    ))}
                                </ul>

                                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                                    Tags de Resultado
                                </h3>
                                <div className="space-y-2">
                                    {GAME_RULES.rankingEFimDePartida.modalFugitivos.tags.map((tag, idx) => (
                                        <div
                                            key={tag.label}
                                            className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/25 px-3 py-2 text-xs"
                                        >
                                            <span
                                                className={`rounded-full border px-2.5 py-0.5 font-bold ${
                                                    idx === 0
                                                        ? 'border-amber-300/60 bg-amber-400/20 text-amber-200'
                                                        : 'border-rose-400/60 bg-rose-500/20 text-rose-200'
                                                }`}
                                            >
                                                {tag.label}
                                            </span>
                                            <span className="text-[11px] text-slate-400">({tag.cor})</span>
                                            <span className="text-slate-200">{tag.condicao}</span>
                                        </div>
                                    ))}
                                </div>
                            </article>

                            {/* Modal 2: Caçadores */}
                            <article className="rounded-3xl border border-orange-400/20 bg-white/5 p-5">
                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                    <h2 className="text-base font-extrabold text-orange-300">
                                        🎯 {GAME_RULES.rankingEFimDePartida.modalCacadores.titulo}
                                    </h2>
                                    <span className="rounded-full border border-orange-300/30 bg-orange-400/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-orange-200">
                                        Comparativo se &ge; {GAME_RULES.rankingEFimDePartida.modalCacadores.minimoPartidasSessaoParaComparativo} partidas
                                    </span>
                                </div>

                                <p className="mb-4 text-xs text-slate-300">
                                    {GAME_RULES.rankingEFimDePartida.modalCacadores.regraMinimoPartidas}
                                </p>

                                <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                                    Ordenação, Desempate &amp; Empate
                                </h3>
                                <ul className="mb-4 space-y-1.5 text-xs text-slate-200">
                                    {GAME_RULES.rankingEFimDePartida.modalCacadores.criteriosOrdenacao.map((item, idx) => (
                                        <li key={idx}>• {item}</li>
                                    ))}
                                </ul>

                                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
                                    Tags de Resultado
                                </h3>
                                <div className="space-y-2">
                                    {GAME_RULES.rankingEFimDePartida.modalCacadores.tags.map((tag, idx) => (
                                        <div
                                            key={tag.label}
                                            className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/25 px-3 py-2 text-xs"
                                        >
                                            <span
                                                className={`rounded-full border px-2.5 py-0.5 font-bold ${
                                                    idx === 0
                                                        ? 'border-orange-300/60 bg-orange-400/20 text-orange-200'
                                                        : 'border-slate-400/50 bg-slate-500/20 text-sky-200'
                                                }`}
                                            >
                                                {tag.label}
                                            </span>
                                            <span className="text-[11px] text-slate-400">({tag.cor})</span>
                                            <span className="text-slate-200">{tag.condicao}</span>
                                        </div>
                                    ))}
                                </div>
                            </article>
                        </div>

                        {/* Botões de Navegação e Estados de Borda */}
                        <div className="grid gap-4 lg:grid-cols-2">
                            <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                                <h2 className="mb-1 text-base font-bold text-emerald-300">🧭 Botões de Navegação no Fim</h2>
                                <p className="mb-3 text-xs text-slate-400">{GAME_RULES.rankingEFimDePartida.regraBotoes}</p>
                                <div className="space-y-2.5">
                                    {GAME_RULES.rankingEFimDePartida.botoesNavegacao.map((btn, idx) => (
                                        <div
                                            key={btn.label}
                                            className="rounded-2xl border border-white/10 bg-black/25 p-3 text-xs"
                                        >
                                            <span
                                                className={`inline-block rounded-full border px-2.5 py-0.5 font-bold ${
                                                    idx === 0
                                                        ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                                                        : 'border-white/20 bg-white/10 text-slate-200'
                                                }`}
                                            >
                                                {btn.label}
                                            </span>
                                            <p className="mt-1.5 text-slate-200">{btn.acao}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                                <h2 className="mb-3 text-base font-bold text-sky-300">🛡️ Estados de Borda Cobertos</h2>
                                <div className="space-y-2.5">
                                    {GAME_RULES.rankingEFimDePartida.estadosDeBorda.map(edge => (
                                        <div
                                            key={edge.campo}
                                            className="rounded-2xl border border-white/10 bg-black/25 p-3 text-xs"
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <span className="font-mono font-bold text-white">{edge.campo}</span>
                                                <span className="font-mono text-[11px] text-sky-300">{edge.valores}</span>
                                            </div>
                                            <p className="mt-1 text-slate-300">{edge.regra}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Reconexão & Ciclo de Vida PWA */}
                        <div className="rounded-3xl border border-sky-400/20 bg-white/5 p-5">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <h2 className="text-base font-bold text-sky-300">
                                    📶 Reconexão, Internet Instável &amp; Ciclo de Vida Mobile (PWA)
                                </h2>
                                <span className="rounded-full border border-sky-300/30 bg-sky-400/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-sky-200">
                                    Lobby: {GAME_RULES.reconexaoECicloDeVida.toleranciaLobbySegundos}s · Caçador: {GAME_RULES.reconexaoECicloDeVida.toleranciaCacadorOfflineSegundos}s · Fugitivo: nunca expulso
                                </span>
                            </div>
                            <div className="grid gap-2.5 md:grid-cols-2">
                                {GAME_RULES.reconexaoECicloDeVida.regras.map(item => (
                                    <div
                                        key={item.onde}
                                        className="rounded-2xl border border-white/10 bg-black/25 p-3 text-xs"
                                    >
                                        <p className="mb-1 font-bold text-sky-200">{item.onde}</p>
                                        <p className="text-slate-300">{item.regra}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Carregamento Real, Barreira de Prontidão & Spawns Polarizados */}
                        <div className="rounded-3xl border border-amber-300/20 bg-white/5 p-5">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                <h2 className="text-base font-bold text-amber-300">
                                    🚀 Carregamento Real, Sincronização (15s) &amp; Nascimento Polarizado
                                </h2>
                                <span className="rounded-full border border-amber-300/30 bg-amber-400/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-200">
                                    Ready Barrier: {GAME_RULES.carregamentoESincronizacao.limiteBarreiraProntidaoSegundos}s máx
                                </span>
                            </div>
                            <div className="grid gap-2.5 md:grid-cols-2">
                                {GAME_RULES.carregamentoESincronizacao.regras.map(item => (
                                    <div
                                        key={item.titulo}
                                        className="rounded-2xl border border-white/10 bg-black/25 p-3 text-xs"
                                    >
                                        <p className="mb-1 font-bold text-amber-200">{item.titulo}</p>
                                        <p className="text-slate-300">{item.descricao}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </section>
                )}

                {/* ABA 6: BLUEPRINT SUPABASE */}
                {aba === 'supabase' && (
                    <section className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="rounded-2xl border border-cyan-400/25 bg-cyan-500/10 p-4 text-xs text-cyan-100">
                                <strong className="mb-1 block uppercase tracking-wider text-cyan-300">Tempo Real (Realtime)</strong>
                                {GAME_RULES.supabaseBlueprint.camadaTempoReal}
                            </div>
                            <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4 text-xs text-emerald-100">
                                <strong className="mb-1 block uppercase tracking-wider text-emerald-300">Persistência (Postgres)</strong>
                                {GAME_RULES.supabaseBlueprint.camadaPersistencia}
                            </div>
                        </div>

                        <article className="rounded-3xl border border-cyan-400/25 bg-white/5 p-5">
                            <h2 className="mb-2 font-bold text-cyan-200">Contrato multiplayer</h2>
                            <p className="mb-4 text-xs text-slate-300">{GAME_RULES.supabaseBlueprint.status}</p>
                            <dl className="grid gap-4 text-sm text-slate-200 sm:grid-cols-2">
                                {GAME_RULES.supabaseBlueprint.contratoOnline.map(({ titulo, regra }) => (
                                    <div key={titulo}>
                                        <dt className="font-semibold text-white">{titulo}</dt>
                                        <dd className="mt-1 text-xs leading-relaxed">{regra}</dd>
                                    </div>
                                ))}
                            </dl>
                        </article>

                        <div className="space-y-4">
                            {GAME_RULES.supabaseBlueprint.tabelas.map(tab => (
                                <div key={tab.nome} className="rounded-3xl border border-white/10 bg-white/5 p-5">
                                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                        <h3 className="font-mono text-base font-bold text-amber-300">{tab.nome}</h3>
                                        <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                                            RLS: {tab.rls}
                                        </span>
                                    </div>
                                    <p className="mb-3 text-xs text-slate-300">{tab.proposito}</p>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-xs">
                                            <thead>
                                                <tr className="border-b border-white/10 text-slate-400">
                                                    <th className="py-1.5 pr-3">Coluna</th>
                                                    <th className="py-1.5 pr-3">Tipo</th>
                                                    <th className="py-1.5">Descrição</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-white/5">
                                                {tab.colunas.map(col => (
                                                    <tr key={col.nome}>
                                                        <td className="py-1.5 pr-3 font-mono font-semibold text-white">{col.nome}</td>
                                                        <td className="py-1.5 pr-3 font-mono text-sky-300">{col.tipo}</td>
                                                        <td className="py-1.5 text-slate-300">{col.descricao}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </main>
    );
}
