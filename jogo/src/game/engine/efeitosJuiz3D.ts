/**
 * Efeitos 3D do Juiz Onisciente (Portal Vermelho do Caçador + Coroa Dourada do Líder) — HIDEFALL.
 *
 * - Portal Vermelho usa EXATAMENTE o mesmo motor oficial `criarTorreEnergia` (`tipo: 'cacador'`)
 *   das torres de nascimento/teletransporte do jogo (feixe luminoso suave sem bordas duras,
 *   halo externo, anéis concêntricos no chão e partículas subindo).
 * - Coroa do Líder flutua nos primeiros `duracaoCoroaInicioSeg` (6s) com fade suave (Alpha Blend real)
 *   nos últimos 1,8s até desaparecer completamente, sem entregar o esconderijo.
 */

import { REGRAS_JUIZ_PADRAO } from '@/game/engine/regrasJuiz';

export interface EfeitosJuiz3D {
    abrirPortalVermelho: (x: number, y: number, z: number) => void;
    fecharPortalVermelho: () => void;
    obterPosicaoPortalVermelho: () => { x: number; y: number; z: number } | null;
    ativarCoroaLider: (alvoNode: any, manterAcesa?: boolean) => void;
    desativarCoroaLider: () => void;
    atualizar: (dt: number) => void;
    destruir: () => void;
}

type FabricaTorreEnergia = (
    scene: any,
    opcoes?: { tipo?: string; altura?: number; raioBase?: number; pulsoAbertura?: boolean }
) => {
    root: any;
    ativar: (opts: { tipo?: string; posicao?: { x: number; y: number; z: number }; duracaoSegundos?: number }) => void;
    desativar: () => void;
    estaAtiva: () => boolean;
    atualizar: (dt: number) => void;
    dispose: () => void;
};

export function criarEfeitosJuiz3D(
    BABYLON: any,
    scene: any,
    criarTorreEnergia: FabricaTorreEnergia
): EfeitosJuiz3D {
    // 1. PORTAL VERMELHO 3D DO JUIZ (mesma Torre de Energia oficial no tema 'cacador')
    const torrePortalVermelho = criarTorreEnergia(scene, {
        tipo: 'cacador',
        altura: 26,
        raioBase: 1.45,
        pulsoAbertura: true,
    });

    let portalAtivo = false;
    let portalPos = { x: 0, y: 0, z: 0 };

    // 2. COROA DOURADA 3D DO LÍDER (imagem oficial `/app/img/ui/coroa-lider.webp` em billboard)
    let coroaMesh: any = null;
    let coroaMat: any = null;
    let coroaAtiva = false;
    let coroaManterAcesa = false;
    let coroaInicioMs = 0;
    let coroaDuracaoTotal = REGRAS_JUIZ_PADRAO.lider.duracaoCoroaInicioSeg;
    const COROA_DURACAO_FADE_SEG = 1.8;

    function abrirPortalVermelho(x: number, y: number, z: number): void {
        portalPos = { x, y, z };
        portalAtivo = true;
        torrePortalVermelho.ativar({
            tipo: 'cacador',
            posicao: { x, y, z },
            duracaoSegundos: 0,
        });
    }

    function fecharPortalVermelho(): void {
        portalAtivo = false;
        torrePortalVermelho.desativar();
    }

    function obterPosicaoPortalVermelho(): { x: number; y: number; z: number } | null {
        return portalAtivo ? portalPos : null;
    }

    function ativarCoroaLider(alvoNode: any, manterAcesa = false): void {
        if (!alvoNode) return;
        if (!coroaMesh) {
            // invertY = true (padrão Babylon.js) para a coroa ficar na orientação correta
            const tex = new BABYLON.Texture('/app/img/ui/coroa-lider.webp', scene, true, true);
            tex.hasAlpha = true;
            coroaMat = new BABYLON.StandardMaterial('hfCoroaLiderMat', scene);
            coroaMat.diffuseTexture = tex;
            coroaMat.emissiveTexture = tex;
            coroaMat.emissiveColor = new BABYLON.Color3(1, 0.96, 0.78);
            coroaMat.useAlphaFromDiffuseTexture = true;
            // Alpha Blend real (em vez de alpha-test binário) para permitir esmaecimento suave até 0!
            coroaMat.transparencyMode = BABYLON.Material.MATERIAL_ALPHABLEND;
            coroaMat.disableDepthWrite = true;
            coroaMat.disableLighting = true;
            coroaMat.backFaceCulling = false;

            coroaMesh = BABYLON.MeshBuilder.CreatePlane('hfCoroaLiderPlane', { size: 0.56 }, scene);
            coroaMesh.material = coroaMat;
            coroaMesh.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
            coroaMesh.isPickable = false;
        }
        coroaMesh.parent = alvoNode;
        coroaMesh.position.set(0, 2.24, 0);
        coroaMesh.scaling.set(1, 1, 1);
        coroaMesh.visibility = 1;
        coroaMat.alpha = 1;
        coroaMesh.setEnabled(true);

        coroaAtiva = true;
        coroaManterAcesa = manterAcesa;
        coroaDuracaoTotal = REGRAS_JUIZ_PADRAO.lider.duracaoCoroaInicioSeg;
        coroaInicioMs = performance.now();
    }

    function desativarCoroaLider(): void {
        coroaAtiva = false;
        coroaManterAcesa = false;
        if (coroaMesh) {
            coroaMesh.visibility = 0;
            coroaMesh.setEnabled(false);
        }
    }

    function atualizar(dt: number): void {
        torrePortalVermelho.atualizar(dt);

        if (coroaMesh && coroaAtiva) {
            const decorrido = (performance.now() - coroaInicioMs) * 0.001;
            const flutuacao = Math.sin(decorrido * 3.4) * 0.055;

            if (coroaManterAcesa) {
                coroaMesh.position.y = 2.24 + flutuacao;
                coroaMesh.scaling.set(1, 1, 1);
                coroaMesh.visibility = 1;
                coroaMat.alpha = 1;
                return;
            }

            const restante = coroaDuracaoTotal - decorrido;
            if (restante <= 0) {
                desativarCoroaLider();
                return;
            }

            if (restante <= COROA_DURACAO_FADE_SEG) {
                // Fade suave nos últimos 1,8s: sobe levemente e dissolve com curva ease-out
                const tFade = 1 - restante / COROA_DURACAO_FADE_SEG; // 0 -> 1
                const opacidade = Math.max(0, 1 - tFade * tFade);
                const escala = 1 + tFade * 0.16;
                coroaMesh.position.y = 2.24 + flutuacao + tFade * 0.30;
                coroaMesh.scaling.set(escala, escala, escala);
                coroaMesh.visibility = opacidade;
                coroaMat.alpha = opacidade;
            } else {
                coroaMesh.position.y = 2.24 + flutuacao;
                coroaMesh.scaling.set(1, 1, 1);
                coroaMesh.visibility = 1;
                coroaMat.alpha = 1;
            }
        }
    }

    function destruir(): void {
        torrePortalVermelho.dispose();
        if (coroaMesh) coroaMesh.dispose();
        if (coroaMat) coroaMat.dispose();
    }

    return {
        abrirPortalVermelho,
        fecharPortalVermelho,
        obterPosicaoPortalVermelho,
        ativarCoroaLider,
        desativarCoroaLider,
        atualizar,
        destruir,
    };
}
