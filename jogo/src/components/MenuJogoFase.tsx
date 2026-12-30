import { useState } from 'react';
import HidefallModal from '@/components/HidefallModal';
import { audioEngine } from '@/game/audio/audioEngine';
import {
    extrairQuickSettings,
    loadGameSettings,
    type PlayerQuickSettings,
    type QualityModeId,
} from '@/services/settingsService';

interface MenuJogoFaseProps {
    onAplicarConfig: (quick: Partial<PlayerQuickSettings>) => void;
    onRestaurarPadrao: () => void;
    onConfirmarSaida: () => void;
}

const NIVEIS_QUALIDADE: Array<{ id: QualityModeId; label: string }> = [
    { id: 'hd', label: 'HD Nativo' },
    { id: 'equilibrado', label: 'Equilibrado' },
    { id: 'medio', label: 'Médio' },
    { id: 'leve', label: 'Leve' },
];

const CHAVES_CONFIG: Array<{ key: keyof Omit<PlayerQuickSettings, 'qualityMode'>; label: string }> = [
    { key: 'efeitosSonoros', label: 'Efeitos Sonoros' },
    { key: 'sombrasDiurnas', label: 'Sombras do Cenário' },
    { key: 'sombrasPersonagens', label: 'Sombras dos Personagens' },
    { key: 'motionBlurAtivo', label: 'Rastro de Movimento' },
    { key: 'cameraDinamica', label: 'Câmera Dinâmica' },
    { key: 'nevoaAtmosfera', label: 'Névoa e Atmosfera' },
    { key: 'particulasAr', label: 'Partículas no Ar' },
    { key: 'reflexoSol', label: 'Reflexo do Sol' },
    { key: 'ventoArvores', label: 'Vento nas Árvores' },
];

/**
 * Menu minimalista oficial dentro da Fase Cidade (HIDEFALL):
 * - Apenas 2 botões no canto superior direito: Configurações (engrenagem WebP) e Sair (porta WebP).
 * - Modal de Configurações padronizado (`HidefallModal`) com Qualidade Gráfica + 8 chaves On/Off.
 * - Modal de Confirmação de Saída padronizado (`HidefallModal`) com ícone WebP da porta luminosa.
 */
export default function MenuJogoFase({
    onAplicarConfig,
    onRestaurarPadrao,
    onConfirmarSaida,
}: MenuJogoFaseProps) {
    const [configAberta, setConfigAberta] = useState(false);
    const [sairAberto, setSairAberto] = useState(false);
    const [quick, setQuick] = useState<PlayerQuickSettings>(() => extrairQuickSettings(loadGameSettings()));

    const abrirConfig = () => {
        audioEngine.tocarUiAbrir();
        setQuick(extrairQuickSettings(loadGameSettings()));
        setConfigAberta(true);
    };

    const alterarQualidade = (id: QualityModeId) => {
        setQuick(prev => ({ ...prev, qualityMode: id }));
        onAplicarConfig({ qualityMode: id });
    };

    const alternarChave = (key: keyof Omit<PlayerQuickSettings, 'qualityMode'>) => {
        setQuick(prev => {
            const novoValor = !prev[key];
            onAplicarConfig({ [key]: novoValor });
            return { ...prev, [key]: novoValor };
        });
    };

    const aoRestaurarPadrao = () => {
        onRestaurarPadrao();
        setQuick(extrairQuickSettings(loadGameSettings()));
    };

    return (
        <>
            {/* 2 Botões Oficiais no Canto Superior Direito (substituem Opções e ☰ dentro da fase) */}
            <div className="fixed top-3 right-3 z-35 flex items-center gap-2">
                <button
                    type="button"
                    aria-label="Configurações"
                    title="Configurações"
                    onClick={abrirConfig}
                    className="flex h-10 w-10 items-center justify-center rounded-[13px] border border-[#f5c451]/45 bg-[#0b1021]/82 shadow-[0_6px_18px_rgba(0,0,0,0.48)] backdrop-blur-md transition hover:border-[#ffe58f]/85 hover:bg-[#131d38]/90 active:scale-95"
                >
                    <img
                        src="/app/img/icones/engrenagem-config.webp"
                        alt="Configurações"
                        className="h-5 w-5 object-contain pointer-events-none"
                    />
                </button>

                <button
                    type="button"
                    aria-label="Sair da partida"
                    title="Sair da partida"
                    onClick={() => {
                        audioEngine.tocarUiAbrir();
                        setSairAberto(true);
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-[13px] border border-[#f5c451]/45 bg-[#0b1021]/82 shadow-[0_6px_18px_rgba(0,0,0,0.48)] backdrop-blur-md transition hover:border-rose-400/80 hover:bg-[#221221]/90 active:scale-95"
                >
                    <img
                        src="/app/img/icones/porta-sair.webp"
                        alt="Sair"
                        className="h-5 w-5 object-contain pointer-events-none"
                    />
                </button>
            </div>

            {/* Modal Oficial: CONFIGURAÇÕES */}
            <HidefallModal
                aberto={configAberta}
                onFechar={() => setConfigAberta(false)}
                titulo="Configurações"
                mostrarMarcaTopo
                larguraMaxima="lg"
                zIndexClass="z-50"
                rodape={
                    <>
                        <button
                            type="button"
                            onClick={aoRestaurarPadrao}
                            className="text-xs font-semibold text-slate-300 transition hover:text-[#ffe58f] active:scale-95"
                        >
                            ↺ Restaurar Padrão
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                audioEngine.tocarUiConfirmar();
                                setConfigAberta(false);
                            }}
                            className="rounded-full border border-[#ffe58f]/80 bg-gradient-to-b from-[#ffe58f] via-[#f5c451] to-[#c9871d] px-6 py-1.5 text-xs font-black uppercase tracking-[0.12em] text-[#111827] shadow-[0_0_18px_rgba(245,196,81,0.38)] transition hover:brightness-105 active:scale-95"
                        >
                            Concluir
                        </button>
                    </>
                }
            >
                {/* Seletor de Qualidade Gráfica (4 níveis) */}
                <div className="mb-4">
                    <p className="mb-2 text-center text-[11px] font-extrabold uppercase tracking-[0.18em] text-[#ffe58f]">
                        Qualidade Gráfica
                    </p>
                    <div className="grid grid-cols-4 gap-1.5 rounded-full border border-[#f5c451]/25 bg-[#080d1c]/80 p-1">
                        {NIVEIS_QUALIDADE.map(nivel => {
                            const ativo = quick.qualityMode === nivel.id;
                            return (
                                <button
                                    key={nivel.id}
                                    type="button"
                                    onClick={() => alterarQualidade(nivel.id)}
                                    className={`rounded-full px-2 py-1.5 text-[11px] font-bold transition sm:text-xs ${
                                        ativo
                                            ? 'bg-gradient-to-b from-[#ffe58f] via-[#f5c451] to-[#c9871d] text-[#111827] shadow-[0_0_14px_rgba(245,196,81,0.45)]'
                                            : 'text-slate-300 hover:text-white'
                                    }`}
                                >
                                    {nivel.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Grade 2x4 de Chaves On/Off Reais */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {CHAVES_CONFIG.map(item => {
                        const ligado = quick[item.key];
                        return (
                            <button
                                key={item.key}
                                type="button"
                                role="switch"
                                aria-checked={ligado}
                                onClick={() => alternarChave(item.key)}
                                className="flex items-center justify-between gap-3 rounded-xl border border-[#f5c451]/20 bg-[#101933]/75 px-3.5 py-2.5 text-left transition hover:border-[#f5c451]/45 active:scale-[0.99]"
                            >
                                <span className="text-xs font-semibold text-slate-100 sm:text-[13px]">
                                    {item.label}
                                </span>
                                <span
                                    aria-hidden="true"
                                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                                        ligado
                                            ? 'border-[#ffe58f]/85 bg-gradient-to-r from-[#c9871d] to-[#f5c451]'
                                            : 'border-white/20 bg-slate-800/90'
                                    }`}
                                >
                                    <span
                                        className={`inline-block h-4 w-4 rounded-full shadow-md transition-transform ${
                                            ligado
                                                ? 'translate-x-5 bg-[#fff8dc]'
                                                : 'translate-x-1 bg-slate-400'
                                        }`}
                                    />
                                </span>
                            </button>
                        );
                    })}
                </div>
            </HidefallModal>

            {/* Modal Oficial: CONFIRMAÇÃO DE SAÍDA */}
            <HidefallModal
                aberto={sairAberto}
                onFechar={() => setSairAberto(false)}
                mostrarBotaoFechar={false}
                larguraMaxima="sm"
                zIndexClass="z-50"
            >
                <div className="flex flex-col items-center py-2 text-center">
                    <img
                        src="/app/img/icones/porta-sair.webp"
                        alt="Sair da partida"
                        className="mb-3 h-16 w-16 object-contain drop-shadow-[0_0_18px_rgba(245,196,81,0.55)]"
                    />
                    <h2 className="bg-gradient-to-b from-[#fff2c2] via-[#f5c451] to-[#c9871d] bg-clip-text text-xl font-black uppercase tracking-[0.1em] text-transparent">
                        Sair da Partida?
                    </h2>
                    <p className="mt-2 max-w-[280px] text-xs leading-relaxed text-slate-200 sm:text-sm">
                        Você sairá da rodada atual e voltará para o menu inicial.
                    </p>

                    <div className="mt-5 grid w-full grid-cols-2 gap-3">
                        <button
                            type="button"
                            onClick={() => {
                                audioEngine.tocarUiFechar();
                                setSairAberto(false);
                            }}
                            className="rounded-full border border-[#f5c451]/65 bg-[#121d3a]/90 px-4 py-2.5 text-xs font-extrabold uppercase tracking-[0.1em] text-[#ffe58f] transition hover:border-[#ffe58f] hover:bg-[#1a2950] active:scale-95"
                        >
                            Continuar
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                audioEngine.tocarUiConfirmar();
                                setSairAberto(false);
                                onConfirmarSaida();
                            }}
                            className="rounded-full border border-rose-300/60 bg-gradient-to-b from-[#ef4444] via-[#dc2626] to-[#991b1b] px-4 py-2.5 text-xs font-extrabold uppercase tracking-[0.1em] text-white shadow-[0_0_18px_rgba(220,38,38,0.45)] transition hover:brightness-110 active:scale-95"
                        >
                            Sair
                        </button>
                    </div>
                </div>
            </HidefallModal>
        </>
    );
}
