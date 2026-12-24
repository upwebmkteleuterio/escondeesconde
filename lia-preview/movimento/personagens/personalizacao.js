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
