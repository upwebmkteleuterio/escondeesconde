/**
 * Motor de Estamina & Hidratação — Modo Aventura (Opção A) — HIDEFALL.
 *
 * Regras oficiais (espelhadas em jogo/src/game/rules/gameRules.ts):
 * - Carência FIXA de 10 segundos correndo antes de começar a consumir Água ou Estamina.
 * - Ordem de queima após os 10s:
 *     1º consome a Água Corporal (3 gotas; 3,5s por gota);
 *     2º quando a água zera (ou se estiver sem água), passa a consumir a Estamina (6,0s cheia -> 0%).
 * - Andar SEMPRE descansa e recarrega estamina (fim da penalidade que drenava andando).
 * - Quando a Estamina zera (0%) -> entra em `Recuperando Fôlego` (Opção A):
 *     - Mesmo segurando correr, o personagem anda normalmente e a barra VAI RECARREGANDO andando (+22%/s).
 *     - Se der uma respirada parado por 1,5s (pose de mão no joelho puxando o ar, cancelável na hora ao andar),
 *       a recarga acelera fortemente (+44%/s parado / +34%/s ao voltar a andar).
 *     - Ao bater 100%, a corrida destrava automaticamente e a contagem de 10s livres reinicia!
 * - Gole de Fôlego (Garrafinha de Água): coletar água restaura +1 gota E enche 100% da estamina na hora,
 *   tirando imediatamente do estado ofegante!
 */

import { agoraMs } from '../cenario/relogioSincronizado.js';

export const REGRAS_ESTAMINA = {
    cargasMaximasAgua: 3,
    segundosCorridaLivre: 10.0,
    duracaoAguaPorGotaSegundos: 3.5,
    duracaoEstaminaCheiaSegundos: 6.0,
    limiarCansacoPct: 30,
    respiradaParadoSegundos: 1.5,
    recargaAndandoOfegantePctPorSegundo: 22,
    recargaAposRespiradaAndandoPctPorSegundo: 34,
    recargaParadoFolegoPctPorSegundo: 44,
    recargaNormalPctPorSegundo: 28,
    delayRecargaNormalSegundos: 0.8,
};

export function criarSistemaEstamina({ onAguaMudou } = {}) {
    const barFill = document.getElementById('staminaBarFill');

    const estado = {
        estamina: 100,                                // 0..100
        aguaNivel: 0,                                 // 0..3.0 contínuo (nasce SEM água!)
        aguaGotas: 0,                                 // inteiro 0..3 (nasce SEM água!)
        tempoCorrendoLivre: 0,                        // 0..10s de carência fixa
        tempoDescansando: 0,                          // tempo sem correr (para recarga normal)
        tempoParadoFolego: 0,                         // tempo parado no modo ofegante (meta 1,5s)
        recuperandoFolego: false,                     // Opção A: zerou -> recarrega andando/parado até 100%
        respiradaAtivada: false,                      // true após dar 1,5s de respirada parado
        puxandoFolegoAnim: false,                     // true enquanto está parado em recuperandoFolego (pose mão no joelho)
        exausto: false,                               // espelho de recuperandoFolego para compatibilidade
        multiplicadorVelocidade: 1.0,
        status: 'normal',                             // 'normal' | 'queimando_agua' | 'cansado' | 'folego'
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
        const novasGotas = Math.ceil(Math.max(0, estado.aguaNivel) - 0.001);
        estado.aguaGotas = Math.max(0, Math.min(REGRAS_ESTAMINA.cargasMaximasAgua, novasGotas));
        if (estado.aguaGotas !== ultimasGotasNotificadas) {
            ultimasGotasNotificadas = estado.aguaGotas;
            onAguaMudou?.(estado.aguaGotas, estado.aguaNivel);
        }
    }

    /**
     * Coleta de Água + "Gole de Fôlego":
     * - Pode coletar se tiver menos de 3 gotas OU se estiver precisando de fôlego (estamina < 95%).
     * - Restaura +1 gota (até 3) E recupera 100% da estamina imediatamente!
     */
    function adicionarAgua(qtd = 1) {
        const precisaAgua = estado.aguaGotas < REGRAS_ESTAMINA.cargasMaximasAgua;
        const precisaFolego = estado.recuperandoFolego || estado.estamina < 95;
        if (!precisaAgua && !precisaFolego) return false;

        if (precisaAgua) {
            estado.aguaNivel = Math.min(
                REGRAS_ESTAMINA.cargasMaximasAgua,
                Math.floor(estado.aguaNivel) + qtd,
            );
            if (estado.aguaNivel <= estado.aguaGotas) {
                estado.aguaNivel = Math.min(REGRAS_ESTAMINA.cargasMaximasAgua, estado.aguaGotas + qtd);
            }
            sincronizarGotas();
        }

        // Gole de fôlego instantâneo!
        estado.estamina = 100;
        estado.recuperandoFolego = false;
        estado.exausto = false;
        estado.respiradaAtivada = false;
        estado.puxandoFolegoAnim = false;
        estado.tempoParadoFolego = 0;
        estado.tempoCorrendoLivre = 0;
        atualizarBarUI();
        return true;
    }

    function atualizar(_dtFrame, { tentandoCorrer, movendo }) {
        const agora = agoraMs();
        const dt = Math.min(Math.max(0, (agora - ultimoTickMs) / 1000), 0.25);
        ultimoTickMs = agora;

        const correndoAgora = Boolean(tentandoCorrer && movendo && !estado.recuperandoFolego);

        if (estado.recuperandoFolego) {
            // Opção A: recarrega SEMPRE até 100% (mesmo andando ou segurando correr!)
            if (!movendo) {
                estado.tempoParadoFolego += dt;
                estado.puxandoFolegoAnim = true;
                if (estado.tempoParadoFolego >= REGRAS_ESTAMINA.respiradaParadoSegundos) {
                    estado.respiradaAtivada = true;
                }
                const taxaParado = estado.respiradaAtivada
                    ? REGRAS_ESTAMINA.recargaParadoFolegoPctPorSegundo
                    : REGRAS_ESTAMINA.recargaAposRespiradaAndandoPctPorSegundo;
                estado.estamina = Math.min(100, estado.estamina + dt * taxaParado);
            } else {
                // Ao andar, cancela imediatamente a pose de mão no joelho e continua recarregando!
                estado.puxandoFolegoAnim = false;
                const taxaAndando = estado.respiradaAtivada
                    ? REGRAS_ESTAMINA.recargaAposRespiradaAndandoPctPorSegundo
                    : REGRAS_ESTAMINA.recargaAndandoOfegantePctPorSegundo;
                estado.estamina = Math.min(100, estado.estamina + dt * taxaAndando);
            }

            // Ao bater 100%, destrava a corrida automaticamente e reinicia os 10s livres!
            if (estado.estamina >= 100) {
                estado.estamina = 100;
                estado.recuperandoFolego = false;
                estado.exausto = false;
                estado.respiradaAtivada = false;
                estado.puxandoFolegoAnim = false;
                estado.tempoParadoFolego = 0;
                estado.tempoCorrendoLivre = 0;
            }
        } else if (correndoAgora) {
            estado.tempoDescansando = 0;
            estado.puxandoFolegoAnim = false;

            // Regra fixa de 10 segundos livres antes de consumir Água OU Estamina!
            if (estado.tempoCorrendoLivre < REGRAS_ESTAMINA.segundosCorridaLivre) {
                estado.tempoCorrendoLivre = Math.min(
                    REGRAS_ESTAMINA.segundosCorridaLivre,
                    estado.tempoCorrendoLivre + dt,
                );
            } else if (estado.aguaNivel > 0) {
                const antes = estado.aguaNivel;
                const taxaAgua = 1 / REGRAS_ESTAMINA.duracaoAguaPorGotaSegundos;
                estado.aguaNivel = Math.max(0, estado.aguaNivel - dt * taxaAgua);
                sincronizarGotas();
                // Ao zerar a última gota de água, concede nova carência de 10s antes de consumir estamina
                if (antes > 0 && estado.aguaNivel === 0) {
                    estado.tempoCorrendoLivre = 0;
                }
            } else {
                const taxaEstamina = 100 / REGRAS_ESTAMINA.duracaoEstaminaCheiaSegundos;
                estado.estamina = Math.max(0, estado.estamina - dt * taxaEstamina);
                if (estado.estamina <= 0.01) {
                    estado.estamina = 0;
                    estado.recuperandoFolego = true;
                    estado.exausto = true;
                    estado.respiradaAtivada = false;
                    estado.tempoParadoFolego = 0;
                }
            }
        } else {
            // Andando ou parado fora do modo ofegante: SEMPRE descansa e recarrega!
            estado.puxandoFolegoAnim = false;
            estado.tempoDescansando += dt;
            if (estado.tempoDescansando >= REGRAS_ESTAMINA.delayRecargaNormalSegundos) {
                if (estado.estamina < 100) {
                    const taxa = !movendo
                        ? REGRAS_ESTAMINA.recargaParadoFolegoPctPorSegundo
                        : REGRAS_ESTAMINA.recargaNormalPctPorSegundo;
                    estado.estamina = Math.min(100, estado.estamina + dt * taxa);
                }
                estado.tempoCorrendoLivre = Math.max(0, estado.tempoCorrendoLivre - dt * 2.5);
            }
        }

        // Velocidade física: no modo Recuperando Fôlego anda normalmente (sem travar!)
        if (estado.recuperandoFolego) {
            estado.multiplicadorVelocidade = 0.62;
            estado.status = 'folego';
        } else if (estado.estamina < REGRAS_ESTAMINA.limiarCansacoPct) {
            const frac = estado.estamina / REGRAS_ESTAMINA.limiarCansacoPct;
            estado.multiplicadorVelocidade = 0.78 + 0.22 * frac;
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

    function resetarParaRespawn() {
        estado.estamina = 100;
        estado.aguaNivel = 0;
        estado.aguaGotas = 0;
        estado.tempoCorrendoLivre = 0;
        estado.tempoDescansando = 0;
        estado.tempoParadoFolego = 0;
        estado.recuperandoFolego = false;
        estado.respiradaAtivada = false;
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
