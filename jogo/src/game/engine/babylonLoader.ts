/**
 * Carregador único e compartilhado do Babylon.js + Loaders para todo o app TypeScript.
 * Evita carregar `babylon.js` duas vezes entre Lobby, Personagem e Fase Cidade.
 */

const MOVIMENTO_BASE = '/movimento/';
let promessaBabylon: Promise<any> | null = null;

function carregarScript(src: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const existente = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
        if (existente && existente.dataset.loaded === '1') {
            resolve();
            return;
        }
        const script = document.createElement('script');
        script.src = src;
        script.onload = () => {
            script.dataset.loaded = '1';
            resolve();
        };
        script.onerror = () => {
            script.remove();
            reject(new Error(`Falha ao carregar script: ${src}`));
        };
        document.head.append(script);
    });
}

export async function carregarBabylon(): Promise<any> {
    if ((window as any).BABYLON?.SceneLoader) {
        return (window as any).BABYLON;
    }
    promessaBabylon ??= (async () => {
        if (!(window as any).BABYLON) {
            await carregarScript(`${MOVIMENTO_BASE}vendor/babylon.js`);
        }
        await carregarScript(`${MOVIMENTO_BASE}vendor/babylonjs.loaders.min.js`);
        return (window as any).BABYLON;
    })().catch(err => {
        promessaBabylon = null;
        throw err;
    });
    return promessaBabylon;
}

export function importarModuloMovimento<T = any>(caminhoRelativo: string): Promise<T> {
    return import(/* @vite-ignore */ `${MOVIMENTO_BASE}${caminhoRelativo}`);
}
