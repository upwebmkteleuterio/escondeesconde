import { GLSL_CEU_NOTURNO } from './ceuNoturno.js';

// Cristas desenhadas em torno da Cidade. O vale de frente para a avenida (+Z)
// mantém a composição do menu: montanhas mais altas nos lados e baixas no centro.
const CAMADAS = [
    {
        base: 83, crista: 108, altura: 22, fase: 0.3, dia: '#677785', nevoa: 0.30, contrasteNoite: 0.56,
        perfil: [
            [-180, .44], [-162, .88], [-151, .53], [-137, .61], [-124, .37],
            [-103, .55], [-91, .97], [-78, .75], [-65, .49], [-54, .67],
            [-44, .94], [-39, 1.03], [-32, .83], [-21, .52], [-12, .62], [-4, .42],
            [3, .33], [11, .48], [19, .55], [27, .72], [35, .62], [47, .9],
            [54, .99], [65, .71], [82, .55], [93, .79], [108, .68], [125, .43],
            [143, .79], [153, .86], [169, .53],
        ],
    },
    {
        base: 115, crista: 154, altura: 35, fase: 2.2, dia: '#798494', nevoa: 0.53, contrasteNoite: 0.70,
        perfil: [
            [-180, .71], [-166, .49], [-151, .7], [-137, .9], [-121, .62],
            [-105, .46], [-93, .6], [-78, .92], [-63, .71], [-55, .56],
            [-46, .74], [-34, .7], [-25, .8], [-21, .79], [-11, .46], [-5, .49],
            [1, .37], [9, .52], [15, .61], [22, .77], [30, .7], [39, .92],
            [53, .81], [63, .61], [77, .67], [91, .47], [104, .59],
            [121, .87], [138, .61], [154, .48], [171, .79],
        ],
    },
    {
        base: 164, crista: 214, altura: 50, fase: 4.1, dia: '#8790a0', nevoa: 0.69, contrasteNoite: 0.82,
        perfil: [
            [-180, .66], [-170, .86], [-152, .61], [-137, .55], [-123, .76],
            [-112, .65], [-101, .84], [-86, .66], [-75, .65], [-65, .73],
            [-53, .88], [-42, .74], [-33, .67], [-24, .61], [-16, .65],
            [-8, .52], [0, .43], [8, .50], [17, .71], [24, .66], [31, .76],
            [40, .86], [53, .73], [64, .62], [78, .87], [94, .73], [111, .58],
            [124, .79], [141, .59], [155, .86], [166, .72],
        ],
    },
];

function registrarShaderMontanhas({ Effect }) {
    const shaders = Effect.ShadersStore;
    if (shaders.hfMontanhasVertexShader) return;

    shaders.hfMontanhasVertexShader = `
        precision highp float;
        attribute vec3 position;
        attribute vec4 color;
        uniform mat4 worldViewProjection;
        uniform vec3 cameraPosition;
        varying float relevo;
        varying vec3 direcao;
        void main() {
            relevo = color.r;
            direcao = position - cameraPosition;
            gl_Position = worldViewProjection * vec4(position, 1.0);
        }
    `;
    shaders.hfMontanhasFragmentShader = `
        precision mediump float;
        varying float relevo;
        varying vec3 direcao;
        uniform vec3 corMontanha;
        uniform vec3 corHorizonte;
        uniform float nevoa;
        uniform float intensidadeNoite;
        uniform float contrasteNoite;
        ${GLSL_CEU_NOTURNO}
        void main() {
            vec3 cor;
            if (intensidadeNoite >= 0.0) {
                vec3 ceu = corCeuNoturno(normalize(direcao).y, intensidadeNoite);
                // A luz difusa aproxima as camadas distantes da cor do céu.
                // Mesmo no topo da crista, a montanha continua mais escura que o céu ao lado.
                cor = ceu * contrasteNoite * mix(0.84, 1.0, relevo);
            } else {
                cor = mix(corMontanha * relevo, corHorizonte, nevoa);
            }
            gl_FragColor = vec4(cor, 1.0);
        }
    `;
}

export function criarMontanhasHorizonte(scene) {
    const { Color3, Mesh, ShaderMaterial, VertexData } = BABYLON;
    registrarShaderMontanhas(BABYLON);
    const camadas = CAMADAS.map((config, indice) => {
        const malha = new Mesh(`CidadeMontanhas_${indice}`, scene);
        const posicoes = [];
        const cores = [];
        const indices = [];

        for (const [i, [graus, fracaoAltura]] of config.perfil.entries()) {
            const angulo = graus * Math.PI / 180;
            const topo = config.altura * fracaoAltura;
            const raioCrista = config.crista + 5 * Math.sin(angulo * 7 + config.fase);
            const anguloEncosta = angulo + 0.026 * Math.sin(angulo * 11 + config.fase);

            posicoes.push(
                config.base * Math.sin(angulo), -9, config.base * Math.cos(angulo),
                (config.base + 10) * Math.sin(anguloEncosta), topo * 0.48, (config.base + 10) * Math.cos(anguloEncosta),
                raioCrista * Math.sin(angulo), topo, raioCrista * Math.cos(angulo),
            );
            const faceta = 0.90 + Math.sin(angulo * 10 + config.fase) * 0.08;
            cores.push(0.72, 0.72, 0.72, 1, faceta, faceta, faceta, 1, 1, 1, 1, 1);

            const atual = i * 3;
            const seguinte = ((i + 1) % config.perfil.length) * 3;
            indices.push(
                atual, seguinte, atual + 1, atual + 1, seguinte, seguinte + 1,
                atual + 1, seguinte + 1, atual + 2, atual + 2, seguinte + 1, seguinte + 2,
            );
        }

        const geometria = new VertexData();
        geometria.positions = posicoes;
        geometria.colors = cores;
        geometria.indices = indices;
        geometria.applyToMesh(malha);
        const material = new ShaderMaterial(`matMontanha_${indice}`, scene, {
            vertex: 'hfMontanhas', fragment: 'hfMontanhas',
        }, {
            attributes: ['position', 'color'],
            uniforms: ['worldViewProjection', 'cameraPosition', 'corMontanha', 'corHorizonte', 'nevoa', 'intensidadeNoite', 'contrasteNoite'],
        });
        material.backFaceCulling = false;
        material.setFloat('nevoa', config.nevoa);
        material.setFloat('contrasteNoite', config.contrasteNoite);
        material.setColor3('corMontanha', Color3.FromHexString(config.dia));
        malha.material = material;
        malha.isPickable = false;
        malha.receiveShadows = false;
        malha.freezeWorldMatrix();
        return material;
    });
    const horizonte = new Color3(-1, -1, -1);
    let intensidadeAnterior;
    function atualizar(ehNoite, intensidadeNoite = 0.75) {
        const intensidade = ehNoite ? intensidadeNoite : -1;
        if (intensidadeAnterior === intensidade && (ehNoite || horizonte.equals(scene.fogColor))) return;
        intensidadeAnterior = intensidade;
        if (!ehNoite) horizonte.copyFrom(scene.fogColor);
        for (const material of camadas) {
            material.setFloat('intensidadeNoite', intensidade);
            if (!ehNoite) material.setColor3('corHorizonte', horizonte);
        }
    }
    atualizar(false);
    return atualizar;
}
