/**
 * Controlador global de animacoes avancadas de locomocao:
 * 1. Parada com inercia/peso (pararCorrida) + leve deslize ao frear da corrida
 * 2. Giro de 180 graus correndo (giro180Dir / giro180Esq) com rotacao suave sincronizada
 * 3. Olhar horizontal seguindo a camera:
 *    - Ate ~52 graus: apenas a cabeca gira naturalmente (com leve inclinacao humana)
 *    - Acima de ~52 graus (parado): mescla progressivamente o clipe Looking Behind
 *      (olharTrasDir / olharTrasEsq) acompanhando o giro 360 da camera
 */

const VEL_MIN_CORRIDA = 2.65;      // Velocidade minima para considerar que estava correndo
const TEMPO_MIN_CORRENDO = 0.22;   // Evita disparar freio em toquinhos rapidos
const ANGULO_GIRO_180 = 2.22;      // ~127 graus para disparar o giro 180 na corrida
const DURACAO_PARAR = 0.72;        // Duracao da animacao de parada com peso
const DURACAO_GIRO_180 = 0.52;     // Duracao do giro 180 correndo

const LIMITE_PESCOCO_RAD = 0.90;   // ~51.5 graus: limite natural do giro humano da cabeca
const FIM_OLHAR_TRAS_RAD = 2.38;   // ~136 graus: ponto maximo do Looking Behind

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

export function criarLocomocaoAvancada() {
    let tempoCorrendo = 0;
    let acao = null; // { tipo: 'pararCorrida' | 'giro180', ... }
    let yawCameraSuave = 0;
    let ladoOlharTravado = 1; // +1 direita, -1 esquerda (evita troca brusca em 180 graus)

    return {
        /**
         * Atualiza a logica de parada, giro 180 e olhar de camera antes da movimentacao do frame.
         */
        atualizar(dt, {
            grounded,
            rolling,
            movendo,
            speed,
            heading,
            targetHeading,
            targetSpeed,
            camYaw,
            temContextual,
        }) {
            // 1. Atualiza olhar horizontal seguindo a camera (apenas esquerda/direita, sem cima/baixo)
            if (Number.isFinite(camYaw)) {
                let relYaw = diffAnguloCurto(heading, camYaw);
                // Histerese perto de 180 graus para nao pular bruscamente de ombro
                if (Math.abs(relYaw) > 2.92) {
                    relYaw = ladoOlharTravado * Math.abs(relYaw);
                } else if (Math.abs(relYaw) > 0.25) {
                    ladoOlharTravado = relYaw >= 0 ? 1 : -1;
                }
                const fator = 1 - Math.exp(-dt * 7.5);
                yawCameraSuave += (relYaw - yawCameraSuave) * fator;
            } else {
                yawCameraSuave *= Math.exp(-dt * 8);
            }

            // Cancela qualquer acao de chao se pular ou rolar
            if (!grounded || rolling) {
                acao = null;
                tempoCorrendo = 0;
                return { acao: null, olhar: null };
            }

            // 2. Se esta no meio de um GIRO 180
            if (acao?.tipo === 'giro180') {
                acao.tempo += dt;
                const p = Math.min(1, acao.tempo / DURACAO_GIRO_180);
                // Rotacao do root sincronizada com o pivote da perna (p = 0.08 .. 0.88)
                const sRot = smoothstep(0.08, 0.88, p);
                const headingAtual = acao.headingInicial + acao.deltaAngulo * sRot;

                // Deslize curto de frenagem no inicio (p < 0.36) e reaceleracao suave na nova direcao (p >= 0.36)
                let velX, velZ;
                if (p < 0.36) {
                    const freio = 1 - smoothstep(0.0, 0.36, p);
                    const v = acao.velInicial * 0.42 * freio;
                    velX = Math.sin(acao.headingInicial) * v;
                    velZ = Math.cos(acao.headingInicial) * v;
                } else {
                    const acel = smoothstep(0.36, 1.0, p);
                    const v = (movendo ? targetSpeed : 1.4) * (0.25 + 0.75 * acel);
                    velX = Math.sin(acao.headingFinal) * v;
                    velZ = Math.cos(acao.headingFinal) * v;
                }

                const resultado = {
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
                    tempoCorrendo = movendo ? TEMPO_MIN_CORRENDO : 0;
                }
                return { acao: resultado, olhar: null };
            }

            // 3. Se esta no meio da PARADA DA CORRIDA (pararCorrida)
            if (acao?.tipo === 'pararCorrida') {
                if (movendo) {
                    // Jogador voltou a andar/correr: sai imediatamente de forma suave
                    acao = null;
                } else {
                    acao.tempo += dt;
                    const p = Math.min(1, acao.tempo / DURACAO_PARAR);
                    // Leve deslize de massa nos primeiros 52% da parada (~0.40m total)
                    const deslize = p < 0.52 ? Math.pow(1 - p / 0.52, 1.7) : 0;
                    const v = acao.velDeslizeInicial * deslize;
                    const resultado = {
                        tipo: 'pararCorrida',
                        clip: 'pararCorrida',
                        progresso: p,
                        heading: acao.heading,
                        velX: Math.sin(acao.heading) * v,
                        velZ: Math.cos(acao.heading) * v,
                        freandoSolo: p < 0.35 && v > 0.35,
                    };
                    if (p >= 1) {
                        acao = null;
                    }
                    return { acao: resultado, olhar: null };
                }
            }

            // 4. Detecta gatilho de GIRO 180 correndo (inversao brusca >= 127 graus)
            if (movendo && speed >= VEL_MIN_CORRIDA && tempoCorrendo >= 0.14) {
                const diff = diffAnguloCurto(heading, targetHeading);
                if (Math.abs(diff) >= ANGULO_GIRO_180) {
                    const sentido = diff >= 0 ? 1 : -1;
                    acao = {
                        tipo: 'giro180',
                        clip: sentido > 0 ? 'giro180Dir' : 'giro180Esq',
                        tempo: 0,
                        headingInicial: heading,
                        headingFinal: targetHeading,
                        deltaAngulo: diff,
                        velInicial: speed,
                    };
                    return {
                        acao: {
                            tipo: 'giro180',
                            clip: acao.clip,
                            progresso: 0,
                            heading,
                            velX: Math.sin(heading) * speed * 0.42,
                            velZ: Math.cos(heading) * speed * 0.42,
                            freandoSolo: true,
                        },
                        olhar: null,
                    };
                }
            }

            // 5. Detecta gatilho de PARADA DA CORRIDA ao soltar o movimento apos correr
            if (!movendo && tempoCorrendo >= TEMPO_MIN_CORRENDO && !temContextual) {
                tempoCorrendo = 0;
                acao = {
                    tipo: 'pararCorrida',
                    tempo: 0,
                    heading,
                    velDeslizeInicial: Math.min(2.35, Math.max(1.35, speed * 0.52)),
                };
                return {
                    acao: {
                        tipo: 'pararCorrida',
                        clip: 'pararCorrida',
                        progresso: 0,
                        heading,
                        velX: Math.sin(heading) * acao.velDeslizeInicial,
                        velZ: Math.cos(heading) * acao.velDeslizeInicial,
                        freandoSolo: true,
                    },
                    olhar: null,
                };
            }

            // Acumula tempo correndo continuamente
            if (movendo && speed >= VEL_MIN_CORRIDA) {
                tempoCorrendo = Math.min(1.0, tempoCorrendo + dt);
            } else if (!movendo) {
                tempoCorrendo = Math.max(0, tempoCorrendo - dt * 4.0);
            } else if (speed < 2.0) {
                tempoCorrendo = 0;
            }

            // 6. Calcula estado do olhar horizontal seguindo a camera
            if (temContextual) {
                return { acao: null, olhar: null };
            }

            const absYaw = Math.abs(yawCameraSuave);
            const sinal = yawCameraSuave >= 0 ? 1 : -1;
            const parado = !movendo && speed < 0.16;

            // Dentro do limite natural do pescoco (<= 51.5 graus): apenas giro natural da cabeca
            const cabecaYaw = Math.max(-LIMITE_PESCOCO_RAD, Math.min(LIMITE_PESCOCO_RAD, yawCameraSuave)) * (parado ? 1.0 : 0.62);

            // Passou do limite natural do pescoco enquanto parado: aciona progressivamente o Looking Behind!
            let olharTrasClip = null;
            let olharTrasProgresso = 0;
            if (parado && absYaw > LIMITE_PESCOCO_RAD) {
                olharTrasClip = sinal > 0 ? 'olharTrasDir' : 'olharTrasEsq';
                olharTrasProgresso = Math.min(1, (absYaw - LIMITE_PESCOCO_RAD) / (FIM_OLHAR_TRAS_RAD - LIMITE_PESCOCO_RAD));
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
            yawCameraSuave = 0;
        },
    };
}
