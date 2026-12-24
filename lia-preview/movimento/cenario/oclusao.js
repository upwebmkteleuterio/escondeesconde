const alcance = .72;
const intensidade = .32;

// Bake the falloff around static footprints once, into a shared UV2 mask.
export function criarOclusaoDoPiso(scene, obstaculos) {
    const margem = alcance + .1;
    const xMin = Math.min(...obstaculos.map(b => b.x - b.w/2)) - margem;
    const xMax = Math.max(...obstaculos.map(b => b.x + b.w/2)) + margem;
    const zMin = Math.min(...obstaculos.map(b => b.z - b.d/2)) - margem;
    const zMax = Math.max(...obstaculos.map(b => b.z + b.d/2)) + margem;
    const largura = xMax-xMin, profundidade = zMax-zMin;
    const tamanho = 256;
    const textura = new BABYLON.DynamicTexture('AO estática do piso',tamanho,scene,true);
    textura.wrapU = textura.wrapV = BABYLON.Texture.CLAMP_ADDRESSMODE;
    textura.coordinatesIndex = 1;
    const ctx = textura.getContext();
    const pixels = ctx.createImageData(tamanho,tamanho);
    for (let row=0; row<tamanho; row++) {
        const z = zMax - (row + .5)/tamanho*profundidade;
        for (let col=0; col<tamanho; col++) {
            const x = xMin + (col + .5)/tamanho*largura;
            let oclusao = 0;
            for (const obstaculo of obstaculos) {
                const dx = Math.max(0,Math.abs(x-obstaculo.x)-obstaculo.w/2);
                const dz = Math.max(0,Math.abs(z-obstaculo.z)-obstaculo.d/2);
                const t = Math.min(1,Math.hypot(dx,dz)/alcance);
                oclusao = Math.max(oclusao,1-t*t*(3-2*t));
            }
            const i = 4*(row*tamanho+col);
            const tom = Math.round(255*(1-intensidade*oclusao));
            pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = tom;
            pixels.data[i+3] = 255;
        }
    }
    ctx.putImageData(pixels,0,0);
    textura.update(true);

    const materiais = new Set();
    function registrar(chao) {
        const { PositionKind, UV2Kind } = BABYLON.VertexBuffer;
        for (const mesh of chao) {
            const posicoes = mesh.getVerticesData(PositionKind);
            const uv = [];
            for (let i=0; i<posicoes.length; i+=3) {
                uv.push((posicoes[i]+mesh.position.x-xMin)/largura,
                    (posicoes[i+2]+mesh.position.z-zMin)/profundidade);
            }
            mesh.setVerticesData(UV2Kind,uv);
            materiais.add(mesh.material);
            mesh.material.ambientTexture = textura;
        }
    }
    return {
        registrar,
        definirAtiva(ativa) {
            for (const material of materiais) material.ambientTexture = ativa ? textura : null;
        }
    };
}
