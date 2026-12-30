import { REGRAS_JUIZ_PADRAO } from '@/game/engine/regrasJuiz';
import { ICONES_MEDALHA } from '@/game/engine/hudJuiz';
import type { MedalhaId } from '@/game/engine/juizOnisciente';

export interface MedalhaBadgeProps {
    medalhaId: MedalhaId;
    quantidade: number;
    compacto?: boolean;
}

const META_MEDALHA: Record<MedalhaId, { nome: string; corBorda: string }> = {
    furtividade_ativa: {
        nome: 'Furtividade Ativa',
        corBorda: 'border-sky-400/45',
    },
    fuga_restauracao: {
        nome: 'Fuga Limpa',
        corBorda: 'border-emerald-400/45',
    },
    fuga_no_limite: {
        nome: 'Fuga no Limite',
        corBorda: 'border-emerald-300/65',
    },
    coletor_ousado: {
        nome: 'Coletor Ousado',
        corBorda: 'border-violet-400/60',
    },
    visao_de_aguia: {
        nome: 'Visão de Águia',
        corBorda: 'border-amber-400/55',
    },
    golpe_de_poder: {
        nome: 'Golpe de Poder',
        corBorda: 'border-orange-400/60',
    },
    emboscada_dimensional: {
        nome: 'Emboscada Dimensional',
        corBorda: 'border-rose-400/65',
    },
    sexto_sentido: {
        nome: 'Sexto Sentido',
        corBorda: 'border-fuchsia-400/70',
    },
};

/**
 * Componente reutilizável de Medalha de Mérito (HIDEFALL).
 * Usa exclusivamente os ícones WebP oficiais aprovados + contador `×N` e peso de desempate.
 */
export default function MedalhaBadge({ medalhaId, quantidade, compacto = false }: MedalhaBadgeProps) {
    const meta = META_MEDALHA[medalhaId];
    const peso = REGRAS_JUIZ_PADRAO.medalhas.pesos[medalhaId] ?? 1;
    const conquistada = quantidade > 0;

    return (
        <div
            className={`relative flex flex-col items-center rounded-2xl border bg-[#0a1226]/85 text-center transition ${
                conquistada
                    ? `${meta.corBorda} shadow-[0_6px_18px_rgba(0,0,0,0.45)]`
                    : 'border-white/10 opacity-45 grayscale'
            } ${compacto ? 'p-2' : 'p-2.5'}`}
        >
            <div className="relative">
                <img
                    src={ICONES_MEDALHA[medalhaId]}
                    alt={meta.nome}
                    className={`${compacto ? 'h-11 w-11' : 'h-14 w-14'} object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]`}
                    loading="lazy"
                />
                {conquistada && (
                    <span className="absolute -right-1.5 -bottom-1 rounded-full border border-[#f5c451]/80 bg-[#0d162c] px-1.5 py-0.5 text-[10px] font-black leading-none text-[#ffe58f] shadow">
                        ×{quantidade}
                    </span>
                )}
            </div>
            <p className="mt-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-100 leading-tight">
                {meta.nome}
            </p>
            <span className="mt-0.5 font-mono text-[9px] font-bold text-amber-300/85">
                Peso +{peso} {peso > 1 ? 'pts' : 'pt'}
            </span>
        </div>
    );
}
