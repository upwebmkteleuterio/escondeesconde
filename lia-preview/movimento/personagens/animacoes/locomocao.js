/**
 * Sistema global de Locomocao Organica (estilo Unreal Engine ALS / Lyra):
 * 1. Inercia fisica real 2D na corrida (curvas, retorno 180° com peso e desaceleracao natural ao parar)
 * 2. Inclinacao procedural (Lean & Banking) de tronco/quadril + absorcao sutil de joelho na freada
 * 3. Olhar horizontal nivelado nos olhos seguindo a camera (apenas parado e apos mexer a camera),
 *    com Looking Behind suave depois que a camera passa do ombro (> 108°) e lado travado no 360°.
 */

const LIMITE_CABECA_RAD = 1.04;     // ~60 graus: limite natural do giro da cabeca
const INICIO_OLHAR_TRAS_RAD = 1.88; // ~108 graus: so entra no Looking Behind depois do ombro
const FIM_OLHAR_TRAS_RAD = 2.70;    // ~155 graus: Looking Behind completo
const SAIR_TRAVA_LADO_RAD = 1.15;   // ~66 graus: destrava lado ao voltar para frente

function diffAnguloCurto(atual, alvo) {
    let d = (alvo - atual) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
}

function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
}

export function criarLocomocaoAvancada() {
    // Estado de inclinacao procedural suavizada (Lean & Banking)
    let leanPitch = 0;   // + frente (acelerando), - tras (freando/revertendo)
    let leanRoll = 0;    // inclinacao lateral nas curvas e giros
    let hipDropY = 0;    // leve absorcao de peso nos joelhos ao frear

    // Estado do olhar seguindo a camera (somente parado e apos mover a camera)
    let estavaParado = true;
    let camYawParada = null;
    let cameraMoveuParado = false;
    let yawCameraSuave = 0;
    let ladoTravadoTras = 0;

    return {
        /**
         * Calcula a fisica de inercia/momento no chao, lean procedural e olhar de camera.
         */
        atualizar(dt, {
            grounded,
            rolling,
            movendo,
            velX,
            velZ,
            heading,
            targetHeading,
            targetSpeed,
            onSteps,
            camYaw,
            cameraMovendoManual,
            temContextual,
        }) {
            const safeDt = Math.max(0.001, dt);
            const speedAtual = Math.hypot(velX, velZ);

            // No ar ou rolando: relaxa lean e reseta estado de olhar parado
            if (!grounded || rolling) {
                const relax = Math.exp(-safeDt * 10);
                leanPitch *= relax;
                leanRoll *= relax;
                hipDropY *= relax;
                estavaParado = false;
                cameraMoveuParado = false;
                ladoTravadoTras = 0;
                yawCameraSuave = 0;
                return {
                    movimento: null,
                    inercia: { leanPitch, leanRoll, hipDropY, freandoForte: false },
                    olhar: null,
                };
            }

            // === 1. FISICA DE MOMENTO / INERCIA 2D NO CHAO (ESTILO UNREAL ENGINE) ===
            const desejadoX = movendo ? Math.sin(targetHeading) * targetSpeed : 0;
            const desejadoZ = movendo ? Math.cos(targetHeading) * targetSpeed : 0;

            const dvX = desejadoX - velX;
            const dvZ = desejadoZ - velZ;
            const dvMag = Math.hypot(dvX, dvZ);

            // Alinhamento entre a velocidade atual e a direcao desejada (+1 = mesma direcao, -1 = retorno 180°)
            let dotAlinhamento = 1;
            if (movendo && speedAtual > 0.35 && targetSpeed > 0.1) {
                dotAlinhamento = (velX * desejadoX + velZ * desejadoZ) / (speedAtual * targetSpeed);
            }

            const invertendoCorrida = movendo && speedAtual > 1.8 && dotAlinhamento < -0.20;

            // Taxa de aceleracao/atrito fisica:
            // - Em escadas: resposta mais curta para precisao
            // - Freando ao soltar corrida: desaceleracao organica (~0.45s / ~0.50m de inercia com peso!)
            // - Revertendo 180° correndo: tracao de frenagem/pivote (~0.40-0.55m de inercia antes de voltar)
            // - Acelerando normal: resposta agil
            let taxaVel;
            if (onSteps) {
                taxaVel = movendo ? 20.0 : 22.0;
            } else if (!movendo) {
                taxaVel = speedAtual > 2.2 ? 9.4 : 13.5;
            } else if (invertendoCorrida) {
                taxaVel = 16.5;
            } else {
                taxaVel = 15.5;
            }

            let novoVelX = velX;
            let novoVelZ = velZ;
            if (dvMag > 0.0001) {
                const passo = Math.min(dvMag, taxaVel * safeDt);
                novoVelX += (dvX / dvMag) * passo;
                novoVelZ += (dvZ / dvMag) * passo;
            }
            const novaVel = Math.hypot(novoVelX, novoVelZ);
            if (!movendo && novaVel < 0.04) {
                novoVelX = 0;
                novoVelZ = 0;
            }

            // Giro natural do corpo:
            // - Quando movendo: vira suavemente para a direcao alvo (mais organico durante reversao 180°)
            // - Quando parando: mantem a direcao do embalo sem girar no vazio
            let novoHeading = heading;
            let turnRate = 0;
            if (movendo) {
                const diff = diffAnguloCurto(heading, targetHeading);
                turnRate = diff;
                const velGiro = invertendoCorrida ? 8.8 : 11.2;
                novoHeading = heading + diff * (1 - Math.exp(-safeDt * velGiro));
            }

            // === 2. LEAN & BANKING PROCEDURAL (PESO, CURVA E FREADA ORGANICA) ===
            const accelX = (novoVelX - velX) / safeDt;
            const accelZ = (novoVelZ - velZ) / safeDt;

            // Projeta aceleracao no espaco local do personagem (frente e direita)
            const fwdX = Math.sin(novoHeading);
            const fwdZ = Math.cos(novoHeading);
            const rightX = fwdZ;
            const rightZ = -fwdX;

            const accelLocalFrente = accelX * fwdX + accelZ * fwdZ;
            const accelLocalDir = accelX * rightX + accelZ * rightZ;

            // Lean frente/tras: acelera -> inclina leve p/ frente; freia/reverte -> inclina p/ tras absorvendo peso!
            let alvoPitch = 0;
            if (accelLocalFrente > 1.2) {
                alvoPitch = clamp((accelLocalFrente - 1.2) * 0.007, 0, 0.09);
            } else if (accelLocalFrente < -1.5 && speedAtual > 0.6) {
                // Freada ou reversao 180°: inclina para tras proporcional a forca real da freada
                alvoPitch = clamp(accelLocalFrente * 0.0135, -0.21, 0);
            }

            // Banking lateral nas curvas e giros 180° (igual corredor inclinando para dentro da curva)
            const alvoRoll = speedAtual > 0.7
                ? clamp(-accelLocalDir * 0.015, -0.22, 0.22)
                : 0;

            // Absorcao sutil de joelho/quadril durante freada forte ou reversao (nunca agacha demais!)
            const forcaFreio = (accelLocalFrente < -3.0 && speedAtual > 1.0)
                ? clamp((-accelLocalFrente - 3.0) / 14.0, 0, 1)
                : 0;
            const alvoDropY = -forcaFreio * 0.042;

            const suavLean = 1 - Math.exp(-safeDt * 9.0);
            leanPitch += (alvoPitch - leanPitch) * suavLean;
            leanRoll += (alvoRoll - leanRoll) * suavLean;
            hipDropY += (alvoDropY - hipDropY) * suavLean;

            const freandoForte = forcaFreio > 0.35 && speedAtual > 1.3;

            // === 3. OLHAR HORIZONTAL NIVELADO + LOOKING BEHIND (SOMENTE PARADO E SE MEXER A CAMERA) ===
            const parado = !movendo && novaVel < 0.14 && !temContextual;
            let olhar = null;

            if (!parado) {
                estavaParado = false;
                cameraMoveuParado = false;
                camYawParada = camYaw;
                ladoTravadoTras = 0;
                yawCameraSuave *= Math.exp(-safeDt * 12);
            } else {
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

                if (cameraMoveuParado && Number.isFinite(camYaw)) {
                    let relYaw = diffAnguloCurto(novoHeading, camYaw);

                    // Trava o lado apos passar do ombro (> 108°) para girar 360° sem inverter bruscamente
                    if (ladoTravadoTras !== 0) {
                        if (Math.abs(relYaw) < SAIR_TRAVA_LADO_RAD) {
                            ladoTravadoTras = 0;
                        } else {
                            relYaw = ladoTravadoTras * Math.abs(relYaw);
                        }
                    } else if (Math.abs(relYaw) >= INICIO_OLHAR_TRAS_RAD) {
                        ladoTravadoTras = relYaw >= 0 ? 1 : -1;
                    }

                    yawCameraSuave += (relYaw - yawCameraSuave) * (1 - Math.exp(-safeDt * 7.5));
                    const absYaw = Math.abs(yawCameraSuave);
                    const sinal = ladoTravadoTras !== 0 ? ladoTravadoTras : (yawCameraSuave >= 0 ? 1 : -1);

                    // 0..60°: giro natural da cabeca; 60..108°: segura no limite natural; >108°: Looking Behind nivelado
                    const cabecaYaw = clamp(yawCameraSuave, -LIMITE_CABECA_RAD, LIMITE_CABECA_RAD);
                    let olharTrasClip = null;
                    let olharTrasProgresso = 0;
                    if (absYaw > INICIO_OLHAR_TRAS_RAD) {
                        olharTrasClip = sinal > 0 ? 'olharTrasDir' : 'olharTrasEsq';
                        olharTrasProgresso = Math.min(1, (absYaw - INICIO_OLHAR_TRAS_RAD) / (FIM_OLHAR_TRAS_RAD - INICIO_OLHAR_TRAS_RAD));
                    }

                    olhar = {
                        cabecaYaw,
                        olharTrasClip,
                        olharTrasProgresso,
                    };
                } else {
                    yawCameraSuave *= Math.exp(-safeDt * 8);
                }
            }

            return {
                movimento: {
                    velX: novoVelX,
                    velZ: novoVelZ,
                    speed: novaVel,
                    heading: novoHeading,
                    turnRate,
                },
                inercia: {
                    leanPitch,
                    leanRoll,
                    hipDropY,
                    freandoForte,
                },
                olhar,
            };
        },

        resetar() {
            leanPitch = 0;
            leanRoll = 0;
            hipDropY = 0;
            estavaParado = true;
            cameraMoveuParado = false;
            ladoTravadoTras = 0;
            yawCameraSuave = 0;
        },
    };
}
