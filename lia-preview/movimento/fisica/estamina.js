/**
 * Motor real de Estamina & Hidratação (Água Corporal) — HIDEFALL.
 *
 * Regras exatas implementadas (espelhadas em jogo/src/game/rules/gameRules.ts):
 * - Carência FIXA de 6 segundos correndo antes de começar a consumir — vale tanto para Água
 *   quanto para Estamina (se estiver sem água, aguarda 6s correndo antes de consumir estamina).
 * - Ordem de queima após os 6s:
 *     1º consome a Água Corporal (3 gotas; 3,5s por gota);
 *     2º quando a água zera (ou se estiver sem água), passa a consumir a Estamina (6,0s cheia -> 0%).
 * - 3 Níveis de Estamina (comportamento real de descanso ao andar):
 *     - Nível 1 (Normal: > 30%): corrida 1.0x; andar ou ficar parado recarrega rápido (delay 1,2s, +28%/s).
 *     - Nível 2 (Cansado: > 15% e <= 30%): corrida desacelera (0.72x..1.0x); andar ou ficar parado
 *       ainda conta como descanso e recarrega a estamina!
 *     - Nível 3 (Exausto / último nível: <= 15% ou 0%): em 0% segurar correr vira andar pesado (0.56x);
 *       neste último nível, ANDAR continua drenando levemente e NÃO recarrega — é preciso PARAR para
 *       recuperar (delay 3,0s, recuperação lenta +15%/s até sair do nível exausto).
 */

import { agoraMs } from '../cenario/relogioSincronizado.js';

export const REGRAS_ESTAMINA = {
    cargasMaximasAgua: 3,
    segundosCorridaLivre: 6.0,
    duracaoAguaPorGotaSegundos: 3.5,
    duracaoEstaminaCheiaSegundos: 6.0,
    limiarCansacoPct: 30,
    limiarNivelExaustoPct: 15,
    drenoAndandoExaustoPctPorSegundo: 4.5,
    recuperacaoRapidaDelaySegundos: 1.2,
    recuperacaoExaustoDelaySegundos: 3.0,
    recuperacaoRapidaPctPorSegundo: 28,
    recuperacaoLentaPctPorSegundo: 15,
};

export function criarSistemaEstamina({ onAguaMudou } = {}) {
    const barFill = document.getElementById('staminaBarFill');

    const estado = {
        estamina: 100,                     // 0..100
        aguaNivel: REGRAS_ESTAMINA.cargasMaximasAgua, // 0..3.0 contínuo
        aguaGotas: REGRAS_ESTAMINA.cargasMaximasAgua, // inteiro 0..3 (gotas cheias/ativas)
        tempoCorrendoLivre: 0,             // 0..6s de carência fixa antes de consumir água ou estamina
        tempoDescansando: 0,               // tempo descansando para disparar delay de recuperação
        exausto: false,                    // Nível 3 (<= 15% ou 0%): precisa parar para recuperar
        recuperacaoLenta: false,           // true quando entrou no Nível 3
        multiplicadorVelocidade: 1.0,      // aplicado à velocidade de corrida
        status: 'normal',                  // 'normal' | 'queimando_agua' | 'cansado' | 'exausto'
    };

    let ultimaPctDom = -1;
    let ultimoStatusDom = '';
    let ultimasGotasNotificadas = estado.aguaGotas;
    let ultimoTickMs = agoraMs();

    function atualizarBarUI() {
        if (!barFill) return;
        const pct = Math.round(estado.estamina);
        if (pct !== ultimaPctDom) {
            ultimaPctDom = pct;
            barFill.style.width = `${pct}%`;
        }
        const statusVisual = estado.exausto
            ? 'exausto'
            : estado.estamina < REGRAS_ESTAMINA.limiarCansacoPct
                ? 'cansado'
                : 'normal';
        if (statusVisual !== ultimoStatusDom) {
            ultimoStatusDom = statusVisual;
            if (statusVisual === 'exausto') {
                barFill.className = 'h-full rounded-full bg-gradient-to-r from-rose-600 to-amber-500 animate-pulse transition-all duration-150';
            } else if (statusVisual === 'cansado') {
                barFill.className = 'h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-150';
            } else {
                barFill.className = 'h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-150';
            }
        }
    }

    function sincronizarGotas() {
        const novasGotas = Math.ceil(Math.max(0, estado.aguaNivel) - 0.001);
        estado.aguaGotas = Math.max(0, Math.min(REGRAS_ESTAMINA.cargasMaximasAgua, novasGotas));
        if (estado.aguaGotas !== ultimasGotasNotificadas) {
            ultimasGotasNotificadas = estado.aguaGotas;
            onAguaMudou?.(estado.aguaGotas, estado.aguaNivel);
        }
    }

    function adicionarAgua(qtd = 1) {
        if (estado.aguaGotas >= REGRAS_ESTAMINA.cargasMaximasAgua) return false;
        estado.aguaNivel = Math.min(
            REGRAS_ESTAMINA.cargasMaximasAgua,
            Math.floor(estado.aguaNivel) + qtd,
        );
        if (estado.aguaNivel <= estado.aguaGotas) {
            estado.aguaNivel = Math.min(REGRAS_ESTAMINA.cargasMaximasAgua, estado.aguaGotas + qtd);
        }
        sincronizarGotas();
        return true;
    }

    function atualizar(_dtFrame, { tentandoCorrer, movendo }) {
        // Tempo real por Timestamp (preciso mesmo a 10-15 FPS; teto de 0.25s protege contra pausa de tela)
        const agora = agoraMs();
        const dt = Math.min(Math.max(0, (agora - ultimoTickMs) / 1000), 0.25);
        ultimoTickMs = agora;

        const correndoAgora = Boolean(tentandoCorrer && movendo);
        const andandoAgora = Boolean(!tentandoCorrer && movendo);
        const noUltimoNivel = estado.exausto || estado.estamina <= REGRAS_ESTAMINA.limiarNivelExaustoPct;

        if (correndoAgora) {
            estado.tempoDescansando = 0;

            // Regra fixa de 6 segundos: aguarda 6s correndo antes de consumir Água OU Estamina!
            if (estado.tempoCorrendoLivre < REGRAS_ESTAMINA.segundosCorridaLivre && !estado.exausto) {
                estado.tempoCorrendoLivre = Math.min(
                    REGRAS_ESTAMINA.segundosCorridaLivre,
                    estado.tempoCorrendoLivre + dt,
                );
            } else {
                // Passou dos 6s fixos: queima 1º Água, depois Estamina
                if (estado.aguaNivel > 0) {
                    const taxaAgua = 1 / REGRAS_ESTAMINA.duracaoAguaPorGotaSegundos;
                    estado.aguaNivel = Math.max(0, estado.aguaNivel - dt * taxaAgua);
                    sincronizarGotas();
                } else {
                    const taxaEstamina = 100 / REGRAS_ESTAMINA.duracaoEstaminaCheiaSegundos;
                    estado.estamina = Math.max(0, estado.estamina - dt * taxaEstamina);
                    if (estado.estamina <= REGRAS_ESTAMINA.limiarNivelExaustoPct) {
                        estado.exausto = true;
                        estado.recuperacaoLenta = true;
                    }
                    if (estado.estamina <= 0.01) {
                        estado.estamina = 0;
                    }
                }
            }
        } else if (andandoAgora && noUltimoNivel) {
            // Último nível (Exausto <= 15%): andar também consome e NÃO recarrega — precisa parar para descansar!
            estado.tempoDescansando = 0;
            estado.estamina = Math.max(0, estado.estamina - dt * REGRAS_ESTAMINA.drenoAndandoExaustoPctPorSegundo);
        } else {
            // Níveis 1 e 2: andar OU ficar parado conta como descanso!
            // Nível 3 (Exausto): só entra aqui quando está PARADO!
            estado.tempoDescansando += dt;
            const delayNecessario = (estado.exausto || estado.recuperacaoLenta)
                ? REGRAS_ESTAMINA.recuperacaoExaustoDelaySegundos
                : REGRAS_ESTAMINA.recuperacaoRapidaDelaySegundos;

            if (estado.tempoDescansando >= delayNecessario) {
                if (estado.estamina < 100) {
                    const taxaRec = (estado.exausto || estado.recuperacaoLenta)
                        ? REGRAS_ESTAMINA.recuperacaoLentaPctPorSegundo
                        : REGRAS_ESTAMINA.recuperacaoRapidaPctPorSegundo;
                    estado.estamina = Math.min(100, estado.estamina + dt * taxaRec);
                    if (estado.exausto && estado.estamina >= REGRAS_ESTAMINA.limiarCansacoPct) {
                        estado.exausto = false;
                    }
                    if (estado.estamina >= 100) {
                        estado.recuperacaoLenta = false;
                    }
                }
                // Ao descansar (mesmo andando nos níveis 1 e 2), reseta suavemente a carência fixa de 6s
                estado.tempoCorrendoLivre = Math.max(0, estado.tempoCorrendoLivre - dt * 2.5);
            }
        }

        // Calcula multiplicador real de velocidade de corrida
        if (estado.estamina <= 0.01) {
            estado.multiplicadorVelocidade = 0.56;
            estado.status = 'exausto';
        } else if (estado.exausto || estado.estamina < REGRAS_ESTAMINA.limiarCansacoPct) {
            const frac = estado.estamina / REGRAS_ESTAMINA.limiarCansacoPct;
            estado.multiplicadorVelocidade = 0.72 + 0.28 * frac;
            estado.status = estado.exausto ? 'exausto' : 'cansado';
        } else {
            estado.multiplicadorVelocidade = 1.0;
            estado.status = (correndoAgora && estado.tempoCorrendoLivre >= REGRAS_ESTAMINA.segundosCorridaLivre && estado.aguaNivel > 0)
                ? 'queimando_agua'
                : 'normal';
        }

        atualizarBarUI();
        return estado;
    }

    atualizarBarUI();

    return {
        estado,
        atualizar,
        adicionarAgua,
    };
}
