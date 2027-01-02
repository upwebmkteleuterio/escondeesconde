// Dois VFX locais em malhas da torre, com profundidade normal da cena.
const VERTEX_TORRE = `
    attribute vec3 position;
    attribute vec2 uv;
    uniform mat4 worldViewProjection;
    varying vec2 vUV;
    void main() {
        vUV = uv;
        gl_Position = worldViewProjection * vec4(position, 1.0);
    }
`;

function criarMaterial(scene, nome, fragmentSource, uniforms, samplers = []) {
    const material = new BABYLON.ShaderMaterial(nome, scene, { vertexSource: VERTEX_TORRE, fragmentSource }, {
        attributes: ['position', 'uv'],
        uniforms: ['worldViewProjection', ...uniforms],
        samplers,
        needAlphaBlending: true,
    });
    material.alphaMode = BABYLON.Engine.ALPHA_ADD;
    material.disableDepthWrite = true;
    material.backFaceCulling = false;
    return material;
}

const DURACAO_PULSO = 1.25;

export function criarPulsoChaoTorre(scene, root, raioBase) {
    const material = criarMaterial(scene, 'hfPulsoChaoTorreMat', `
        precision mediump float;
        varying vec2 vUV;
        uniform vec3 cor;
        uniform float fase;
        float anel(float raio, float centro, float largura) {
            return 1.0 - smoothstep(largura * 0.30, largura, abs(raio - centro));
        }
        void main() {
            float raio = length(vUV * 2.0 - 1.0);
            float externo = mix(0.21, 0.93, 1.0 - (1.0 - fase) * (1.0 - fase));
            float atraso = clamp((fase - 0.14) / 0.86, 0.0, 1.0);
            float interno = mix(0.15, 0.78, 1.0 - (1.0 - atraso) * (1.0 - atraso));
            float borda = (anel(raio, externo, 0.025) * 0.67 + anel(raio, externo, 0.065) * 0.24)
                * smoothstep(0.0, 0.085, fase);
            float eco = anel(raio, interno, 0.038) * 0.42 * smoothstep(0.14, 0.26, fase);
            float alpha = (borda + eco) * (1.0 - fase) * (1.0 - smoothstep(0.92, 0.99, raio));
            if (alpha < 0.004) discard;
            gl_FragColor = vec4(cor, alpha);
        }
    `, ['cor', 'fase']);
    const largura = raioBase * 8;
    const malha = BABYLON.MeshBuilder.CreateGround('hfPulsoChaoTorre', { width: largura, height: largura }, scene);
    malha.position.y = 0.063;
    malha.material = material;
    malha.parent = root;
    malha.isPickable = false;
    malha.setEnabled(false);
    let tempo = DURACAO_PULSO;

    function iniciar(cor) {
        tempo = 0;
        material.setColor3('cor', cor);
        material.setFloat('fase', 0);
        malha.setEnabled(true);
    }

    function atualizar(dt) {
        if (tempo >= DURACAO_PULSO) return;
        tempo += dt;
        if (tempo >= DURACAO_PULSO) malha.setEnabled(false);
        else material.setFloat('fase', tempo / DURACAO_PULSO);
    }

    function parar() {
        tempo = DURACAO_PULSO;
        malha.setEnabled(false);
    }

    return { iniciar, atualizar, parar, destruir() { malha.dispose(); material.dispose(); } };
}

export function criarMaterialFeixeDistorcido(scene, nome, textura, fase) {
    const material = criarMaterial(scene, nome, `
        precision mediump float;
        varying vec2 vUV;
        uniform sampler2D feixe;
        uniform float tempo;
        uniform float forca;
        uniform float opacidade;
        uniform float fase;
        void main() {
            vec2 uv = vUV;
            float y = uv.y;
            float envelope = smoothstep(0.035, 0.14, y) * (1.0 - smoothstep(0.86, 1.0, y));
            float movimento = sin(y * 21.0 - tempo * 4.1 + fase) * 0.031
                            + sin(y * 44.0 + tempo * 3.2 - fase) * 0.016;
            uv.x += movimento * envelope * forca;
            vec4 amostra = texture2D(feixe, uv);
            if (forca > 0.001) {
                float prisma = (0.012 + 0.006 * sin(y * 35.0 - tempo * 6.0)) * forca * envelope;
                amostra.r = texture2D(feixe, uv + vec2(prisma, 0.0)).r;
                amostra.b = texture2D(feixe, uv - vec2(prisma, 0.0)).b;
            }
            float alpha = amostra.a * opacidade;
            if (alpha < 0.003) discard;
            gl_FragColor = vec4(amostra.rgb, alpha);
        }
    `, ['tempo', 'forca', 'opacidade', 'fase'], ['feixe']);
    material.setTexture('feixe', textura);
    material.setFloat('fase', fase);
    material.setFloat('opacidade', 0);
    material.setFloat('tempo', 0);
    material.setFloat('forca', 1);
    return material;
}
