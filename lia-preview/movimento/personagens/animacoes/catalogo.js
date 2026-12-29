/**
 * Catalogo global de pacotes de animacoes extras do esqueleto compartilhado.
 *
 * Para adicionar novas animacoes do Mixamo (poderes, reacoes, interacoes, emotes),
 * basta colocar o JSON retargetado nesta pasta (`personagens/animacoes/`) e listar
 * o arquivo em PACOTES_ANIMACOES. Todos os personagens e fases passam a ter acesso
 * automaticamente.
 */

export const PACOTES_ANIMACOES = [
    'espiar-parede.json',
    'pegar-folha.json',
    'locomocao.json',
];

/**
 * Carrega e mescla todos os pacotes extras de animacao no objeto de clipes base.
 * @param {object} clipesBase - Objeto carregado de lia-ual.json ({ joints, clips })
 * @param {string} baseUrl - Caminho base da pasta de animacoes
 */
export async function carregarAnimacoesExtras(clipesBase, baseUrl = '/movimento/personagens/animacoes/') {
    if (!clipesBase || !clipesBase.clips) return clipesBase;

    const resultados = await Promise.allSettled(
        PACOTES_ANIMACOES.map(async (arquivo) => {
            const resp = await fetch(`${baseUrl}${arquivo}`);
            if (!resp.ok) throw new Error(`Falha ao carregar animacao ${arquivo}: ${resp.status}`);
            return resp.json();
        })
    );

    for (const res of resultados) {
        if (res.status === 'fulfilled' && res.value?.clips) {
            Object.assign(clipesBase.clips, res.value.clips);
        } else if (res.status === 'rejected') {
            console.warn('[Animacoes]', res.reason);
        }
    }

    return clipesBase;
}
