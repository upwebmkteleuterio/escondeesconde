import { useEffect, useRef } from 'react';
import HidefallModal from '@/components/HidefallModal';
import MedalhaBadge from '@/components/MedalhaBadge';
import { montarPrevia } from '@/game/previa';
import { lerCores, lerPersonagem } from '../../../lia-preview/movimento/personagens/personalizacao.js';
import { sessionLeaderService } from '@/services/sessionLeaderService';
import { REGRAS_JUIZ_PADRAO, calcularCargasPoder } from '@/game/engine/regrasJuiz';
import type { MedalhaId } from '@/game/engine/juizOnisciente';

export interface SessionHistoryModalProps {
    aberto: boolean;
    onFechar: () => void;
    serverId: string;
    nomeJogador?: string;
}

const MEDALHAS_FUGITIVO: MedalhaId[] = [
    'furtividade_ativa',
    'fuga_restauracao',
    'fuga_no_limite',
    'coletor_ousado',
];

const MEDALHAS_CACADOR: MedalhaId[] = [
    'visao_de_aguia',
    'golpe_de_poder',
    'emboscada_dimensional',
    'sexto_sentido',
];

/**
 * Modal reutilizável de Sessão & Medalhas — construído 100% sobre `HidefallModal` e `MedalhaBadge`.
 * Layout horizontal compacto sem rolagem no celular:
 * - Esquerda: personagem 3D real do jogador sobre pedestal iluminado + Coroa oficial flutuante (sem textos extras).
 * - Direita: bloco "Regalias Ativas" (Parar o Tempo, Clones e Água Inicial) + bloco "Medalhas Conquistadas" com `×N`.
 */
export default function SessionHistoryModal({
    aberto,
    onFechar,
    serverId,
}: SessionHistoryModalProps) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    const historico = sessionLeaderService.obterHistoricoIndividual(serverId, 'voce');
    const nivelLider = sessionLeaderService.obterNivelLiderDoJogador(serverId, 'voce');
    const cargasSupervel = calcularCargasPoder('supervelocidade', nivelLider);
    const cargasClones = calcularCargasPoder('clones', nivelLider);
    const aguaCheiaAtiva = nivelLider >= 1 && REGRAS_JUIZ_PADRAO.lider.aguaInicialMaxima;

    useEffect(() => {
        if (!aberto || !canvasRef.current) return;
        const controller = new AbortController();
        const personagemId = lerPersonagem();
        const cores = lerCores();
        montarPrevia(canvasRef.current, controller.signal, personagemId)
            .then(aplicarCores => {
                if (!controller.signal.aborted && aplicarCores) {
                    aplicarCores(cores);
                }
            })
            .catch(() => {
                // Fallback silencioso se WebGL indisponível
            });
        return () => controller.abort();
    }, [aberto]);

    const pontosTotais = (Object.entries(historico.totalMedals) as [MedalhaId, number][]).reduce(
        (acc, [id, qtd]) => acc + (qtd || 0) * (REGRAS_JUIZ_PADRAO.medalhas.pesos[id] ?? 1),
        0
    );

    return (
        <HidefallModal
            aberto={aberto}
            onFechar={onFechar}
            mostrarMarcaTopo
            larguraMaxima="lg"
        >
            <div className="grid items-stretch gap-3 sm:grid-cols-[175px_1fr]">
                {/* Coluna Esquerda: APENAS o personagem 3D real sobre a luzinha do pedestal + Coroa */}
                <div className="relative flex min-h-[215px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-[#f5c451]/30 bg-gradient-to-b from-[#101c3a]/90 to-[#070d1d]/95">
                    {/* Coroa oficial flutuando acima da cabeça */}
                    <img
                        src="/app/img/ui/coroa-lider.webp"
                        alt="Coroa do Líder"
                        className={`pointer-events-none absolute top-2.5 z-20 h-9 w-9 object-contain transition ${
                            nivelLider >= 1
                                ? 'drop-shadow-[0_0_14px_rgba(251,191,36,0.85)]'
                                : 'opacity-25 grayscale'
                        }`}
                    />

                    {/* Canvas 3D real do personagem do jogador */}
                    <canvas
                        ref={canvasRef}
                        className="relative z-10 h-[210px] w-full outline-none"
                    />

                    {/* Luzinha radiante embaixo do personagem (pedestal) */}
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-3 h-7 w-28 rounded-full blur-md"
                        style={{
                            background:
                                nivelLider >= 1
                                    ? 'radial-gradient(ellipse at center, rgba(251,191,36,0.82) 0%, rgba(56,189,248,0.28) 55%, rgba(0,0,0,0) 80%)'
                                    : 'radial-gradient(ellipse at center, rgba(56,189,248,0.72) 0%, rgba(56,189,248,0.2) 55%, rgba(0,0,0,0) 80%)',
                        }}
                    />
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-4 h-[2px] w-24 rounded-full"
                        style={{
                            background:
                                nivelLider >= 1
                                    ? 'linear-gradient(90deg, transparent, #fde68a, transparent)'
                                    : 'linear-gradient(90deg, transparent, #7dd3fc, transparent)',
                        }}
                    />
                </div>

                {/* Coluna Direita: Regalias Ativas (3) + Medalhas Conquistadas (4), sem rolagem */}
                <div className="flex flex-col justify-between gap-2.5">
                    {/* Bloco 1: Regalias Ativas (mesmo padrão visual de Medalhas Conquistadas) */}
                    <div>
                        <div className="mb-1.5 flex items-center justify-between pr-8">
                            <h3 className="text-[11px] font-extrabold uppercase tracking-widest text-amber-200">
                                Regalias Ativas
                            </h3>
                            <span
                                className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${
                                    nivelLider >= 1
                                        ? 'border-amber-300/50 bg-amber-400/15 text-amber-200'
                                        : 'border-white/15 bg-white/5 text-slate-300'
                                }`}
                            >
                                {nivelLider === 2
                                    ? 'Líder 2x+ (Teto Máx)'
                                    : nivelLider === 1
                                      ? 'Líder 1x'
                                      : 'Nível Padrão'}
                            </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                            {/* Regalia 1: Parar o Tempo */}
                            <div
                                className={`flex items-center gap-2 rounded-xl border bg-[#0a1226]/85 p-2 ${
                                    nivelLider >= 1
                                        ? 'border-cyan-400/50 shadow-[0_4px_14px_rgba(0,0,0,0.4)]'
                                        : 'border-white/10 opacity-75'
                                }`}
                            >
                                <img
                                    src="/movimento/efeitos/icones/supervelocidade.webp"
                                    alt="Parar o Tempo"
                                    className="h-9 w-9 shrink-0 rounded-lg object-contain"
                                />
                                <div className="min-w-0">
                                    <p className="truncate text-[10px] font-extrabold uppercase text-slate-100">
                                        Parar Tempo
                                    </p>
                                    <p className="font-mono text-[10px] font-black text-cyan-300">
                                        {cargasSupervel}× carga{cargasSupervel > 1 ? 's' : ''}
                                    </p>
                                </div>
                            </div>

                            {/* Regalia 2: Clones */}
                            <div
                                className={`flex items-center gap-2 rounded-xl border bg-[#0a1226]/85 p-2 ${
                                    nivelLider >= 1
                                        ? 'border-emerald-400/50 shadow-[0_4px_14px_rgba(0,0,0,0.4)]'
                                        : 'border-white/10 opacity-75'
                                }`}
                            >
                                <img
                                    src="/movimento/efeitos/icones/clones.webp"
                                    alt="Clones"
                                    className="h-9 w-9 shrink-0 rounded-lg object-contain"
                                />
                                <div className="min-w-0">
                                    <p className="truncate text-[10px] font-extrabold uppercase text-slate-100">
                                        Clones
                                    </p>
                                    <p className="font-mono text-[10px] font-black text-emerald-300">
                                        {cargasClones}× carga{cargasClones > 1 ? 's' : ''}
                                    </p>
                                </div>
                            </div>

                            {/* Regalia 3: Água Inicial */}
                            <div
                                className={`flex items-center gap-2 rounded-xl border bg-[#0a1226]/85 p-2 ${
                                    aguaCheiaAtiva
                                        ? 'border-sky-400/55 shadow-[0_4px_14px_rgba(0,0,0,0.4)]'
                                        : 'border-white/10 opacity-65'
                                }`}
                            >
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-400/35 bg-sky-500/15">
                                    <span className="h-4 w-3 rounded-b-full rounded-tl-full bg-gradient-to-b from-sky-200 to-sky-500 rotate-45 shadow-[0_0_8px_rgba(56,189,248,0.8)]" />
                                </div>
                                <div className="min-w-0">
                                    <p className="truncate text-[10px] font-extrabold uppercase text-slate-100">
                                        Água Inicial
                                    </p>
                                    <p className="font-mono text-[10px] font-black text-sky-300">
                                        {aguaCheiaAtiva ? '3/3 Cheia' : 'Padrão'}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Bloco 2: Medalhas Conquistadas (separadas por papel: Fugitivo × Caçador) */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <h3 className="text-[11px] font-extrabold uppercase tracking-widest text-amber-200">
                                Medalhas Conquistadas
                            </h3>
                            <span className="rounded-full border border-amber-300/30 bg-amber-400/10 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-200">
                                Mérito: {pontosTotais} pts
                            </span>
                        </div>
                        <div>
                            <p className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-sky-300">
                                Como Fugitivo
                            </p>
                            <div className="grid grid-cols-4 gap-1.5">
                                {MEDALHAS_FUGITIVO.map(id => (
                                    <MedalhaBadge
                                        key={id}
                                        medalhaId={id}
                                        quantidade={historico.totalMedals[id] || 0}
                                        compacto
                                    />
                                ))}
                            </div>
                        </div>
                        <div>
                            <p className="mb-1 text-[10px] font-extrabold uppercase tracking-wider text-rose-300">
                                Como Caçador
                            </p>
                            <div className="grid grid-cols-4 gap-1.5">
                                {MEDALHAS_CACADOR.map(id => (
                                    <MedalhaBadge
                                        key={id}
                                        medalhaId={id}
                                        quantidade={historico.totalMedals[id] || 0}
                                        compacto
                                    />
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </HidefallModal>
    );
}
