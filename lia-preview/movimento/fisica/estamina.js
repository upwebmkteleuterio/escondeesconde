/**
 * Sistema Oficial de Estamina & Hidratação — HIDEFALL.
 *
 * Regras exatas aprovadas pelo usuário:
 * - Nasce e renasce com 0/3 gotas de água.
 * - Regra fixa de 10 segundos para CADA gota de água:
 *   • Correndo com água: a cada 10s exatos de corrida, consome 1 gota de água e reinicia o contador de 10s.
 *   • Correndo com 0 gotas: após 10s de corrida livre, começa a drenar a barra de estamina (6s até 0%).
 * - Descanso forçado de 2 segundos ao zerar a estamina (0%):
 *   • O personagem PARA automaticamente por 2.0s (bloqueia movimento e corrida, entra na pose ofegante).
 *   • Passados os 2.0s, volta ao normal se estiver parado ou volta a andar se mexer no controle, mas
 *     NÃO consegue correr até a estamina recarregar 100% (ou pegar uma garrafinha de água).
 * - Velocidade de recarga diferenciada:
 *   • Parou/andou ANTES de zerar: recarga rápida (38%/s parado, 24%/s andando).
 *   • Drenou até 0%: recarga mais lenta (16%/s até 100%).
 * - Coletar garrafinha de água ("Gole de Fôlego"): +1 gota (até 3) e restaura 100% da estamina na hora.
 */

import { agoraMs } from '../cenario/relogioSincronizado.js';

export const REGRAS_ESTAMINA = {
    segundosPorGotaAgua: 10.0,         // Exatamente 10s correndo para consumir cada gota
    segundosCorridaLivre: 10.0,        // 10s correndo antes de drenar estamina quando está sem água
    duracaoEstaminaCheiaSegundos: 6.0, // Tempo de 100% -> 0% drenando estamina sem água
    cargasMaximasAgua: 3,
    limiarCansacoPct: 35,              // Abaixo de 35% desacelera levemente
    descansoForcadoSegundos: 2.0,      // Zera estamina -> para obrigatoriamente 2s descansando
    recargaRapidaParadoPctPorSeg: 38,  // Recarga rápida se parou ANTES de zerar
    recargaRapidaAndandoPctPorSeg: 24, // Recarga andando se parou ANTES de zerar
    recargaLentaPosZeroPctPorSeg: 16,  // Recarga mais lenta quando drenou até 0%
    delayRecargaNormalSegundos: 0.6,
};

export function criarSistemaEstamina({ onAguaMudou, usarTempoSimulacao = false } = {}) {
    const barFill = document.getElementById('staminaBarFill');

    const estado = {
        estamina: 100,                  // 0..100
        aguaNivel: 0,                   // 0..3 (nasce SEM água!)
        aguaGotas: 0,                   // inteiro 0..3 (nasce SEM água!)
        tempoCorrendoLivre: 0,          // contador 0..10s (para cada gota OU para corrida livre sem água)
        tempoDescansando: 0,
        tempoDescansoForcado: 0,        // > 0 durante os 2.0s obrigatórios após zerar a estamina
        bloqueiaMovimento: false,       // true durante os 2.0s de descanso forçado
        recuperandoFolego: false,       // true quando zerou 0% e ainda está recarregando lento até 100%
        puxandoFolegoAnim: false,       // true durante os 2.0s de descanso forçado
        exausto: false,
        multiplicadorVelocidade: 1.0,
        status: 'normal',               // 'normal' | 'queimando_agua' | 'cansado' | 'folego'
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
        const statusVisual = estado.recuperandoFolego
            ? 'folego'
            : estado.estamina < REGRAS_ESTAMINA.limiarCansacoPct
                ? 'cansado'
                : 'normal';
        if (statusVisual !== ultimoStatusDom) {
            ultimoStatusDom = statusVisual;
            if (statusVisual === 'folego') {
                barFill.className = 'h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-300 animate-pulse transition-all duration-150';
            } else if (statusVisual === 'cansado') {
                barFill.className = 'h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-150';
            } else {
                barFill.className = 'h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-300 transition-all duration-150';
            }
        }
    }

    function sincronizarGotas() {
        const novasGotas = Math.max(0, Math.min(REGRAS_ESTAMINA.cargasMaximasAgua, Math.round(estado.aguaGotas)));
        estado.aguaGotas = novasGotas;
        estado.aguaNivel = novasGotas;
        if (estado.aguaGotas !== ultimasGotasNotificadas) {
            ultimasGotasNotificadas = estado.aguaGotas;
            onAguaMudou?.(estado.aguaGotas, estado.aguaNivel);
        }
    }

    /**
     * Coleta de Água + "Gole de Fôlego":
     * - +1 gota (até 3) E restaura 100% da estamina (encerra eventual modo ofegante).
     */
    function adicionarAgua(qtd = 1) {
        const precisaAgua = estado.aguaGotas < REGRAS_ESTAMINA.cargasMaximasAgua;
        const precisaFolego = estado.recuperandoFolego || estado.estamina < 95;
        if (!precisaAgua && !precisaFolego) return false;

        if (precisaAgua) {
            estado.aguaGotas = Math.min(REGRAS_ESTAMINA.cargasMaximasAgua, estado.aguaGotas + qtd);
            sincronizarGotas();
        }

        estado.estamina = 100;
        estado.recuperandoFolego = false;
        estado.exausto = false;
        estado.tempoDescansoForcado = 0;
        estado.bloqueiaMovimento = false;
        estado.puxandoFolegoAnim = false;
        estado.tempoCorrendoLivre = 0;
        atualizarBarUI();
        return true;
    }

    function atualizar(dtPasso, { tentandoCorrer, movendo }) {
        let dt = dtPasso;
        if (!usarTempoSimulacao) {
            const agora = agoraMs();
            dt = Math.min(Math.max(0, (agora - ultimoTickMs) / 1000), 0.25);
            ultimoTickMs = agora;
        }

        if (estado.recuperandoFolego) {
            // 1. Primeiros 2.0 segundos após zerar: descanso FORÇADO (para de andar e correr obrigatoriamente!)
            if (estado.tempoDescansoForcado > 0) {
                estado.tempoDescansoForcado = Math.max(0, estado.tempoDescansoForcado - dt);
                estado.bloqueiaMovimento = estado.tempoDescansoForcado > 0;
                estado.puxandoFolegoAnim = estado.bloqueiaMovimento;
            } else {
                estado.bloqueiaMovimento = false;
                estado.puxandoFolegoAnim = false;
            }

            // Recarga mais lenta por ter drenado até 0%
            estado.estamina = Math.min(100, estado.estamina + dt * REGRAS_ESTAMINA.recargaLentaPosZeroPctPorSeg);

            if (estado.estamina >= 100) {
                estado.estamina = 100;
                estado.recuperandoFolego = false;
                estado.exausto = false;
                estado.tempoDescansoForcado = 0;
                estado.bloqueiaMovimento = false;
                estado.puxandoFolegoAnim = false;
                estado.tempoCorrendoLivre = 0;
            }
        } else {
            const correndoAgora = Boolean(tentandoCorrer && movendo);
            estado.bloqueiaMovimento = false;
            estado.puxandoFolegoAnim = false;

            if (correndoAgora) {
                estado.tempoDescansando = 0;
                estado.tempoCorrendoLivre += dt;

                if (estado.aguaGotas > 0) {
                    // Regra exata: 10 segundos de corrida para CADA gota de água!
                    if (estado.tempoCorrendoLivre >= REGRAS_ESTAMINA.segundosPorGotaAgua) {
                        estado.tempoCorrendoLivre -= REGRAS_ESTAMINA.segundosPorGotaAgua;
                        estado.aguaGotas = Math.max(0, estado.aguaGotas - 1);
                        sincronizarGotas();
                    }
                } else if (estado.tempoCorrendoLivre > REGRAS_ESTAMINA.segundosCorridaLivre) {
                    // Sem água e passou de 10s correndo: drena estamina!
                    const excessoDt = Math.min(dt, estado.tempoCorrendoLivre - REGRAS_ESTAMINA.segundosCorridaLivre);
                    const taxaEstamina = 100 / REGRAS_ESTAMINA.duracaoEstaminaCheiaSegundos;
                    estado.estamina = Math.max(0, estado.estamina - excessoDt * taxaEstamina);

                    if (estado.estamina <= 0.01) {
                        estado.estamina = 0;
                        estado.recuperandoFolego = true;
                        estado.exausto = true;
                        estado.tempoDescansoForcado = REGRAS_ESTAMINA.descansoForcadoSegundos;
                        estado.bloqueiaMovimento = true;
                        estado.puxandoFolegoAnim = true;
                        estado.tempoCorrendoLivre = 0;
                    }
                }
            } else {
                // Parou ou está andando ANTES de zerar: recarrega mais rápido!
                estado.tempoDescansando += dt;
                if (estado.tempoDescansando >= REGRAS_ESTAMINA.delayRecargaNormalSegundos) {
                    if (estado.estamina < 100) {
                        const taxa = !movendo
                            ? REGRAS_ESTAMINA.recargaRapidaParadoPctPorSeg
                            : REGRAS_ESTAMINA.recargaRapidaAndandoPctPorSeg;
                        estado.estamina = Math.min(100, estado.estamina + dt * taxa);
                    }
                    estado.tempoCorrendoLivre = Math.max(0, estado.tempoCorrendoLivre - dt * 2.5);
                }
            }
        }

        // Velocidade física: bloqueado (0) nos 2s de descanso forçado; depois anda normal (sem correr) até recarregar 100%
        if (estado.bloqueiaMovimento) {
            estado.multiplicadorVelocidade = 0;
            estado.status = 'folego';
        } else if (estado.recuperandoFolego) {
            estado.multiplicadorVelocidade = 0.62;
            estado.status = 'folego';
        } else if (estado.estamina < REGRAS_ESTAMINA.limiarCansacoPct) {
            const frac = estado.estamina / REGRAS_ESTAMINA.limiarCansacoPct;
            estado.multiplicadorVelocidade = 0.78 + 0.22 * frac;
            estado.status = 'cansado';
        } else {
            estado.multiplicadorVelocidade = 1.0;
            estado.status = (tentandoCorrer && movendo && estado.aguaGotas > 0) ? 'queimando_agua' : 'normal';
        }

        atualizarBarUI();
        return estado;
    }

    function resetarParaRespawn() {
        estado.estamina = 100;
        estado.aguaNivel = 0;
        estado.aguaGotas = 0;
        estado.tempoCorrendoLivre = 0;
        estado.tempoDescansando = 0;
        estado.tempoDescansoForcado = 0;
        estado.bloqueiaMovimento = false;
        estado.recuperandoFolego = false;
        estado.puxandoFolegoAnim = false;
        estado.exausto = false;
        estado.multiplicadorVelocidade = 1.0;
        estado.status = 'normal';
        ultimasGotasNotificadas = -1;
        sincronizarGotas();
        atualizarBarUI();
    }

    atualizarBarUI();

    return {
        estado,
        atualizar,
        adicionarAgua,
        resetarParaRespawn,
    };
}
