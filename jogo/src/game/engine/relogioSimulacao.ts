export const SIMULACAO_HZ = 60;
export const MAX_PASSOS_POR_QUADRO = 8;

const PASSO_SEGUNDOS = 1 / SIMULACAO_HZ;
const MAX_TEMPO_ACUMULADO = PASSO_SEGUNDOS * MAX_PASSOS_POR_QUADRO;
const TOLERANCIA_SEGUNDOS = 1e-9;

export function criarRelogioSimulacao() {
    let acumulado = 0;

    function avancar(deltaSegundos: number, simular: (dt: number) => void): number {
        if (!Number.isFinite(deltaSegundos) || deltaSegundos <= 0) return acumulado / PASSO_SEGUNDOS;

        acumulado = Math.min(acumulado + deltaSegundos, MAX_TEMPO_ACUMULADO);
        while (acumulado + TOLERANCIA_SEGUNDOS >= PASSO_SEGUNDOS) {
            acumulado = Math.max(0, acumulado - PASSO_SEGUNDOS);
            simular(PASSO_SEGUNDOS);
        }
        return acumulado / PASSO_SEGUNDOS;
    }

    function resetar() {
        acumulado = 0;
    }

    return { avancar, resetar };
}
