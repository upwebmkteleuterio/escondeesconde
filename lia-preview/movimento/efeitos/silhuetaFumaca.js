export function criarSilhuetaFumaca(BABYLON, maxNuvens) {
    const centros = Array.from({ length: maxNuvens }, () => new BABYLON.Vector4());
    const escalas = Array.from({ length: maxNuvens }, () => new BABYLON.Vector3());
    const registrados = new WeakSet();
    const corFumaca = new BABYLON.Vector3();

    const nomesCentro = centros.map((_, i) => 'hfCentroFumaca' + i);
    const nomesEscala = escalas.map((_, i) => 'hfEscalaFumaca' + i);
    const uniformes = [
        { name: 'hfCorFumaca', size: 3, type: 'vec3' },
        ...nomesCentro.map(name => ({ name, size: 4, type: 'vec4' })),
        ...nomesEscala.map(name => ({ name, size: 3, type: 'vec3' })),
    ];

    class PluginSilhuetaFumaca extends BABYLON.MaterialPluginBase {
        constructor(material, saida) {
            super(material, 'HFSilhuetaFumaca', 240, {}, true, true);
            this.doNotSerialize = true;
            this.saida = saida;
        }

        getClassName() {
            return 'HFSilhuetaFumaca';
        }

        getUniforms() {
            return {
                ubo: uniformes,
                fragment: uniformes.map(({ type, name }) => 'uniform ' + type + ' ' + name + ';').join('\n'),
            };
        }

        bindForSubMesh(buffer) {
            for (let i = 0; i < maxNuvens; i++) {
                const centro = centros[i];
                buffer.updateFloat4(nomesCentro[i], centro.x, centro.y, centro.z, centro.w);
                buffer.updateVector3(nomesEscala[i], escalas[i]);
            }
            buffer.updateVector3('hfCorFumaca', corFumaca);
        }

        getCustomCode(tipo) {
            if (tipo !== 'fragment') return null;
            return {
                CUSTOM_FRAGMENT_DEFINITIONS: `
                    float hfTrechoFumaca(vec3 olho, vec3 alvo, vec4 centro, vec3 escala) {
                        if (centro.w <= 0.01) return 0.0;
                        vec3 origem = (olho - centro.xyz) * escala;
                        vec3 trajeto = alvo - olho;
                        vec3 direcao = trajeto * escala;
                        float a = dot(direcao, direcao);
                        if (a < 0.00001) return 0.0;
                        float b = dot(origem, direcao);
                        float delta = b * b - a * (dot(origem, origem) - 1.0);
                        if (delta <= 0.0) return 0.0;
                        float raiz = sqrt(delta);
                        float entrada = max(0.0, (-b - raiz) / a);
                        float saida = min(1.0, (-b + raiz) / a);
                        float borda = smoothstep(0.06, 0.7, raiz * inversesqrt(a));
                        return max(0.0, saida - entrada) * length(trajeto) * borda * centro.w;
                    }
                `,
                CUSTOM_FRAGMENT_BEFORE_FRAGCOLOR: `
                    if (hfCentroFumaca0.w > 0.01) {
                        float hfEspessura = 0.0;
                        ${nomesCentro.map((nome, i) =>
                            'hfEspessura += hfTrechoFumaca(vEyePosition.xyz, vPositionW, ' + nome + ', ' + nomesEscala[i] + ');'
                        ).join('\n')}
                        float hfMistura = 0.93 * (1.0 - exp(-hfEspessura * 1.35));
                        ${this.saida}.rgb = mix(${this.saida}.rgb, hfCorFumaca, hfMistura);
                    }
                `,
            };
        }
    }

    function registrarMalhas(malhas) {
        for (const malha of malhas) {
            const material = malha.material;
            if (!material || registrados.has(material)) continue;
            const pbr = material instanceof BABYLON.PBRBaseMaterial;
            if (!pbr && !(material instanceof BABYLON.StandardMaterial)) continue;
            registrados.add(material);
            new PluginSilhuetaFumaca(material, pbr ? 'finalColor' : 'color');
        }
    }

    function atualizar(nuvens, agora, intensidadeNoite = 0) {
        let quantidade = 0;
        for (const nuvem of nuvens) {
            const volume = nuvem.obterVolume(agora);
            if (!volume || volume.densidade < 0.02) continue;
            centros[quantidade].set(volume.x, volume.y + volume.altura * 0.32, volume.z, volume.densidade);
            escalas[quantidade].set(1 / volume.raio, 1 / (volume.altura * 0.68), 1 / volume.raio);
            quantidade++;
        }
        for (let i = quantidade; i < maxNuvens; i++) centros[i].w = 0;
        corFumaca.set(0.61 - intensidadeNoite * 0.29, 0.66 - intensidadeNoite * 0.31, 0.70 - intensidadeNoite * 0.29);
    }

    return { registrarMalhas, atualizar };
}
