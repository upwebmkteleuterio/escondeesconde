export const paleta = [
    ['Petróleo', '#326678'], ['Azul profundo', '#29596b'], ['Turquesa', '#67a7a5'],
    ['Marfim', '#eee2cc'], ['Mostarda', '#edaf50'], ['Coral', '#d56652'],
    ['Lavanda', '#9a89ba'], ['Marinho', '#272a40'], ['Carmim', '#ad2944'],
    ['Verde folha', '#588149'], ['Rosa', '#e18baa'], ['Terra', '#855840']
];
export const coresPadrao = { Blusa: '#326678', Calça: '#272a40' };
const chave = 'lia.aparencia.v1';

function validar(cores) {
    return Object.fromEntries(Object.entries(coresPadrao).map(([peca, padrao]) => [
        peca, paleta.some(([, hex]) => hex === cores?.[peca]) ? cores[peca] : padrao
    ]));
}

export function lerCores() {
    try { return validar(JSON.parse(localStorage.getItem(chave))); }
    catch { return { ...coresPadrao }; }
}

export function salvarCores(cores) {
    try { localStorage.setItem(chave, JSON.stringify(validar(cores))); }
    catch { /* The current React session still keeps the selection. */ }
}

export const personagens = [
    { id: 'lia', nome: 'Lia', arquivo: 'Lia.glb', estilo: 'estilizado' },
    { id: 'kai', nome: 'Kai (Anime)', arquivo: 'Kai.glb', estilo: 'anime' },
];
const chavePersonagem = 'lia.personagem.v1';

export function obterPersonagem(id) {
    return personagens.find(p => p.id === id) || personagens[0];
}

export function lerPersonagem() {
    try { return obterPersonagem(localStorage.getItem(chavePersonagem)).id; }
    catch { return personagens[0].id; }
}

export function salvarPersonagem(id) {
    try { localStorage.setItem(chavePersonagem, obterPersonagem(id).id); }
    catch { /* The current React session still keeps the selection. */ }
}

export function aplicarEstiloAnime(malhas) {
    if (!window.BABYLON) return;
    const B = window.BABYLON;
    const corContorno = new B.Color3(0.06, 0.08, 0.15);
    const usarContorno = new Set(['Blusa', 'Calça', 'Cabelo']);
    const materiaisVistos = new Set();

    for (const malha of malhas) {
        if (!malha || malha.getTotalVertices?.() === 0) continue;
        const nomeMat = malha.material?.name || '';
        const nomeMalha = malha.name || '';
        if (usarContorno.has(nomeMat) || usarContorno.has(nomeMalha)) {
            malha.renderOutline = true;
            malha.outlineWidth = nomeMat === 'Cabelo' ? 0.0022 : 0.0026;
            malha.outlineColor = corContorno;
        }
        const mat = malha.material;
        if (mat && !materiaisVistos.has(mat)) {
            materiaisVistos.add(mat);
            // Realce sutil azulado nas bordas (rim anime) em roupas escuras e cabelo
            if (nomeMat === 'Blusa' || nomeMat === 'Calça' || nomeMat === 'Cabelo') {
                if ('sheen' in mat && mat.sheen) {
                    mat.sheen.isEnabled = true;
                    mat.sheen.intensity = 0.48;
                    mat.sheen.roughness = 0.32;
                    mat.sheen.color = new B.Color3(0.24, 0.52, 0.98);
                }
            }
        }
    }
}

export function personalizarLia(malhas) {
    const materiais = new Map();
    for (const malha of malhas) {
        const material = malha.material;
        if (material && Object.hasOwn(coresPadrao, material.name) && !materiais.has(material.name)) {
            materiais.set(material.name, { material, original: material.albedoColor.clone() });
        }
    }
    return cores => {
        for (const [peca, hex] of Object.entries(validar(cores))) {
            const alvo = materiais.get(peca);
            if (alvo) alvo.material.albedoColor = hex === coresPadrao[peca]
                ? alvo.original.clone()
                : BABYLON.Color3.FromHexString(hex).toLinearSpace();
        }
    };
}
