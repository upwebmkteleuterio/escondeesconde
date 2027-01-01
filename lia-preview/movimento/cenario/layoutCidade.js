export const LIMITES_CIDADE = Object.freeze({ tipo: 'retangulo', xMax: 49, zMin: -46, zMax: 55 });
export const LARGURA_AVENIDA = 11;
export const ROTATORIA = Object.freeze({ z: 46.8, raio: 7.6, ilha: 2.6 });

// Último trecho depois da via lateral, entre as quadras externas nas diagonais.
export const RUAS_SEM_SAIDA = Object.freeze([
    { lado: -1, z: -22, fundo: 44.5 },
    { lado: 1, z: 22, fundo: 42.5 },
]);
export const BOCA_RUA_SEM_SAIDA = 29;

export const COMPRIMENTO_VIA_EXTERIOR = 20;
export function desvioViaExterior(fracao) {
    return -7.2 * fracao ** 4.2;
}
