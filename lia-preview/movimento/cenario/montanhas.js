const CAMADAS = [
    { base: 83, crista: 108, altura: 22, fase: 0.3, dia: '#677785', noite: '#152238', nevoa: 0.30 },
    { base: 115, crista: 154, altura: 35, fase: 2.2, dia: '#798494', noite: '#19263b', nevoa: 0.53 },
    { base: 164, crista: 214, altura: 50, fase: 4.1, dia: '#8790a0', noite: '#1d293e', nevoa: 0.69 },
];

const AMOSTRAS = 64;

function registrarShaderMontanhas({ Effect }) {
    const shaders = Effect.ShadersStore;
    if (shaders.hfMontanhasVertexShader) return;

    shaders.hfMontanhasVertexShader = `
        precision highp float;
        attribute vec3 position;
        attribute vec4 color;
        uniform mat4 worldViewProjection;
        varying float relevo;
        void main() {
            relevo = color.r;
            gl_Position = worldViewProjection * vec4(position, 1.0);
        }
    `;
    shaders.hfMontanhasFragmentShader = `
        precision mediump float;
        varying float relevo;
        uniform vec3 corMontanha;
        uniform vec3 corHorizonte;
        uniform float nevoa;
        void main() {
            vec3 cor = mix(corMontanha * relevo, corHorizonte, nevoa);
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

        for (let i = 0; i < AMOSTRAS; i++) {
            const angulo = i * 2 * Math.PI / AMOSTRAS;
            const onda = Math.cos(angulo * 3 + config.fase) * 0.22
                + Math.sin(angulo * 5 - config.fase) * 0.15
                + Math.cos(angulo * 9 + config.fase) * 0.09
                + Math.sin(angulo * 13 + config.fase) * 0.04;
            const topo = config.altura * (0.77 + onda);
            const raioCrista = config.crista + 5 * Math.sin(angulo * 7 + config.fase);
            const anguloEncosta = angulo + 0.026 * Math.sin(angulo * 11 + config.fase);

            posicoes.push(
                config.base * Math.cos(angulo), -9, config.base * Math.sin(angulo),
                (config.base + 10) * Math.cos(anguloEncosta), topo * 0.48, (config.base + 10) * Math.sin(anguloEncosta),
                raioCrista * Math.cos(angulo), topo, raioCrista * Math.sin(angulo),
            );
            const faceta = 0.90 + Math.sin(angulo * 10 + config.fase) * 0.08;
            cores.push(0.72, 0.72, 0.72, 1, faceta, faceta, faceta, 1, 1, 1, 1, 1);

            const atual = i * 3;
            const seguinte = ((i + 1) % AMOSTRAS) * 3;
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
            uniforms: ['worldViewProjection', 'corMontanha', 'corHorizonte', 'nevoa'],
        });
        material.backFaceCulling = false;
        material.setFloat('nevoa', config.nevoa);
        malha.material = material;
        malha.isPickable = false;
        malha.receiveShadows = false;
        malha.freezeWorldMatrix();
        return { material, dia: Color3.FromHexString(config.dia), noite: Color3.FromHexString(config.noite) };
    });
    const horizonte = new Color3(-1, -1, -1);
    let noiteAnterior;
    function atualizar(ehNoite) {
        if (noiteAnterior === ehNoite && horizonte.equals(scene.fogColor)) return;
        noiteAnterior = ehNoite;
        horizonte.copyFrom(scene.fogColor);
        for (const { material, dia, noite } of camadas) {
            material.setColor3('corMontanha', ehNoite ? noite : dia);
            material.setColor3('corHorizonte', horizonte);
        }
    }
    atualizar(false);
    return atualizar;
}
