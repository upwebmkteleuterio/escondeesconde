/**
 * Controlador global de animacoes avancadas de locomocao:
 * 1. Parada procedural casada com o pe da passada (aguarda o pe atual pousar -> pararCorridaDir ou pararCorridaEsq)
 * 2. Giro de 180 graus correndo (giro180Dir / giro180Esq) com historico curto de direcao (funciona no touch e WASD)
 * 3. Olhar horizontal seguindo a camera APENAS parado e APENAS quando o jogador move a camera:
 *    - 0 a 60 graus: apenas a cabeca gira suavemente
 *    - 60 a 108 graus (ate passar do ombro): cabeca mantem no limite natural sem girar o corpo
 *    - Acima de 108 graus (passou do ombro): mescla suavemente Looking Behind (pes plantados, lado travado no 360)
 */

const VEL_MIN_CORRIDA = 2.45;       // Velocidade minima para considerar corrida ativa
const TEMPO_MIN_CORRENDO = 0.22;    // Evita freio em toquinhos rapidos
const GRACA_CORRIDA_180 = 0.18;     // Janela de graca ao cruzar o centro no joystick/teclado para 180
const ANGULO_GIRO_180 = 2.02;       // ~116 graus em relacao a direcao recente de corrida -> dispara giro 180
const DURACAO_PARAR = 0.68;         // Duracao da animacao de parada com peso
const DURACAO_GIRO_180 = 0.52;      // Duracao do giro 180 correndo
const TEMPO_MAX_ESPERA_PE = 0.22;   // Seguranca maxima aguardando o pe atual terminar a passada

const LIMITE_CABECA_RAD = 1.04;     // ~60 graus: limite natural da cabeca
const INICIO_OLHAR_TRAS_RAD = 1.88; // ~108 graus: so entra no Looking Behind DEPOIS que passar do ombro
const FIM_OLHAR_TRAS_RAD = 2.70;    // ~155 graus: Looking Behind completo
const SAIR_TRAVA_LADO_RAD = 1.15;   // ~66 graus: destrava lado ao voltar para frente

function diffAnguloCurto(atual, alvo) {
    let d = (alvo - atual) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
}

function smoothstep(e0, e1, x) {
    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
}

function distFaseFrente(atual, alvo) {
    let d = alvo - atual;
    if (d < 0) d += 1;
    return d;
}

export function criarLocomocaoAvancada() {
    let tempoCorrendo = 0;
    let gracaCorrida = 0;
    let headingCorridaRecente = 0;
    let velCorridaRecente = 0;

    let acao = null; // 'aguardandoPeParada' | 'pararCorrida' | 'giro180'
    let estavaParado = true;
    let camYawParada = null;
    let cameraMoveuParado = false;
    let yawCameraSuave = 0;
    let ladoTravadoTras = 0; // 0 = livre, +1 = direita, -1 = esquerda

    function iniciarGiro180(headingAtual, targetHeading, speedRef) {
        const diff = diffAnguloCurto(headingAtual, targetHeading);
        const sentido = diff >= 0 ? 1 : -1;
        acao = {
            tipo: 'giro180',
            clip: sentido > 0 ? 'giro180Dir' : 'giro180Esq',
            tempo: 0,
            headingInicial: headingAtual,
            headingFinal: targetHeading,
            deltaAngulo: diff,
            velInicial: Math.max(VEL_MIN_CORRIDA, speedRef),
        };
        gracaCorrida = 0;
        tempoCorrendo = 0;
        return {
            tipo: 'giro180',
            clip: acao.clip,
            progresso: 0,
            heading: headingAtual,
            velX: Math.sin(headingAtual) * acao.velInicial * 0.40,
            velZ: Math.cos(headingAtual) * acao.velInicial * 0.40,
            freandoSolo: true,
        };
    }

    function iniciarParadaFinal(heading, velRef, clipParada) {
        const velDeslize = Math.min(2.25, Math.max(1.30, velRef * 0.48));
        acao = {
            tipo: 'pararCorrida',
            clip: clipParada,
            tempo: 0,
            heading,
            velDeslizeInicial: velDeslize,
        };
        return {
            tipo: 'pararCorrida',
            clip: clipParada,
            progresso: 0,
            heading,
            velX: Math.sin(heading) * velDeslize,
            velZ: Math.cos(heading) * velDeslize,
            freandoSolo: true,
        };
    }

    return {
        atualizar(dt, {
            grounded,
            rolling,
            movendo,
            speed,
            heading,
            targetHeading,
            targetSpeed,
            camYaw,
            cameraMovendoManual,
            runPhase,
            temContextual,
        }) {
            // Cancela qualquer acao de chao se pular ou rolar
            if (!grounded || rolling) {
                acao = null;
                tempoCorrendo = 0;
                gracaCorrida = 0;
                estavaParado = false;
                cameraMoveuParado = false;
                ladoTravadoTras = 0;
                yawCameraSuave = 0;
                return { acao: null, olhar: null };
            }

            // Atualiza memoria de corrida recente (para detectar 180 mesmo com 1-3 frames de transicao no joystick)
            if (movendo && speed >= VEL_MIN_CORRIDA && !acao) {
                tempoCorrendo = Math.min(1.0, tempoCorrendo + dt);
                gracaCorrida = GRACA_CORRIDA_180;
                velCorridaRecente = speed;
                // So atualiza headingCorridaRecente se o jogador NAO estiver no meio de uma virada brusca
                const diffRecente = Math.abs(diffAnguloCurto(headingCorridaRecente, heading));
                if (tempoCorrendo < 0.08 || diffRecente < 0.75) {
                    headingCorridaRecente = heading;
                }
            } else {
                gracaCorrida = Math.max(0, gracaCorrida - dt);
                if (gracaCorrida <= 0 && !movendo) {
                    tempoCorrendo = 0;
                }
            }

            // 1. GIRO 180 EM ANDAMENTO
            if (acao?.tipo === 'giro180') {
                acao.tempo += dt;
                const p = Math.min(1, acao.tempo / DURACAO_GIRO_180);
                const sRot = smoothstep(0.08, 0.86, p);
                const headingAtual = acao.headingInicial + acao.deltaAngulo * sRot;

                let velX, velZ;
                if (p < 0.36) {
                    const freio = 1 - smoothstep(0.0, 0.36, p);
                    const v = acao.velInicial * 0.40 * freio;
                    velX = Math.sin(acao.headingInicial) * v;
                    velZ = Math.cos(acao.headingInicial) * v;
                } else {
                    const acel = smoothstep(0.36, 1.0, p);
                    const v = (movendo ? targetSpeed : 1.3) * (0.28 + 0.72 * acel);
                    velX = Math.sin(acao.headingFinal) * v;
                    velZ = Math.cos(acao.headingFinal) * v;
                }

                const res = {
                    tipo: 'giro180',
                    clip: acao.clip,
                    progresso: p,
                    heading: headingAtual,
                    velX,
                    velZ,
                    freandoSolo: p < 0.32,
                };
                if (p >= 1) {
                    acao = null;
                    headingCorridaRecente = res.heading;
                    tempoCorrendo = movendo ? TEMPO_MIN_CORRENDO : 0;
                }
                estavaParado = false;
                cameraMoveuParado = false;
                return { acao: res, olhar: null };
            }

            // 2. DETECTA GIRO 180 CORRENDO (funciona inclusive durante graca/inicio da frenagem!)
            const podeGiro180 = movendo && (
                (speed >= VEL_MIN_CORRIDA && tempoCorrendo >= 0.12)
                || (gracaCorrida > 0 && velCorridaRecente >= VEL_MIN_CORRIDA)
            );
            if (podeGiro180 && (!acao || acao.tipo === 'aguardandoPeParada' || (acao.tipo === 'pararCorrida' && acao.tempo < 0.16))) {
                const diff180 = Math.abs(diffAnguloCurto(headingCorridaRecente, targetHeading));
                if (diff180 >= ANGULO_GIRO_180) {
                    estavaParado = false;
                    cameraMoveuParado = false;
                    return { acao: iniciarGiro180(heading, targetHeading, Math.max(speed, velCorridaRecente)), olhar: null };
                }
            }

            // 3. AGUARDANDO O PE ATUAL TERMINAR A PASSADA PARA ENCAIXAR A PARADA NO PE CERTO
            if (acao?.tipo === 'aguardandoPeParada') {
                if (movendo) {
                    acao = null;
                } else {
                    acao.tempo += dt;
                    const distRestante = distFaseFrente(runPhase, acao.faseAlvo);
                    const chegouNoPe = distRestante < 0.085 || distRestante > 0.90 || acao.tempo >= TEMPO_MAX_ESPERA_PE;
                    if (chegouNoPe) {
                        return { acao: iniciarParadaFinal(acao.heading, acao.velRef, acao.clipParada), olhar: null };
                    }
                    // Continua o passo final da corrida desacelerando suavemente ate o pe pousar
                    const v = acao.velRef * (0.78 - acao.tempo * 1.4);
                    return {
                        acao: {
                            tipo: 'aguardandoPeParada',
                            clip: null, // Mantem a animacao normal de run ate o pe pousar!
                            heading: acao.heading,
                            velX: Math.sin(acao.heading) * Math.max(1.8, v),
                            velZ: Math.cos(acao.heading) * Math.max(1.8, v),
                            freandoSolo: false,
                        },
                        olhar: null,
                    };
                }
            }

            // 4. PARADA DA CORRIDA EM ANDAMENTO (pararCorridaDir ou pararCorridaEsq)
            if (acao?.tipo === 'pararCorrida') {
                if (movendo) {
                    acao = null;
                } else {
                    acao.tempo += dt;
                    const p = Math.min(1, acao.tempo / DURACAO_PARAR);
                    const deslize = p < 0.50 ? Math.pow(1 - p / 0.50, 1.7) : 0;
                    const v = acao.velDeslizeInicial * deslize;
                    const res = {
                        tipo: 'pararCorrida',
                        clip: acao.clip,
                        progresso: p,
                        heading: acao.heading,
                        velX: Math.sin(acao.heading) * v,
                        velZ: Math.cos(acao.heading) * v,
                        freandoSolo: p < 0.35 && v > 0.35,
                    };
                    if (p >= 1) {
                        acao = null;
                        // Ao encerrar a parada, trava referencia da camera para NAO olhar para tras sozinha!
                        estavaParado = true;
                        camYawParada = camYaw;
                        cameraMoveuParado = false;
                        yawCameraSuave = 0;
                        ladoTravadoTras = 0;
                    }
                    return { acao: res, olhar: null };
                }
            }

            // 5. GATILHO PROCEDURAL DE PARADA DA CORRIDA (aguarda o pe atual concluir a passada)
            if (!movendo && tempoCorrendo >= TEMPO_MIN_CORRENDO && !temContextual) {
                tempoCorrendo = 0;
                // No run da Lia:
                // - fase 0.68..1.00 ou 0.00..0.18: pe esquerdo terminando apoio -> espera fase 0.18 -> freia com pe DIREITO (pararCorridaDir)
                // - fase 0.18..0.68: pe direito terminando apoio -> espera fase 0.68 -> freia com pe ESQUERDO (pararCorridaEsq)
                const peEsquerdoTerminando = runPhase < 0.18 || runPhase >= 0.68;
                const faseAlvo = peEsquerdoTerminando ? 0.18 : 0.68;
                const clipParada = peEsquerdoTerminando ? 'pararCorridaDir' : 'pararCorridaEsq';
                const velRef = Math.max(speed, velCorridaRecente);

                const distRestante = distFaseFrente(runPhase, faseAlvo);
                if (distRestante < 0.06) {
                    return { acao: iniciarParadaFinal(heading, velRef, clipParada), olhar: null };
                }

                acao = {
                    tipo: 'aguardandoPeParada',
                    tempo: 0,
                    heading,
                    velRef,
                    faseAlvo,
                    clipParada,
                };
                return {
                    acao: {
                        tipo: 'aguardandoPeParada',
                        clip: null,
                        heading,
                        velX: Math.sin(heading) * velRef * 0.80,
                        velZ: Math.cos(heading) * velRef * 0.80,
                        freandoSolo: false,
                    },
                    olhar: null,
                };
            }

            // 6. OLHAR HORIZONTAL + LOOKING BEHIND (SOMENTE QUANDO PARADO E QUANDO O JOGADOR MOVE A CAMERA!)
            const parado = !movendo && speed < 0.15 && !temContextual;
            if (!parado) {
                estavaParado = false;
                cameraMoveuParado = false;
                camYawParada = camYaw;
                ladoTravadoTras = 0;
                yawCameraSuave *= Math.exp(-dt * 12);
                return { acao: null, olhar: null };
            }

            // Acabou de parar agora: registra o angulo atual da camera e NAO olha ate o jogador mexer a camera!
            if (!estavaParado) {
                estavaParado = true;
                camYawParada = camYaw;
                cameraMoveuParado = false;
                ladoTravadoTras = 0;
                yawCameraSuave = 0;
            }

            if (!cameraMoveuParado && Number.isFinite(camYaw) && Number.isFinite(camYawParada)) {
                if (cameraMovendoManual || Math.abs(diffAnguloCurto(camYawParada, camYaw)) > 0.08) {
                    cameraMoveuParado = true;
                }
            }

            if (!cameraMoveuParado || !Number.isFinite(camYaw)) {
                yawCameraSuave *= Math.exp(-dt * 8);
                return { acao: null, olhar: null };
            }

            // Calcula angulo relativo da camera em relacao a frente do personagem
            let relYaw = diffAnguloCurto(heading, camYaw);

            // Trava o lado do Looking Behind depois que passar do ombro (> 108 graus)
            // para que girar a camera em 360 graus NUNCA inverta bruscamente o lado!
            if (ladoTravadoTras !== 0) {
                if (Math.abs(relYaw) < SAIR_TRAVA_LADO_RAD) {
                    ladoTravadoTras = 0;
                } else {
                    relYaw = ladoTravadoTras * Math.abs(relYaw);
                }
            } else if (Math.abs(relYaw) >= INICIO_OLHAR_TRAS_RAD) {
                ladoTravadoTras = relYaw >= 0 ? 1 : -1;
            }

            yawCameraSuave += (relYaw - yawCameraSuave) * (1 - Math.exp(-dt * 7.5));
            const absYaw = Math.abs(yawCameraSuave);
            const sinal = ladoTravadoTras !== 0 ? ladoTravadoTras : (yawCameraSuave >= 0 ? 1 : -1);

            // Faixa 1 (0..60 graus): cabeca acompanha suavemente
            // Faixa 2 (60..108 graus, passando pelo ombro): cabeca mantem no limite natural (±60 graus) sem girar corpo
            const cabecaYaw = Math.max(-LIMITE_CABECA_RAD, Math.min(LIMITE_CABECA_RAD, yawCameraSuave));

            // Faixa 3 (> 108 graus, passou do ombro): mescla suavemente Looking Behind (ja inicia em ~60 graus, zero balanco!)
            let olharTrasClip = null;
            let olharTrasProgresso = 0;
            if (absYaw > INICIO_OLHAR_TRAS_RAD) {
                olharTrasClip = sinal > 0 ? 'olharTrasDir' : 'olharTrasEsq';
                olharTrasProgresso = Math.min(1, (absYaw - INICIO_OLHAR_TRAS_RAD) / (FIM_OLHAR_TRAS_RAD - INICIO_OLHAR_TRAS_RAD));
            }

            return {
                acao: null,
                olhar: {
                    cabecaYaw,
                    olharTrasClip,
                    olharTrasProgresso,
                },
            };
        },

        resetar() {
            acao = null;
            tempoCorrendo = 0;
            gracaCorrida = 0;
            estavaParado = true;
            cameraMoveuParado = false;
            ladoTravadoTras = 0;
            yawCameraSuave = 0;
        },
    };
}
