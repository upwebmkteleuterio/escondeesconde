/**
 * Efeitos 3D do Juiz Onisciente (Portal Vermelho do Caçador + Coroa Dourada do Líder) — HIDEFALL.
 *
 * - Ultra-leve para mobile (apenas 2 malhas aditivas para o Portal Vermelho + 1 billboard com a imagem oficial `coroa-lider.webp`).
 * - Coroa do Líder flutua nos primeiros `duracaoCoroaInicioSeg` (6s) e esmaece até 0 para não entregar esconderijo.
 * - Portal Vermelho surge próximo ao Caçador e o teletransporta para a parede oposta do alvo estagnado.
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

export function criarEfeitosJuiz3D(BABYLON: any, scene: any): EfeitosJuiz3D {
    // 1. PORTAL VERMELHO 3D DO CAÇADOR (feixe vertical + anel no solo com ALPHA_ADD)
    const portalRoot = new BABYLON.TransformNode('hfPortalVermelhoRoot', scene);
    portalRoot.setEnabled(false);

    const matFeixe = new BABYLON.StandardMaterial('hfPortalVermelhoFeixeMat', scene);
    matFeixe.emissiveColor = new BABYLON.Color3(0.96, 0.14, 0.24);
    matFeixe.diffuseColor = new BABYLON.Color3(0, 0, 0);
    matFeixe.specularColor = new BABYLON.Color3(0, 0, 0);
    matFeixe.alpha = 0.55;
    matFeixe.alphaMode = BABYLON.Engine.ALPHA_ADD;
    matFeixe.backFaceCulling = false;
    matFeixe.disableLighting = true;

    const feixeMesh = BABYLON.MeshBuilder.CreateCylinder(
        'hfPortalVermelhoFeixe',
        { height: 5.2, diameterTop: 0.9, diameterBottom: 1.45, tessellation: 18, sideOrientation: BABYLON.Mesh.DOUBLESIDE },
        scene
    );
    feixeMesh.position.y = 2.6;
    feixeMesh.material = matFeixe;
    feixeMesh.isPickable = false;
    feixeMesh.parent = portalRoot;

    const matAnel = new BABYLON.StandardMaterial('hfPortalVermelhoAnelMat', scene);
    matAnel.emissiveColor = new BABYLON.Color3(1.0, 0.24, 0.34);
    matAnel.diffuseColor = new BABYLON.Color3(0, 0, 0);
    matAnel.specularColor = new BABYLON.Color3(0, 0, 0);
    matAnel.alpha = 0.8;
    matAnel.alphaMode = BABYLON.Engine.ALPHA_ADD;
    matAnel.disableLighting = true;

    const anelMesh = BABYLON.MeshBuilder.CreateTorus(
        'hfPortalVermelhoAnel',
        { diameter: 1.85, thickness: 0.11, tessellation: 24 },
        scene
    );
    anelMesh.position.y = 0.12;
    anelMesh.material = matAnel;
    anelMesh.isPickable = false;
    anelMesh.parent = portalRoot;

    let portalAtivo = false;
    let portalPos = { x: 0, y: 0, z: 0 };
    let tempoPortal = 0;

    // 2. COROA DOURADA 3D DO LÍDER (usa a imagem oficial `/app/img/ui/coroa-lider.webp` em billboard)
    let coroaMesh: any = null;
    let coroaMat: any = null;
    let coroaTempoRestante = 0;
    let coroaManterAcesa = false;
    let coroaTempoTotal = REGRAS_JUIZ_PADRAO.lider.duracaoCoroaInicioSeg;

    function abrirPortalVermelho(x: number, y: number, z: number): void {
        portalPos = { x, y, z };
        portalRoot.position.set(x, y, z);
        portalRoot.setEnabled(true);
        portalAtivo = true;
        tempoPortal = 0;
    }

    function fecharPortalVermelho(): void {
        portalAtivo = false;
        portalRoot.setEnabled(false);
    }

    function obterPosicaoPortalVermelho(): { x: number; y: number; z: number } | null {
        return portalAtivo ? portalPos : null;
    }

    function ativarCoroaLider(alvoNode: any, manterAcesa = false): void {
        if (!alvoNode) return;
        if (!coroaMesh) {
            // invertY = true (padrão Babylon.js) para a coroa ficar na orientação correta (nunca de cabeça para baixo!)
            const tex = new BABYLON.Texture('/app/img/ui/coroa-lider.webp', scene, true, true);
            tex.hasAlpha = true;
            coroaMat = new BABYLON.StandardMaterial('hfCoroaLiderMat', scene);
            coroaMat.diffuseTexture = tex;
            coroaMat.emissiveTexture = tex;
            coroaMat.emissiveColor = new BABYLON.Color3(1, 0.96, 0.78);
            coroaMat.useAlphaFromDiffuseTexture = true;
            coroaMat.disableLighting = true;
            coroaMat.backFaceCulling = false;

            coroaMesh = BABYLON.MeshBuilder.CreatePlane('hfCoroaLiderPlane', { size: 0.56 }, scene);
            coroaMesh.material = coroaMat;
            coroaMesh.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
            coroaMesh.isPickable = false;
        }
        coroaMesh.parent = alvoNode;
        coroaMesh.position.set(0, 2.24, 0);
        coroaMesh.setEnabled(true);
        coroaMat.alpha = 1;
        coroaManterAcesa = manterAcesa;
        coroaTempoTotal = REGRAS_JUIZ_PADRAO.lider.duracaoCoroaInicioSeg;
        coroaTempoRestante = manterAcesa ? 9999 : coroaTempoTotal;
    }

    function desativarCoroaLider(): void {
        coroaManterAcesa = false;
        coroaTempoRestante = 0;
        if (coroaMesh) coroaMesh.setEnabled(false);
    }

    function atualizar(dt: number): void {
        if (portalAtivo) {
            tempoPortal += dt;
            const pulso = 0.85 + Math.sin(tempoPortal * 5.2) * 0.15;
            feixeMesh.scaling.x = pulso;
            feixeMesh.scaling.z = pulso;
            matFeixe.alpha = 0.42 + Math.sin(tempoPortal * 4.0) * 0.14;
            anelMesh.rotation.y += dt * 1.9;
        }

        if (coroaMesh && (coroaManterAcesa || coroaTempoRestante > 0)) {
            if (!coroaManterAcesa) {
                coroaTempoRestante = Math.max(0, coroaTempoRestante - dt);
            }
            const decorrido = coroaManterAcesa ? performance.now() * 0.001 : coroaTempoTotal - coroaTempoRestante;
            coroaMesh.position.y = 2.24 + Math.sin(decorrido * 3.4) * 0.055;
            if (!coroaManterAcesa && coroaTempoRestante <= 1.4) {
                coroaMat.alpha = Math.max(0, coroaTempoRestante / 1.4);
            } else {
                coroaMat.alpha = 1;
            }
            if (!coroaManterAcesa && coroaTempoRestante <= 0) {
                coroaMesh.setEnabled(false);
            }
        }
    }

    function destruir(): void {
        portalRoot.dispose();
        matFeixe.dispose();
        matAnel.dispose();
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
