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
const DIST_QUINA_ENTRAR = 1.15;  // Zona justa na ponta da quina (0,45m a 1,15m da borda)
const DIST_QUINA_SAIR = 1.35;    // Histerese leve ao sair
const FRACAO_MAX_FACE = 0.32;    // Nunca dispara perto do meio mesmo em paredes mais estreitas
const VELOCIDADE_ENTRAR = 0.14;  // Personagem precisa estar parado/encostado
const VELOCIDADE_SAIR = 0.24;
const TEMPO_PARADO_MIN = 0.18;   // Pequeno respiro ao parar para nao disparar no meio de uma curva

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
 * @param {Array} paredes - Lista de predios/obstaculos (buildingData)
 */
export function criarAnimacoesContextuais(paredes) {
    let ativo = null;
    let tempoParado = 0;

    return {
        /**
         * Atualiza o estado contextual a cada frame.
         * @param {number} dt - Delta time em segundos
         * @param {{x:number, y:number, z:number}} pos - Posicao atual do personagem
         * @param {number} speed - Velocidade horizontal atual
         * @param {boolean} grounded - Se esta no chao
         * @param {boolean} emAcao - Se esta pulando, rolando, etc.
         * @returns {object|null} Descricao da animacao contextual ativa ou null
         */
        atualizar(dt, pos, speed, grounded, emAcao = false) {
            const limiteVel = ativo ? VELOCIDADE_SAIR : VELOCIDADE_ENTRAR;
            if (!grounded || emAcao || speed > limiteVel) {
                ativo = null;
                tempoParado = 0;
                return null;
            }

            tempoParado += dt;
            if (!ativo && tempoParado < TEMPO_PARADO_MIN) {
                return null;
            }

            const espiar = detectarEspiarQuina(pos, paredes, ativo?.tipo === 'espiarParede');
            if (espiar) {
                ativo = espiar;
                return ativo;
            }

            ativo = null;
            return null;
        },

        resetar() {
            ativo = null;
            tempoParado = 0;
        },
    };
}
