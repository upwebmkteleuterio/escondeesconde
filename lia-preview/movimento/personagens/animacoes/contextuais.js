/**
 * Gerenciador global e escalavel de animacoes contextuais/reativas.
 *
 * Cada comportamento contextual (ex.: espiar quina de parede, futuros poderes,
 * interacoes com objetos) e avaliado aqui a partir do estado do personagem e do
 * cenario, retornando qual clipe do esqueleto global deve assumir o controle.
 *
 * Funciona automaticamente para a Lia e para todos os personagens futuros que
 * compartilhem o esqueleto padrao, em qualquer fase (Cidade, Playground, Floresta, etc.).
 */

const ALTURA_MIN_PAREDE = 1.8;   // Ignora bancos, canteiros e muretas baixas
const LARGURA_MIN_PAREDE = 1.0;  // Ignora postes e troncos finos
const DIST_FACE_ENTRAR = 0.72;   // Distancia maxima da face do predio para encostar
const DIST_FACE_SAIR = 0.90;     // Histerese para nao piscar
const MARGEM_MAOS_ENTRAR = 0.45; // Garante parede solida atras das DUAS maos (~0.32m cada lado + folga)
const MARGEM_MAOS_SAIR = 0.36;
const DIST_QUINA_ENTRAR = 1.35;  // Zona justa na ponta da quina (0,45m a 1,35m da borda)
const DIST_QUINA_SAIR = 1.55;    // Histerese leve ao sair
const FRACAO_MAX_FACE = 0.34;    // Nunca dispara perto do meio mesmo em paredes mais estreitas
const VELOCIDADE_ENTRAR = 0.25;  // Permite engatar assim que desacelera contra a parede
const VELOCIDADE_SAIR = 0.32;
const TEMPO_PARADO_MIN = 0.14;   // Pequeno respiro ao parar para nao disparar no meio de uma curva

// Configuracao da interacao de pegar folhinha na arvore
const DIST_ARVORE_ENTRAR = 1.90;  // Raio maximo onde ficar 3s parado dispara a interacao
const DIST_ARVORE_ALVO = 0.78;    // Distancia ideal do tronco para a mao alcancar a copa (sem pegar no ar!)
const DIST_ARVORE_CHEGOU = 0.84;  // Margem de chegada para parar de andar e iniciar a pegada
const VEL_APROXIMAR_ARVORE = 1.25;// Velocidade calma de caminhada ate a arvore (m/s)
const TEMPO_MAX_APROXIMAR = 2.2;  // Seguranca caso haja algum obstaculo no caminho
const TEMPO_PARADO_ARVORE = 3.0;  // 3 segundos parado perto da arvore
const DURACAO_PEGAR_FOLHA = 4.6;  // Duracao do clipe pegarFolha (segundos)
const DURACAO_SEGURAR_FOLHA = 1.0;// 1 segundo com a folha na mao abaixada antes de sumir

/**
 * Encontra a arvore mais proxima dentro do raio de interacao.
 */
function detectarArvoreProxima(pos, paredes) {
    if (!paredes || !Array.isArray(paredes)) return null;
    let melhor = null;
    let menorDistSq = DIST_ARVORE_ENTRAR * DIST_ARVORE_ENTRAR;

    for (let i = 0; i < paredes.length; i++) {
        const w = paredes[i];
        if (!w || w.tipo !== 'arvore') continue;
        // Garante que o personagem esta no mesmo nivel aproximado da base da arvore
        if (Math.abs((pos.y || 0) - (w.baseY || 0)) > 1.2) continue;

        const dx = w.x - pos.x;
        const dz = w.z - pos.z;
        const distSq = dx * dx + dz * dz;
        if (distSq < menorDistSq) {
            menorDistSq = distSq;
            melhor = {
                arvore: w,
                dist: Math.sqrt(distSq),
                headingAlvo: Math.atan2(dx, dz),
                corFolha: w.corFolha || '#5da246',
            };
        }
    }
    return melhor;
}

/**
 * Avalia se o personagem esta encostado em uma face de predio perto de uma quina,
 * com parede solida atras das duas maos, e determina:
 *  - lado da quina ('espiarDireita' | 'espiarEsquerda')
 *  - headingAlvo (costas viradas para a parede, rosto para fora)
 *  - ponto ideal de encosto opcional na normal da parede
 */
function detectarEspiarQuina(pos, paredes, jaAtivo) {
    if (!paredes || !Array.isArray(paredes)) return null;

    const maxDistFace = jaAtivo ? DIST_FACE_SAIR : DIST_FACE_ENTRAR;
    const minMargemMaos = jaAtivo ? MARGEM_MAOS_SAIR : MARGEM_MAOS_ENTRAR;
    const maxDistQuina = jaAtivo ? DIST_QUINA_SAIR : DIST_QUINA_ENTRAR;

    let melhor = null;
    let melhorDist = maxDistFace;

    for (let i = 0; i < paredes.length; i++) {
        const w = paredes[i];
        if (!w || w.height < ALTURA_MIN_PAREDE) continue;
        if (w.w < LARGURA_MIN_PAREDE || w.d < LARGURA_MIN_PAREDE) continue;
        // Apenas se o personagem estiver no nivel da parede (nao acima do telhado)
        if (pos.y > w.height - 0.5) continue;

        const halfX = w.w * 0.5;
        const halfZ = w.d * 0.5;
        const relX = pos.x - w.x;
        const relZ = pos.z - w.z;

        // Testa as 4 faces verticais do predio (AABB)
        // Em Babylon (left-handed, +Y cima):
        //   heading = atan2(nx, nz) -> frente do personagem aponta para fora da parede (nx, nz)
        //   direita do personagem = (nz, -nx)
        let distFace = Infinity;
        let nx = 0, nz = 0;
        let dRight = -1, dLeft = -1;
        let larguraFace = 0;

        if (relZ >= halfZ && Math.abs(relX) <= halfX) {
            // Face +Z (normal = (0, +1), direita = (+1, 0))
            distFace = relZ - halfZ;
            nx = 0; nz = 1;
            dRight = halfX - relX;
            dLeft = halfX + relX;
            larguraFace = w.w;
        } else if (relZ <= -halfZ && Math.abs(relX) <= halfX) {
            // Face -Z (normal = (0, -1), direita = (-1, 0))
            distFace = -halfZ - relZ;
            nx = 0; nz = -1;
            dRight = halfX + relX;
            dLeft = halfX - relX;
            larguraFace = w.w;
        } else if (relX >= halfX && Math.abs(relZ) <= halfZ) {
            // Face +X (normal = (+1, 0), direita = (0, -1))
            distFace = relX - halfX;
            nx = 1; nz = 0;
            dRight = halfZ + relZ;
            dLeft = halfZ - relZ;
            larguraFace = w.d;
        } else if (relX <= -halfX && Math.abs(relZ) <= halfZ) {
            // Face -X (normal = (-1, 0), direita = (0, +1))
            distFace = -halfX - relX;
            nx = -1; nz = 0;
            dRight = halfZ - relZ;
            dLeft = halfZ + relZ;
            larguraFace = w.d;
        } else {
            continue;
        }

        if (distFace < 0 || distFace > melhorDist) continue;

        // Regra critica: as DUAS maos precisam ter parede solida atras das costas
        // (nao pode estar tao na ponta que uma mao fique no vazio)
        if (dRight < minMargemMaos || dLeft < minMargemMaos) continue;

        // Limite da zona de quina: no maximo 1,15m da ponta e nunca passando de 32% da face (mantem o meio livre)
        const limiteQuina = Math.min(maxDistQuina, larguraFace * FRACAO_MAX_FACE);
        const dQuina = Math.min(dRight, dLeft);
        if (dQuina > limiteQuina) continue;

        melhorDist = distFace;
        const quinaNaDireita = dRight <= dLeft;
        melhor = {
            tipo: 'espiarParede',
            clip: quinaNaDireita ? 'espiarDireita' : 'espiarEsquerda',
            headingAlvo: Math.atan2(nx, nz),
            normalX: nx,
            normalZ: nz,
            distFace,
            dQuina,
        };
    }

    return melhor;
}

/**
 * Cria o controlador de animacoes contextuais para um personagem.
 * @param {Array} paredes - Lista de predios/obstaculos/arvores (buildingData)
 */
export function criarAnimacoesContextuais(paredes) {
    let ativo = null;
    let tempoParado = 0;
    let tempoParadoArvore = 0;
    let tempoAcao = 0;
    let tempoAproximacao = 0;
    let arvoreAlvo = null;
    let arvoreConcluida = false;

    function iniciarPegarFolha(arvoreInfo) {
        tempoAcao = 0;
        ativo = {
            tipo: 'pegarFolha',
            clip: 'pegarFolha',
            oneShot: true,
            progresso: 0,
            headingAlvo: arvoreInfo.headingAlvo,
            corFolha: arvoreInfo.corFolha,
            folhaVisivel: false,
            escalaFolha: 0,
        };
        return ativo;
    }

    return {
        /**
         * Atualiza o estado contextual a cada frame.
         * @param {number} dt - Delta time em segundos
         * @param {{x:number, y:number, z:number}} pos - Posicao atual do personagem
         * @param {number} speed - Velocidade horizontal atual
         * @param {boolean} grounded - Se esta no chao
         * @param {boolean} emAcao - Se o jogador esta movendo, pulando, rolando, etc.
         * @returns {object|null} Descricao da animacao contextual ativa ou null
         */
        atualizar(dt, pos, speed, grounded, emAcao = false) {
            const caminhandoAteArvore = ativo?.tipo === 'aproximandoArvore';
            const limiteVel = ativo ? VELOCIDADE_SAIR : VELOCIDADE_ENTRAR;

            // Qualquer comando do jogador ou sair do chao interrompe imediatamente (e some a folha)
            if (!grounded || emAcao || (!caminhandoAteArvore && speed > limiteVel)) {
                ativo = null;
                tempoParado = 0;
                tempoParadoArvore = 0;
                tempoAcao = 0;
                tempoAproximacao = 0;
                arvoreAlvo = null;
                arvoreConcluida = false;
                return null;
            }

            tempoParado += dt;

            // 1a. Fase de aproximacao procedural: anda naturalmente ate ficar debaixo da copa da arvore
            if (caminhandoAteArvore && arvoreAlvo) {
                tempoAproximacao += dt;
                const dx = arvoreAlvo.arvore.x - pos.x;
                const dz = arvoreAlvo.arvore.z - pos.z;
                const dist = Math.hypot(dx, dz);
                const headingAlvo = Math.atan2(dx, dz);

                if (dist <= DIST_ARVORE_CHEGOU) {
                    arvoreAlvo.headingAlvo = headingAlvo;
                    tempoAproximacao = 0;
                    return iniciarPegarFolha(arvoreAlvo);
                }

                if (tempoAproximacao > TEMPO_MAX_APROXIMAR) {
                    ativo = null;
                    arvoreAlvo = null;
                    tempoAproximacao = 0;
                    arvoreConcluida = true;
                    return null;
                }

                ativo.headingAlvo = headingAlvo;
                ativo.distAlvo = Math.max(0, dist - DIST_ARVORE_ALVO);
                ativo.velocidadeCaminhada = VEL_APROXIMAR_ARVORE;
                return ativo;
            }

            // 1b. Execucao do one-shot de pegar folha + 1 segundo segurando com a mao abaixada
            if (ativo?.tipo === 'pegarFolha') {
                tempoAcao += dt;
                const duracaoTotal = DURACAO_PEGAR_FOLHA + DURACAO_SEGURAR_FOLHA;
                if (tempoAcao >= duracaoTotal) {
                    ativo = null;
                    tempoAcao = 0;
                    tempoParadoArvore = 0;
                    arvoreAlvo = null;
                    arvoreConcluida = true; // Nao repete em loop infinito ate o jogador se mexer
                    return null;
                }

                // Clipe roda de 0..1 nos 4.6s e segura o ultimo frame (mao abaixada) durante o 1.0s extra
                const progressoClipe = Math.min(1.0, tempoAcao / DURACAO_PEGAR_FOLHA);

                // Folha aparece na pegada (p=0.42), permanece na mao enquanto ela abaixa e fica 1s inteiro,
                // desaparecendo suavemente apenas nos ultimos 0.14s antes de encerrar e voltar ao idle
                let escalaFolha = 0;
                const tempoInicioFade = duracaoTotal - 0.14;
                if (progressoClipe >= 0.42) {
                    if (progressoClipe < 0.49) {
                        escalaFolha = (progressoClipe - 0.42) / 0.07;
                    } else if (tempoAcao > tempoInicioFade) {
                        escalaFolha = Math.max(0, (duracaoTotal - tempoAcao) / 0.14);
                    } else {
                        escalaFolha = 1;
                    }
                }

                // Passo para tras sincronizado (p=0.52..0.82) para sair debaixo da copa e mostrar a folha na mao!
                const DIST_RECUO_FOLHA = 0.65;
                let recuoPasso = 0;
                if (progressoClipe > 0.52 && progressoClipe <= 0.82) {
                    const u = (progressoClipe - 0.52) / 0.30;
                    const sAtual = u * u * (3 - 2 * u);
                    const sAnterior = ativo._sRecuo || 0;
                    recuoPasso = Math.max(0, (sAtual - sAnterior) * DIST_RECUO_FOLHA);
                    ativo._sRecuo = sAtual;
                } else if (progressoClipe > 0.82 && (ativo._sRecuo || 0) < 1) {
                    recuoPasso = Math.max(0, (1 - (ativo._sRecuo || 0)) * DIST_RECUO_FOLHA);
                    ativo._sRecuo = 1;
                }

                ativo.progresso = progressoClipe;
                ativo.recuoPasso = recuoPasso;
                ativo.folhaVisivel = escalaFolha > 0.01;
                ativo.escalaFolha = escalaFolha;
                return ativo;
            }

            if (!ativo && tempoParado < TEMPO_PARADO_MIN) {
                return null;
            }

            // 2. Prioridade: espiar na quina de um predio
            const espiar = detectarEspiarQuina(pos, paredes, ativo?.tipo === 'espiarParede');
            if (espiar) {
                ativo = espiar;
                tempoParadoArvore = 0;
                return ativo;
            }

            // 3. Interacao com arvore: parado por 3 segundos perto de uma arvore -> caminha ate debaixo da copa e pega folhinha
            if (!arvoreConcluida) {
                const arvore = detectarArvoreProxima(pos, paredes);
                if (arvore) {
                    tempoParadoArvore += dt;
                    if (tempoParadoArvore >= TEMPO_PARADO_ARVORE) {
                        arvoreAlvo = arvore;
                        if (arvore.dist > DIST_ARVORE_CHEGOU) {
                            tempoAproximacao = 0;
                            ativo = {
                                tipo: 'aproximandoArvore',
                                clip: null, // Usa a animacao real de caminhada (walk) sincronizada com os passos
                                headingAlvo: arvore.headingAlvo,
                                distAlvo: Math.max(0, arvore.dist - DIST_ARVORE_ALVO),
                                velocidadeCaminhada: VEL_APROXIMAR_ARVORE,
                                corFolha: arvore.corFolha,
                            };
                            return ativo;
                        }
                        return iniciarPegarFolha(arvore);
                    }
                } else {
                    tempoParadoArvore = 0;
                }
            }

            ativo = null;
            return null;
        },

        resetar() {
            ativo = null;
            tempoParado = 0;
            tempoParadoArvore = 0;
            tempoAcao = 0;
            tempoAproximacao = 0;
            arvoreAlvo = null;
            arvoreConcluida = false;
        },
    };
}
