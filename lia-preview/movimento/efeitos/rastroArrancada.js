const TEMAS = {
    adrenalina: { cor: [1, 0.62, 0.16], duracao: 0.56, afastamento: 0.22, largura: 0.10 },
    supervelocidade: { cor: [0.27, 0.87, 1], duracao: 0.72, afastamento: 0.28, largura: 0.13 },
};
const VIDA_PONTO = 0.32;
const MAX_PONTOS = 16;

export function criarRastroArrancada(scene, nome = 'jogador') {
    let malha;
    let material;
    let tema = null;
    let esperouMovimento = false;
    let idadeArrancada = 0;
    let tempo = 0;
    let anterior = null;
    const pontos = [];
    const posicoes = new Float32Array(MAX_PONTOS * 4 * 3);
    const cores = new Float32Array(MAX_PONTOS * 4 * 4).fill(1);

    function preparar() {
        if (malha) return;
        const B = BABYLON;
        material = new B.ShaderMaterial('hfRastroArrancadaMat_' + nome, scene, {
            vertexSource: `
                attribute vec3 position;
                attribute vec2 uv;
                attribute vec4 color;
                uniform mat4 worldViewProjection;
                varying vec2 vUV;
                varying float vAlpha;
                void main() {
                    vUV = uv;
                    vAlpha = color.a;
                    gl_Position = worldViewProjection * vec4(position, 1.0);
                }
            `,
            fragmentSource: `
                precision mediump float;
                varying vec2 vUV;
                varying float vAlpha;
                uniform vec3 cor;
                void main() {
                    float largura = abs(vUV.x * 2.0 - 1.0);
                    float alpha = (1.0 - smoothstep(0.15, 1.0, largura)) * vAlpha;
                    float nucleo = 1.0 - smoothstep(0.0, 0.48, largura);
                    gl_FragColor = vec4(mix(cor, vec3(1.0), nucleo * 0.65), alpha);
                }
            `,
        }, {
            attributes: ['position', 'uv', 'color'],
            uniforms: ['worldViewProjection', 'cor'],
            needAlphaBlending: true,
        });
        material.backFaceCulling = false;
        material.disableDepthWrite = true;
        material.alphaMode = B.Engine.ALPHA_ADD;

        const indices = [];
        const uvs = [];
        for (let i = 0; i < MAX_PONTOS; i++) {
            uvs.push(0, 0, 1, 0, 0, 0, 1, 0);
            if (i === MAX_PONTOS - 1) continue;
            for (const lado of [0, 2]) {
                const v = i * 4 + lado;
                indices.push(v, v + 4, v + 1, v + 1, v + 4, v + 5);
            }
        }
        malha = new B.Mesh('hfRastroArrancada_' + nome, scene);
        malha.setVerticesData(B.VertexBuffer.PositionKind, posicoes, true);
        malha.setVerticesData(B.VertexBuffer.ColorKind, cores, true);
        malha.setVerticesData(B.VertexBuffer.UVKind, uvs);
        malha.setIndices(indices);
        malha.material = material;
        malha.isPickable = false;
        malha.setEnabled(false);
    }

    function acrescentar(pos, instante = tempo) {
        pontos.push({ x: pos.x, y: pos.y, z: pos.z, instante });
        if (pontos.length > MAX_PONTOS) pontos.shift();
    }

    function desenhar() {
        if (pontos.length < 2) {
            malha?.setEnabled(false);
            return;
        }
        const B = BABYLON;
        const ancora = pontos[pontos.length - 1];
        malha.position.set(ancora.x, ancora.y, ancora.z);
        posicoes.fill(0);
        for (let i = 0; i < pontos.length; i++) {
            const p = pontos[i];
            const antes = pontos[Math.max(0, i - 1)];
            const depois = pontos[Math.min(pontos.length - 1, i + 1)];
            const dx = depois.x - antes.x;
            const dz = depois.z - antes.z;
            const comprimento = Math.max(0.001, Math.hypot(dx, dz));
            const nx = -dz / comprimento;
            const nz = dx / comprimento;
            const frescor = Math.max(0, 1 - (tempo - p.instante) / VIDA_PONTO);
            const largura = tema.largura * (0.23 + frescor * 0.77);
            const afastamento = tema.afastamento + (1 - frescor) * 0.14;
            for (const lado of [-1, 1]) {
                const v = i * 4 + (lado === -1 ? 0 : 2);
                const lateral = lado * afastamento;
                const x = p.x - ancora.x + nx * lateral;
                const z = p.z - ancora.z + nz * lateral;
                const y = p.y - ancora.y + 0.26 + (1 - frescor) * 0.13;
                posicoes.set([x - nx * largura, y - 0.09, z - nz * largura,
                    x + nx * largura, y + 0.09, z + nz * largura], v * 3);
                const ponta = i === 0 || i === pontos.length - 1 ? 0.34 : 1;
                cores[v * 4 + 3] = cores[(v + 1) * 4 + 3] = frescor * ponta * 0.86;
            }
        }
        malha.subMeshes[0].indexCount = (pontos.length - 1) * 12;
        malha.updateVerticesData(B.VertexBuffer.PositionKind, posicoes, true);
        malha.updateVerticesData(B.VertexBuffer.ColorKind, cores);
        malha.setEnabled(true);
    }

    function limpar() {
        pontos.length = 0;
        malha?.setEnabled(false);
    }

    let poderAnterior = null;
    function atualizar(dt, pos, poder) {
        if (dt <= 0) return;
        tempo += dt;
        const proximo = Object.hasOwn(TEMAS, poder) ? poder : null;
        if (proximo !== poderAnterior) {
            poderAnterior = proximo;
            esperouMovimento = Boolean(proximo);
            idadeArrancada = 0;
            if (proximo) {
                limpar();
                tema = TEMAS[proximo];
                if (material) material.setColor3('cor', new BABYLON.Color3(...tema.cor));
            }
        }
        if (!pos) {
            anterior = null;
            limpar();
            return;
        }
        if (!anterior) anterior = { x: pos.x, y: pos.y, z: pos.z };
        const deslocamento = Math.hypot(pos.x - anterior.x, pos.z - anterior.z);
        if (deslocamento > Math.max(1.15, dt * 13) || Math.abs(pos.y - anterior.y) > 0.9) limpar();
        else if (proximo && idadeArrancada < tema.duracao) {
            if (esperouMovimento && deslocamento / dt > 1.35) {
                esperouMovimento = false;
                preparar();
                material.setColor3('cor', new BABYLON.Color3(...tema.cor));
                acrescentar(anterior, tempo - dt);
            }
            if (!esperouMovimento) {
                idadeArrancada += dt;
                const ultimo = pontos[pontos.length - 1];
                if (deslocamento > 0.01 && (!ultimo || Math.hypot(pos.x - ultimo.x, pos.z - ultimo.z) >= 0.095)) acrescentar(pos);
            }
        }
        anterior.x = pos.x;
        anterior.y = pos.y;
        anterior.z = pos.z;
        while (pontos.length && tempo - pontos[0].instante >= VIDA_PONTO) pontos.shift();
        desenhar();
    }

    return { atualizar, destruir() { malha?.dispose(); material?.dispose(); } };
}
