export function criarNevoaVolumeFumaca(scene, BABYLON, camera, maxNuvens) {
    const engine = scene.getEngine();
    const inversa = new BABYLON.Matrix();
    const frenteCamera = new BABYLON.Vector3();
    const eixoFrontal = BABYLON.Vector3.Forward();
    const centros = new Float32Array(maxNuvens * 4);
    const formas = new Float32Array(maxNuvens * 4);
    let quantidade = 0;
    let noite = 0;
    let profundidade;
    let efeito;
    let ativo = false;

    function preparar() {
        const shader = 'hfNevoaVolumeFumaca';
        BABYLON.Effect.ShadersStore[shader + 'FragmentShader'] = `
            precision highp float;
            varying vec2 vUV;
            uniform sampler2D textureSampler;
            uniform sampler2D mapaProfundidade;
            uniform mat4 inversaViewProjection;
            uniform vec3 posCamera;
            uniform vec3 frenteCamera;
            uniform vec3 corFumaca;
            uniform vec2 converterProfundidade;
            uniform float profundidadeEmpacotada;
            uniform int quantidade;
            uniform vec4 centros[${maxNuvens}];
            uniform vec4 formas[${maxNuvens}];

            vec3 raioDaCamera() {
                vec4 ponto = inversaViewProjection * vec4(vUV * 2.0 - 1.0, 1.0, 1.0);
                return normalize(ponto.xyz - posCamera * ponto.w);
            }

            float distanciaDaCena(vec3 raio) {
                vec4 amostra = texture2D(mapaProfundidade, vUV);
                float z = profundidadeEmpacotada > 0.5
                    ? dot(amostra, vec4(1.0/16581375.0, 1.0/65025.0, 1.0/255.0, 1.0))
                    : amostra.r;
                float distanciaFrontal = clamp(z, 0.0, 1.0) * converterProfundidade.x + converterProfundidade.y;
                return distanciaFrontal / max(dot(raio, frenteCamera), 0.001);
            }

            void main(void) {
                vec4 cena = texture2D(textureSampler, vUV);
                vec3 raio = raioDaCamera();
                float distancia = -1.0;
                float espessura = 0.0;
                float maiorTrecho = 0.0;
                vec3 pontoNevoa = vec3(0.0);
                for (int i = 0; i < ${maxNuvens}; i++) {
                    if (i >= quantidade) break;
                    vec3 escala = formas[i].xyz;
                    vec3 origem = (posCamera - centros[i].xyz) * escala;
                    vec3 direcao = raio * escala;

                    // Interseção com o elipsoide em metros ao longo do raio.
                    float a = dot(direcao, direcao);
                    float b = dot(origem, direcao);
                    float delta = b * b - a * (dot(origem, origem) - 1.0);
                    if (delta <= 0.0) continue;
                    float metade = sqrt(delta);
                    float saida = (-b + metade) / a;
                    if (saida <= 0.0) continue;
                    float entrada = max(0.0, (-b - metade) / a);
                    if (distancia < 0.0) distancia = distanciaDaCena(raio);
                    float trecho = max(0.0, min(saida, distancia) - entrada);
                    float borda = smoothstep(0.04, 0.66, metade * inversesqrt(a));
                    float contribuicao = trecho * borda * centros[i].w;
                    espessura += contribuicao;
                    if (contribuicao > maiorTrecho) {
                        maiorTrecho = contribuicao;
                        pontoNevoa = posCamera + raio * (entrada + min(trecho * 0.5, 2.2)) - centros[i].xyz;
                    }
                }

                // Atenuação contínua. A cena permanece nítida antes da entrada do raio na nuvem.
                if (espessura < 0.001) {
                    gl_FragColor = cena;
                    return;
                }
                float alpha = 1.0 - exp(-espessura * 1.48);
                // Varia a luz por dentro da névoa sem variar a opacidade nem reabrir buracos.
                float textura = sin(dot(pontoNevoa, vec3(1.8, 2.5, 1.1)))
                              * sin(dot(pontoNevoa, vec3(-1.2, 3.2, 2.6)));
                gl_FragColor = vec4(mix(cena.rgb, corFumaca + textura * 0.055, alpha), cena.a);
            }
        `;
        profundidade = scene.enableDepthRenderer(camera, false, false, BABYLON.Texture.NEAREST_SAMPLINGMODE);
        profundidade.useOnlyInActiveCamera = true;
        efeito = new BABYLON.PostProcess('hfNevoaVolumeFumaca', shader,
            ['inversaViewProjection', 'posCamera', 'frenteCamera', 'corFumaca',
                'converterProfundidade', 'profundidadeEmpacotada', 'quantidade', 'centros', 'formas'],
            ['mapaProfundidade'], 1, null, BABYLON.Texture.NEAREST_SAMPLINGMODE, engine);
        efeito.onApply = shaderAtivo => {
            camera.getTransformationMatrix().invertToRef(inversa);
            camera.getDirectionToRef(eixoFrontal, frenteCamera);
            const projecao = camera.getProjectionMatrix().m;
            // O DepthRenderer linear guarda (z do clip + correção de NDC) / alcance.
            const correcaoNdc = engine.isNDCHalfZRange ? 0 : camera.minZ;
            shaderAtivo.setFloat2('converterProfundidade',
                (camera.maxZ + correcaoNdc) / projecao[10], (-correcaoNdc - projecao[14]) / projecao[10]);
            shaderAtivo.setMatrix('inversaViewProjection', inversa);
            shaderAtivo.setVector3('posCamera', camera.globalPosition);
            shaderAtivo.setVector3('frenteCamera', frenteCamera);
            shaderAtivo.setTexture('mapaProfundidade', profundidade.getDepthMap());
            shaderAtivo.setFloat('profundidadeEmpacotada', profundidade.isPacked ? 1 : 0);
            shaderAtivo.setFloat3('corFumaca', 0.64 - noite * 0.29, 0.69 - noite * 0.31, 0.74 - noite * 0.29);
            shaderAtivo.setInt('quantidade', quantidade);
            shaderAtivo.setArray4('centros', centros);
            shaderAtivo.setArray4('formas', formas);
        };
    }

    function atualizar(nuvens, agora, intensidadeNoite) {
        quantidade = 0;
        noite = intensidadeNoite ?? 0;
        for (const nuvem of nuvens) {
            const volume = nuvem.obterVolume(agora);
            if (!volume || volume.densidade < 0.02 || quantidade >= maxNuvens) continue;
            const i = quantidade++ * 4;
            centros[i] = volume.x;
            centros[i + 1] = volume.y + volume.altura * 0.32;
            centros[i + 2] = volume.z;
            centros[i + 3] = volume.densidade;
            formas[i] = 1 / volume.raio;
            formas[i + 1] = 1 / (volume.altura * 0.68);
            formas[i + 2] = formas[i];
        }

        if (quantidade > 0 && !ativo) {
            if (!efeito) preparar();
            profundidade.enabled = true;
            camera.attachPostProcess(efeito);
            ativo = true;
        } else if (!quantidade && ativo) {
            camera.detachPostProcess(efeito);
            profundidade.enabled = false;
            ativo = false;
        }
    }

    function destruir() {
        efeito?.dispose(camera);
        if (profundidade) scene.disableDepthRenderer(camera);
    }

    return { atualizar, destruir };
}
