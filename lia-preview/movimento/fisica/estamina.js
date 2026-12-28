/**
 * Motor real de Estamina & Hidratação (Água Corporal) — HIDEFALL.
 *
 * Regras exatas implementadas (espelhadas em jogo/src/game/rules/gameRules.ts):
 * - Carência de 7 segundos correndo antes de começar a consumir.
 * - Ordem de queima:
 *     1º consome a Água Corporal (3 gotas; 3,5s por gota);
 *     2º quando a água zera (ou se estiver sem água), passa a consumir a Estamina (6,0s cheia -> 0%).
 * - Desaceleração e Exaustão:
 *     - Estamina >= 30%: corrida normal (1.0x).
 *     - Estamina < 30%: desaceleração progressiva (0.72x -> 1.0x) + alerta visual âmbar.
 *     - Estamina 0%: exaustão — segurar correr faz andar pesado tentando correr (0.56x, sem disparar).
 * - Recuperação inteligente ao parar de correr:
 *     - Estamina moderada (> 25% e sem exaustão): delay curto de 1,2s e recuperação rápida (+28%/s).
 *     - Estamina muito baixa (<= 25%) ou exausta: delay longo de 3,0s e recuperação mais lenta (+15%/s).
 */

import { agoraMs } from '../cenario/relogioSincronizado.js';

export const REGRAS_ESTAMINA = {
    cargasMaximasAgua: 3,
    segundosCorridaLivre: 7.0,
    duracaoAguaPorGotaSegundos: 3.5,
    duracaoEstaminaCheiaSegundos: 6.0,
    limiarCansacoPct: 30,
    limiarRecuperacaoLentaPct: 25,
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
        tempoCorrendoLivre: 0,             // 0..7s de carência antes de queimar
        tempoDescansando: 0,               // tempo sem correr para disparar delay de recuperação
        exausto: false,                    // travado em exaustão até recuperar > 30%
        recuperacaoLenta: false,           // true quando forçou <= 25% ou exauriu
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
        // Completa a gota atual/próxima até o teto de 3 gotas cheias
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

        if (correndoAgora) {
            estado.tempoDescansando = 0;

            // 1) Carência de 7 segundos correndo livre antes de começar a queimar água/estamina
            if (estado.tempoCorrendoLivre < REGRAS_ESTAMINA.segundosCorridaLivre && !estado.exausto && estado.estamina >= 99.5) {
                estado.tempoCorrendoLivre = Math.min(
                    REGRAS_ESTAMINA.segundosCorridaLivre,
                    estado.tempoCorrendoLivre + dt,
                );
            } else {
                // Passou da carência de 7s (ou retomou corrida já desgastado): queima 1º Água, depois Estamina!
                if (estado.aguaNivel > 0) {
                    const taxaAgua = 1 / REGRAS_ESTAMINA.duracaoAguaPorGotaSegundos;
                    estado.aguaNivel = Math.max(0, estado.aguaNivel - dt * taxaAgua);
                    sincronizarGotas();
                } else {
                    const taxaEstamina = 100 / REGRAS_ESTAMINA.duracaoEstaminaCheiaSegundos;
                    estado.estamina = Math.max(0, estado.estamina - dt * taxaEstamina);
                    if (estado.estamina <= REGRAS_ESTAMINA.limiarRecuperacaoLentaPct) {
                        estado.recuperacaoLenta = true;
                    }
                    if (estado.estamina <= 0.01) {
                        estado.estamina = 0;
                        estado.exausto = true;
                        estado.recuperacaoLenta = true;
                    }
                }
            }
        } else {
            // Parou de correr (andando ou parado): conta delay e recupera conforme desgaste!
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
                } else {
                    // Com estamina cheia e descansando, zera suavemente o contador da carência de 7s
                    estado.tempoCorrendoLivre = Math.max(0, estado.tempoCorrendoLivre - dt * 2.5);
                }
            }
        }

        // Calcula multiplicador real de velocidade de corrida
        if (estado.exausto || estado.estamina <= 0.01) {
            // Exaustão: segurar correr vira "andar pesado tentando correr" (não dispara)
            estado.multiplicadorVelocidade = 0.56;
            estado.status = 'exausto';
        } else if (estado.estamina < REGRAS_ESTAMINA.limiarCansacoPct) {
            // Abaixo de 30%: desaceleração progressiva de 0.72x até 1.0x
            const frac = estado.estamina / REGRAS_ESTAMINA.limiarCansacoPct;
            estado.multiplicadorVelocidade = 0.72 + 0.28 * frac;
            estado.status = 'cansado';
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
