/**
 * Pré-cache Silencioso de Rede no Lobby — HIDEFALL (0% de custo na GPU).
 *
 * Enquanto os jogadores aguardam no Lobby, fazemos apenas `fetch()` leve em segundo plano
 * para guardar texturas e scripts da Fase Cidade no cache HTTP do navegador.
 * Nenhuma malha 3D ou shader é criado aqui — zero peso na GPU/RAM do celular!
 */

const ASSETS_CIDADE_PRECACHE = [
    '/movimento/cenario/asfalto.webp',
    '/movimento/cenario/faixas.webp',
    '/movimento/cenario/relevo.webp',
    '/movimento/efeitos/icones/adrenalina.webp',
    '/movimento/efeitos/icones/invisibilidade.webp',
    '/movimento/efeitos/icones/raio_x.webp',
    '/movimento/efeitos/icones/clones.webp',
    '/movimento/efeitos/icones/supervelocidade.webp',
    '/movimento/efeitos/clones.js',
    '/movimento/cenario/cidade.js',
    '/movimento/fisica/partidaMotor.js',
    '/movimento/ia/cerebroBot.js',
];

let jaDisparado = false;

export function precarregarAssetsCidade(): void {
    if (jaDisparado || typeof window === 'undefined') return;
    jaDisparado = true;

    const executar = () => {
        for (const url of ASSETS_CIDADE_PRECACHE) {
            fetch(url, { cache: 'force-cache', priority: 'low' as RequestPriority }).catch(() => {
                // Pré-cache é oportunista; falhas silenciosas não afetam o jogo
            });
        }
    };

    if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(executar, { timeout: 2500 });
    } else {
        globalThis.setTimeout(executar, 1200);
    }
}
