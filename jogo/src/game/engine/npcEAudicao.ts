/**
 * Módulo do NPC Buscador (Playground/Teste) + Cone de Visão Raycast + Sistema "Ver o Som" (3 Camadas).
 * Extraído 100% fielmente das Seções 3.5, 3.6, 6.1 e 6.2 de camera.html.
 */

export interface ContextoNpcEAudicao {
    BABYLON: any;
    engine: any;
    scene: any;
    camera: any;
    playerRoot: any;
    camConfig: any;
    buildingData: any[];
    cameraObstacleMeshes: any[];
    shortestAngleDiff: (fromAngle: number, toAngle: number) => number;
    onAlterarPreferencia?: () => void;
}

export interface ControladorNpcEAudicao {
    npcRoot: any;
    npcState: any;
    isEnabled: () => boolean;
    setEnabled: (enabled: boolean) => void;
    atualizar: (dt: number, nowSec: number) => void;
    resetar: () => void;
    dispose: () => void;
}

export function criarSistemaNpcEAudicao(ctx: ContextoNpcEAudicao): ControladorNpcEAudicao {
    const {
        BABYLON,
        engine,
        scene,
        camera,
        playerRoot,
        camConfig,
        buildingData,
        cameraObstacleMeshes,
        shortestAngleDiff,
    } = ctx;

    const npcRoot = new BABYLON.TransformNode('npcRoot', scene);
    npcRoot.position.set(6, 0, 4);

    const npcVisual = new BABYLON.TransformNode('npcVisual', scene);
    npcVisual.parent = npcRoot;

    const darkMat = new BABYLON.StandardMaterial('darkMat', scene);
    darkMat.diffuseColor = new BABYLON.Color3(0.12, 0.16, 0.24);
    const npcSuitMat = new BABYLON.StandardMaterial('npcSuitMat', scene);
    npcSuitMat.diffuseColor = new BABYLON.Color3(0.90, 0.22, 0.28);
    const npcVisorMat = new BABYLON.StandardMaterial('npcVisorMat', scene);
    npcVisorMat.diffuseColor = new BABYLON.Color3(0.1, 0.95, 0.85);
    npcVisorMat.emissiveColor = new BABYLON.Color3(0.05, 0.75, 0.55);

    const npcTorso = BABYLON.MeshBuilder.CreateBox('npcTorso', { width: 0.58, height: 0.70, depth: 0.34 }, scene);
    npcTorso.position.y = 1.06;
    npcTorso.material = npcSuitMat;
    npcTorso.parent = npcVisual;

    const npcHead = BABYLON.MeshBuilder.CreateSphere('npcHead', { diameter: 0.48, segments: 10 }, scene);
    npcHead.position.y = 1.68;
    npcHead.material = darkMat;
    npcHead.parent = npcVisual;

    const npcVisor = BABYLON.MeshBuilder.CreateBox('npcVisor', { width: 0.34, height: 0.12, depth: 0.14 }, scene);
    npcVisor.position.set(0, 1.69, 0.20);
    npcVisor.material = npcVisorMat;
    npcVisor.parent = npcVisual;

    const npcLegL = BABYLON.MeshBuilder.CreateBox('npcLegL', { width: 0.20, height: 0.68, depth: 0.22 }, scene);
    npcLegL.setPivotPoint(new BABYLON.Vector3(0, 0.34, 0));
    npcLegL.position.set(-0.15, 0.36, 0);
    npcLegL.material = darkMat;
    npcLegL.parent = npcVisual;

    const npcLegR = BABYLON.MeshBuilder.CreateBox('npcLegR', { width: 0.20, height: 0.68, depth: 0.22 }, scene);
    npcLegR.setPivotPoint(new BABYLON.Vector3(0, 0.34, 0));
    npcLegR.position.set(0.15, 0.36, 0);
    npcLegR.material = darkMat;
    npcLegR.parent = npcVisual;

    const npcArmL = BABYLON.MeshBuilder.CreateBox('npcArmL', { width: 0.16, height: 0.60, depth: 0.18 }, scene);
    npcArmL.setPivotPoint(new BABYLON.Vector3(0, 0.26, 0));
    npcArmL.position.set(-0.39, 1.05, 0);
    npcArmL.material = npcSuitMat;
    npcArmL.parent = npcVisual;

    const npcArmR = BABYLON.MeshBuilder.CreateBox('npcArmR', { width: 0.16, height: 0.60, depth: 0.18 }, scene);
    npcArmR.setPivotPoint(new BABYLON.Vector3(0, 0.26, 0));
    npcArmR.position.set(0.39, 1.05, 0);
    npcArmR.material = npcSuitMat;
    npcArmR.parent = npcVisual;

    // 3.6 SISTEMA "VER O SOM" (ECOLOCALIZAÇÃO VISUAL 3D)
    const ghostShadowMat = new BABYLON.StandardMaterial('ghostShadowMat', scene);
    ghostShadowMat.diffuseColor = new BABYLON.Color3(0.04, 0.08, 0.14);
    ghostShadowMat.emissiveColor = new BABYLON.Color3(0.08, 0.72, 0.96);
    ghostShadowMat.specularColor = new BABYLON.Color3(0, 0, 0);
    ghostShadowMat.alpha = 0.0;
    ghostShadowMat.disableLighting = true;

    function createGhostPart(name: string, opts: any, yPos: number, zPos: number, parentNode: any, pivotVec?: any) {
        const m = BABYLON.MeshBuilder.CreateBox(name, opts, scene);
        if (pivotVec) m.setPivotPoint(pivotVec);
        m.position.set(0, yPos, zPos || 0);
        m.material = ghostShadowMat;
        m.renderingGroupId = 1;
        m.isPickable = false;
        m.parent = parentNode;
        return m;
    }

    createGhostPart('gTorso', { width: 0.62, height: 0.74, depth: 0.38 }, 1.06, 0, npcVisual);
    const ghostHead = BABYLON.MeshBuilder.CreateSphere('gHead', { diameter: 0.52, segments: 10 }, scene);
    ghostHead.position.set(0, 1.68, 0);
    ghostHead.material = ghostShadowMat;
    ghostHead.renderingGroupId = 1;
    ghostHead.isPickable = false;
    ghostHead.parent = npcVisual;

    createGhostPart('gLegL', { width: 0.23, height: 0.70, depth: 0.25 }, 0, 0, npcLegL, new BABYLON.Vector3(0, 0.34, 0));
    createGhostPart('gLegR', { width: 0.23, height: 0.70, depth: 0.25 }, 0, 0, npcLegR, new BABYLON.Vector3(0, 0.34, 0));
    createGhostPart('gArmL', { width: 0.19, height: 0.62, depth: 0.20 }, 0, 0, npcArmL, new BABYLON.Vector3(0, 0.26, 0));
    createGhostPart('gArmR', { width: 0.19, height: 0.62, depth: 0.20 }, 0, 0, npcArmR, new BABYLON.Vector3(0, 0.26, 0));

    const sonarGridTex = new BABYLON.DynamicTexture('sonarGridTex', { width: 512, height: 512 }, scene, true);
    sonarGridTex.hasAlpha = true;
    const sonarGridMat = new BABYLON.StandardMaterial('sonarGridMat', scene);
    sonarGridMat.diffuseTexture = sonarGridTex;
    sonarGridMat.emissiveColor = new BABYLON.Color3(0.20, 0.90, 1.0);
    sonarGridMat.disableLighting = true;
    sonarGridMat.useAlphaFromDiffuseTexture = true;
    sonarGridMat.backFaceCulling = false;

    const sonarGridDisc = BABYLON.MeshBuilder.CreateGround('sonarGridDisc', { width: 6.8, height: 6.8 }, scene);
    sonarGridDisc.position.set(0, 0.11, 0);
    sonarGridDisc.material = sonarGridMat;
    sonarGridDisc.renderingGroupId = 1;
    sonarGridDisc.isPickable = false;
    sonarGridDisc.parent = npcRoot;

    function updateSonarGroundGridTexture(phase: number, isRunningNow: boolean, intensity: number) {
        const c2d = sonarGridTex.getContext();
        c2d.clearRect(0, 0, 512, 512);
        if (intensity <= 0.02) {
            sonarGridTex.update();
            return;
        }
        const cx = 256;
        const cy = 256;
        c2d.save();
        const step = 32;
        for (let x = 0; x <= 512; x += step) {
            const distFromCenter = Math.abs(x - cx) / 256;
            const waveOffset = Math.sin(phase * 6.0 - distFromCenter * 5.0) * (isRunningNow ? 5.0 : 2.0);
            const alphaLine = Math.max(0, 1.0 - distFromCenter * 1.05) * 0.68 * intensity;
            c2d.strokeStyle = isRunningNow
                ? `rgba(56, 189, 248, ${alphaLine.toFixed(2)})`
                : `rgba(148, 163, 184, ${(alphaLine * 0.65).toFixed(2)})`;
            c2d.lineWidth = 2;
            c2d.beginPath();
            c2d.moveTo(x + waveOffset, 32);
            c2d.lineTo(x - waveOffset, 480);
            c2d.stroke();
            c2d.beginPath();
            c2d.moveTo(32, x - waveOffset);
            c2d.lineTo(480, x + waveOffset);
            c2d.stroke();
        }
        for (let r = 0; r < 3; r++) {
            const normR = (phase * (isRunningNow ? 1.35 : 0.75) + r * 0.33) % 1.0;
            const radiusPx = 18 + normR * 215;
            const ringAlpha = (1.0 - normR) * (isRunningNow ? 0.92 : 0.55) * intensity;
            c2d.strokeStyle = isRunningNow
                ? `rgba(125, 211, 252, ${ringAlpha.toFixed(2)})`
                : `rgba(186, 230, 253, ${ringAlpha.toFixed(2)})`;
            c2d.lineWidth = isRunningNow ? 4 : 2.5;
            c2d.beginPath();
            c2d.arc(cx, cy, radiusPx, 0, Math.PI * 2);
            c2d.stroke();
        }
        c2d.fillStyle = `rgba(56, 189, 248, ${(0.85 * intensity).toFixed(2)})`;
        c2d.beginPath();
        c2d.arc(cx, cy, 10, 0, Math.PI * 2);
        c2d.fill();
        c2d.restore();
        sonarGridTex.update();
    }

    const SOUND_WAVE_RINGS = 5;
    const soundFloorWaves: Array<{ mesh: any; mat: any; phaseOffset: number }> = [];
    const soundWaveRingTex = new BABYLON.DynamicTexture('soundWaveRingTex', { width: 256, height: 256 }, scene, true);
    soundWaveRingTex.hasAlpha = true;
    {
        const wCtx = soundWaveRingTex.getContext();
        wCtx.clearRect(0, 0, 256, 256);
        const grad = wCtx.createRadialGradient(128, 128, 30, 128, 128, 122);
        grad.addColorStop(0.0, 'rgba(56, 189, 248, 0.0)');
        grad.addColorStop(0.65, 'rgba(125, 211, 252, 0.45)');
        grad.addColorStop(0.85, 'rgba(224, 242, 254, 0.85)');
        grad.addColorStop(1.0, 'rgba(56, 189, 248, 0.0)');
        wCtx.fillStyle = grad;
        wCtx.beginPath();
        wCtx.arc(128, 128, 122, 0, Math.PI * 2);
        wCtx.fill();
        soundWaveRingTex.update();
    }

    for (let i = 0; i < SOUND_WAVE_RINGS; i++) {
        const wMat = new BABYLON.StandardMaterial('sWaveMat_' + i, scene);
        wMat.diffuseTexture = soundWaveRingTex;
        wMat.emissiveColor = new BABYLON.Color3(0.45, 0.88, 1.0);
        wMat.disableLighting = true;
        wMat.useAlphaFromDiffuseTexture = true;
        wMat.backFaceCulling = false;
        wMat.zOffset = -5;

        const wPlane = BABYLON.MeshBuilder.CreateGround('sWavePlane_' + i, { width: 1, height: 1 }, scene);
        wPlane.position.y = 0.16;
        wPlane.material = wMat;
        wPlane.isPickable = false;
        soundFloorWaves.push({ mesh: wPlane, mat: wMat, phaseOffset: i / SOUND_WAVE_RINGS });
    }

    const alertPlane = BABYLON.MeshBuilder.CreatePlane('npcAlertPlane', { width: 0.9, height: 0.9 }, scene);
    alertPlane.position.set(0, 2.55, 0);
    alertPlane.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
    alertPlane.parent = npcRoot;

    const alertTex = new BABYLON.DynamicTexture('npcAlertTex', { width: 128, height: 128 }, scene, true);
    alertTex.hasAlpha = true;
    const alertMat = new BABYLON.StandardMaterial('npcAlertMat', scene);
    alertMat.diffuseTexture = alertTex;
    alertMat.emissiveColor = new BABYLON.Color3(1, 1, 1);
    alertMat.disableLighting = true;
    alertMat.useAlphaFromDiffuseTexture = true;
    alertPlane.material = alertMat;

    function drawNpcAlertIcon(state: string) {
        const c2d = alertTex.getContext();
        c2d.clearRect(0, 0, 128, 128);
        c2d.font = 'bold 84px Inter, sans-serif';
        c2d.textAlign = 'center';
        c2d.textBaseline = 'middle';
        if (state === 'FOUND') {
            c2d.fillStyle = '#ef4444';
            c2d.fillText('!', 64, 66);
        } else if (state === 'INVESTIGATING') {
            c2d.fillStyle = '#f59e0b';
            c2d.fillText('?', 64, 66);
        } else {
            c2d.fillStyle = '#10b981';
            c2d.font = 'bold 52px Inter, sans-serif';
            c2d.fillText('👁️', 64, 66);
        }
        alertTex.update();
    }
    drawNpcAlertIcon('PATROL');

    const CONE_RAYS = 28;
    const coneMesh = new BABYLON.Mesh('npcVisionCone', scene);
    coneMesh.isPickable = false;
    const conePositions = new Float32Array((CONE_RAYS + 2) * 3);
    const coneIndices: number[] = [];
    for (let i = 0; i < CONE_RAYS; i++) {
        coneIndices.push(0, i + 1, i + 2);
    }
    const coneVertexData = new BABYLON.VertexData();
    coneVertexData.positions = conePositions;
    coneVertexData.indices = coneIndices;
    coneVertexData.applyToMesh(coneMesh, true);

    const coneMat = new BABYLON.StandardMaterial('coneMat', scene);
    coneMat.diffuseColor = new BABYLON.Color3(0.15, 0.92, 0.55);
    coneMat.emissiveColor = new BABYLON.Color3(0.08, 0.65, 0.38);
    coneMat.alpha = 0.34;
    coneMat.disableLighting = true;
    coneMat.backFaceCulling = false;
    coneMat.zOffset = -4;
    coneMesh.material = coneMat;

    let sightLine = BABYLON.MeshBuilder.CreateLines(
        'sightLine',
        { points: [new BABYLON.Vector3(0, 1.6, 0), new BABYLON.Vector3(0, 1.6, 0)], updatable: true },
        scene
    );
    sightLine.color = new BABYLON.Color3(1.0, 0.22, 0.25);
    sightLine.isVisible = false;

    const patrolWaypoints = [
        new BABYLON.Vector3(4, 0, 6),
        new BABYLON.Vector3(0, 0, 0),
        new BABYLON.Vector3(-6, 0, 0),
        new BABYLON.Vector3(0, 0, 0),
        new BABYLON.Vector3(6, 0, 0),
        new BABYLON.Vector3(0, 0, 0),
        new BABYLON.Vector3(0, 0, -6),
        new BABYLON.Vector3(0, 0, 0),
        new BABYLON.Vector3(0, 0, 7),
    ];

    const npcState = {
        viewDistance: 18.0,
        fovDegrees: 75,
        walkSpeed: 3.4,
        runSpeed: 5.0,
        moveSpeed: 5.0,
        gaitMode: 'RUN',
        isRunning: true,
        hearingRadius: 28.0,
        soundDistortionStrength: 1.4,
        wallShadowEnabled: true,
        sonarPhase: 0,
        showCone: true,
        heading: Math.PI,
        walkCycle: 0,
        status: 'PATROL',
        canSeePlayer: false,
        blockedByWall: false,
        waypointIndex: 0,
        lastKnownPlayerPos: new BABYLON.Vector3(0, 0, 0),
        investigateTimer: 0,
        lookAroundTimer: 0,
    };

    let npcEnabled = false;
    const toggleNpcEnabledBtn = document.getElementById('toggleNpcEnabledBtn');
    const npcEnabledLabel = document.getElementById('npcEnabledLabel');
    const npcBadges = [
        document.getElementById('npcStatusBadge'),
        document.getElementById('hearingStatusBadge'),
    ].filter(Boolean) as HTMLElement[];

    function setEnabled(enabled: boolean) {
        npcEnabled = Boolean(enabled);
        npcRoot.setEnabled(npcEnabled);
        toggleNpcEnabledBtn?.setAttribute('aria-pressed', String(npcEnabled));
        if (npcEnabledLabel) npcEnabledLabel.textContent = npcEnabled ? 'ligado' : 'desligado';
        for (const badge of npcBadges) badge.hidden = !npcEnabled;
        if (!npcEnabled) {
            coneMesh.isVisible = false;
            sightLine.isVisible = false;
            for (const { mesh } of soundFloorWaves) mesh.isVisible = false;
            camConfig.soundDistortPower = 0;
        }
    }

    const aoAlternarNpc = () => {
        setEnabled(!npcEnabled);
        ctx.onAlterarPreferencia?.();
    };
    setEnabled(false);
    toggleNpcEnabledBtn?.addEventListener('click', aoAlternarNpc);

    function atualizar(dt: number, nowSec: number) {
        if (!npcEnabled) return;

        const npcEyePos = new BABYLON.Vector3(npcRoot.position.x, 1.55, npcRoot.position.z);
        const playerChestPos = new BABYLON.Vector3(
            playerRoot.position.x,
            playerRoot.position.y + 1.25,
            playerRoot.position.z
        );

        const toPlayerVec = playerChestPos.subtract(npcEyePos);
        const distToPlayer = Math.hypot(toPlayerVec.x, toPlayerVec.z);

        const npcForward = new BABYLON.Vector3(Math.sin(npcState.heading), 0, Math.cos(npcState.heading));
        const toPlayerFlat = new BABYLON.Vector3(toPlayerVec.x, 0, toPlayerVec.z).normalize();

        const halfFovRad = BABYLON.Tools.ToRadians(npcState.fovDegrees * 0.5);
        const dotAngle = BABYLON.Vector3.Dot(npcForward, toPlayerFlat);
        const isInsideCone = distToPlayer <= npcState.viewDistance && dotAngle >= Math.cos(halfFovRad);

        let seesPlayerNow = false;
        let wallBlockingNow = false;

        if (isInsideCone) {
            const dir3D = toPlayerVec.normalize();
            const losRay = new BABYLON.Ray(npcEyePos, dir3D, distToPlayer);
            const wallHit = scene.pickWithRay(losRay, (m: any) => cameraObstacleMeshes.indexOf(m) !== -1);
            if (wallHit && wallHit.hit && wallHit.distance < distToPlayer - 0.3) {
                wallBlockingNow = true;
                seesPlayerNow = false;
            } else {
                seesPlayerNow = true;
            }
        }

        npcState.canSeePlayer = seesPlayerNow;
        npcState.blockedByWall = wallBlockingNow;

        const prevStatus = npcState.status;
        if (seesPlayerNow) {
            npcState.status = 'FOUND';
            npcState.lastKnownPlayerPos.copyFrom(playerRoot.position);
            npcState.investigateTimer = 4.0;
        } else if (npcState.investigateTimer > 0) {
            npcState.status = 'INVESTIGATING';
            npcState.investigateTimer -= dt;
        } else {
            npcState.status = 'PATROL';
        }

        if (prevStatus !== npcState.status) {
            drawNpcAlertIcon(npcState.status);
            if (npcState.status === 'FOUND') {
                coneMat.diffuseColor = new BABYLON.Color3(1.0, 0.22, 0.25);
                coneMat.emissiveColor = new BABYLON.Color3(0.85, 0.12, 0.15);
                npcVisorMat.emissiveColor = new BABYLON.Color3(1.0, 0.15, 0.15);
            } else if (npcState.status === 'INVESTIGATING') {
                coneMat.diffuseColor = new BABYLON.Color3(0.98, 0.72, 0.15);
                coneMat.emissiveColor = new BABYLON.Color3(0.75, 0.50, 0.08);
                npcVisorMat.emissiveColor = new BABYLON.Color3(0.95, 0.65, 0.10);
            } else {
                coneMat.diffuseColor = new BABYLON.Color3(0.15, 0.92, 0.55);
                coneMat.emissiveColor = new BABYLON.Color3(0.08, 0.65, 0.38);
                npcVisorMat.emissiveColor = new BABYLON.Color3(0.05, 0.75, 0.55);
            }
        }

        const npcStatusBadge = document.getElementById('npcStatusBadge');
        const npcStateMiniTag = document.getElementById('npcStateMiniTag');
        if (npcStatusBadge) {
            if (seesPlayerNow) {
                npcStatusBadge.textContent = `🚨 TE ENCONTROU! (${distToPlayer.toFixed(1)}m)`;
                npcStatusBadge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/30 border border-rose-400/60 text-rose-200 animate-pulse';
                if (npcStateMiniTag) {
                    npcStateMiniTag.textContent = 'Visto!';
                    npcStateMiniTag.className = 'text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-500/30 text-rose-200';
                }
            } else if (wallBlockingNow) {
                npcStatusBadge.textContent = '🧱 Oculto pela Parede!';
                npcStatusBadge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/25 border border-sky-400/50 text-sky-200';
                if (npcStateMiniTag) {
                    npcStateMiniTag.textContent = 'Parede Bloqueou';
                    npcStateMiniTag.className = 'text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/25 text-sky-200';
                }
            } else if (npcState.status === 'INVESTIGATING') {
                npcStatusBadge.textContent = '❓ Investigando Último Local...';
                npcStatusBadge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/25 border border-amber-400/50 text-amber-200';
                if (npcStateMiniTag) {
                    npcStateMiniTag.textContent = 'Investigando';
                    npcStateMiniTag.className = 'text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-200';
                }
            } else {
                npcStatusBadge.textContent = '🕵️ NPC: Buscando...';
                npcStatusBadge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300';
                if (npcStateMiniTag) {
                    npcStateMiniTag.textContent = 'Buscando';
                    npcStateMiniTag.className = 'text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300';
                }
            }
        }

        if (seesPlayerNow) {
            sightLine = BABYLON.MeshBuilder.CreateLines('sightLine', {
                points: [npcEyePos, playerChestPos],
                instance: sightLine,
            });
            sightLine.isVisible = true;
        } else {
            sightLine.isVisible = false;
        }

        let targetNpcPos = patrolWaypoints[npcState.waypointIndex];
        if (npcState.gaitMode === 'RUN') {
            npcState.isRunning = true;
        } else if (npcState.gaitMode === 'WALK') {
            npcState.isRunning = false;
        } else {
            npcState.isRunning = npcState.status !== 'PATROL' || Math.floor(nowSec / 5.0) % 2 === 0;
        }

        npcState.moveSpeed = npcState.isRunning ? npcState.runSpeed : npcState.walkSpeed;
        let desiredSpeed = npcState.moveSpeed;

        if (npcState.status === 'FOUND') {
            targetNpcPos = playerRoot.position;
            if (distToPlayer < 2.4) desiredSpeed = 0;
        } else if (npcState.status === 'INVESTIGATING') {
            targetNpcPos = npcState.lastKnownPlayerPos;
        }

        const dxNpc = targetNpcPos.x - npcRoot.position.x;
        const dzNpc = targetNpcPos.z - npcRoot.position.z;
        const distToTarget = Math.hypot(dxNpc, dzNpc);
        const npcIsMovingNow = distToTarget > 0.8 && desiredSpeed > 0.05;

        if (npcIsMovingNow) {
            const desiredHeading = Math.atan2(dxNpc, dzNpc);
            const turnDiff = shortestAngleDiff(npcState.heading, desiredHeading);
            npcState.heading += turnDiff * Math.min(1.0, dt * 6.5);

            const stepX = Math.sin(npcState.heading) * desiredSpeed * dt;
            const stepZ = Math.cos(npcState.heading) * desiredSpeed * dt;
            let nX = Math.max(-55, Math.min(55, npcRoot.position.x + stepX));
            let nZ = Math.max(-55, Math.min(55, npcRoot.position.z + stepZ));

            const npcRad = 0.65;
            let hitBuilding = false;
            for (let i = 0; i < buildingData.length; i++) {
                const b = buildingData[i];
                const hW = b.w * 0.5 + npcRad;
                const hD = b.d * 0.5 + npcRad;
                if (Math.abs(nX - b.x) < hW && Math.abs(npcRoot.position.z - b.z) < hD) {
                    nX = npcRoot.position.x;
                    hitBuilding = true;
                }
                if (Math.abs(nX - b.x) < hW && Math.abs(nZ - b.z) < hD) {
                    nZ = npcRoot.position.z;
                    hitBuilding = true;
                }
            }

            for (let i = 0; i < buildingData.length; i++) {
                const b = buildingData[i];
                const hW = b.w * 0.5 + npcRad;
                const hD = b.d * 0.5 + npcRad;
                const dxB = nX - b.x;
                const dzB = nZ - b.z;
                if (Math.abs(dxB) < hW && Math.abs(dzB) < hD) {
                    if (hW - Math.abs(dxB) < hD - Math.abs(dzB)) {
                        nX = b.x + (dxB >= 0 ? hW + 0.2 : -hW - 0.2);
                    } else {
                        nZ = b.z + (dzB >= 0 ? hD + 0.2 : -hD - 0.2);
                    }
                    hitBuilding = true;
                }
            }

            if (hitBuilding && npcState.status === 'PATROL') {
                npcState.waypointIndex = (npcState.waypointIndex + 1) % patrolWaypoints.length;
            }

            npcRoot.position.x = nX;
            npcRoot.position.z = nZ;

            npcState.walkCycle += dt * (5.5 + desiredSpeed * 1.1);
            const nSwing = Math.sin(npcState.walkCycle) * (npcState.isRunning ? 0.72 : 0.48);
            npcLegL.rotation.x = nSwing;
            npcLegR.rotation.x = -nSwing;
            npcArmL.rotation.x = -nSwing * 0.75;
            npcArmR.rotation.x = nSwing * 0.75;
        } else {
            if (npcState.status === 'PATROL') {
                npcState.lookAroundTimer += dt;
                npcState.heading += Math.sin(npcState.lookAroundTimer * 2.5) * dt * 1.4;
                if (npcState.lookAroundTimer > 2.2) {
                    npcState.lookAroundTimer = 0;
                    npcState.waypointIndex = (npcState.waypointIndex + 1) % patrolWaypoints.length;
                }
            } else if (npcState.status === 'INVESTIGATING') {
                npcState.heading += dt * 2.2;
            } else if (npcState.status === 'FOUND') {
                const desiredHeading = Math.atan2(dxNpc, dzNpc);
                npcState.heading += shortestAngleDiff(npcState.heading, desiredHeading) * Math.min(1.0, dt * 8.0);
            }
            npcLegL.rotation.x = BABYLON.Scalar.Lerp(npcLegL.rotation.x, 0, dt * 8);
            npcLegR.rotation.x = BABYLON.Scalar.Lerp(npcLegR.rotation.x, 0, dt * 8);
            npcArmL.rotation.x = BABYLON.Scalar.Lerp(npcArmL.rotation.x, 0, dt * 8);
            npcArmR.rotation.x = BABYLON.Scalar.Lerp(npcArmR.rotation.x, 0, dt * 8);
        }
        npcRoot.rotation.y = npcState.heading;

        // 6.2 SENTIDO DE AUDIÇÃO ("VER O SOM" EM 3 CAMADAS)
        const isAudible = npcIsMovingNow && distToPlayer <= npcState.hearingRadius;
        const proximityFactor = isAudible
            ? Math.pow(Math.max(0.0, 1.0 - distToPlayer / npcState.hearingRadius), 0.75)
            : 0.0;

        const camToNpcVec = npcEyePos.subtract(camera.position);
        const camToNpcDist = camToNpcVec.length();
        const wallCheckRay = new BABYLON.Ray(camera.position, camToNpcVec.normalize(), camToNpcDist);
        const camWallHit = scene.pickWithRay(wallCheckRay, (m: any) => cameraObstacleMeshes.indexOf(m) !== -1);
        const isNpcBehindWall = Boolean(camWallHit && camWallHit.hit && camWallHit.distance < camToNpcDist - 0.5);

        npcState.sonarPhase += dt * (npcState.isRunning ? 2.2 : 1.1);

        const showXRayAndGrid = isAudible && npcState.wallShadowEnabled && npcState.isRunning;
        if (showXRayAndGrid) {
            const pulse = 0.65 + 0.35 * Math.sin(npcState.sonarPhase * 5.0);
            const targetGhostAlpha = (isNpcBehindWall ? 0.58 : 0.22) * proximityFactor * pulse;
            ghostShadowMat.alpha = BABYLON.Scalar.Lerp(ghostShadowMat.alpha, targetGhostAlpha, dt * 10);
            sonarGridDisc.isVisible = true;
            updateSonarGroundGridTexture(npcState.sonarPhase, true, proximityFactor);
        } else if (isAudible && npcState.wallShadowEnabled && !npcState.isRunning) {
            ghostShadowMat.alpha = BABYLON.Scalar.Lerp(ghostShadowMat.alpha, 0.0, dt * 10);
            sonarGridDisc.isVisible = true;
            updateSonarGroundGridTexture(npcState.sonarPhase, false, proximityFactor * 0.55);
        } else {
            ghostShadowMat.alpha = BABYLON.Scalar.Lerp(ghostShadowMat.alpha, 0.0, dt * 10);
            sonarGridDisc.isVisible = false;
        }

        const dirFromNpcToPlayer = new BABYLON.Vector3(
            playerRoot.position.x - npcRoot.position.x,
            0,
            playerRoot.position.z - npcRoot.position.z
        );
        const flatDist = Math.max(0.01, dirFromNpcToPlayer.length());
        dirFromNpcToPlayer.scaleInPlace(1.0 / flatDist);

        for (let i = 0; i < SOUND_WAVE_RINGS; i++) {
            const waveObj = soundFloorWaves[i];
            if (!isAudible || npcState.soundDistortionStrength <= 0.02) {
                waveObj.mesh.isVisible = false;
                continue;
            }
            waveObj.mesh.isVisible = true;
            const travelT = (npcState.sonarPhase * 0.65 + waveObj.phaseOffset) % 1.0;
            const maxTravel = Math.min(flatDist * 0.85, 14.0);
            const d = travelT * maxTravel;
            waveObj.mesh.position.x = npcRoot.position.x + dirFromNpcToPlayer.x * d;
            waveObj.mesh.position.z = npcRoot.position.z + dirFromNpcToPlayer.z * d;
            const ringSize =
                (1.6 + travelT * (npcState.isRunning ? 6.5 : 4.0)) * Math.min(1.4, npcState.soundDistortionStrength);
            waveObj.mesh.scaling.set(ringSize, 1, ringSize);
            waveObj.mat.alpha = (1.0 - travelT) * proximityFactor * (npcState.isRunning ? 0.75 : 0.42);
        }

        if (isAudible && npcState.soundDistortionStrength > 0.02) {
            const acousticFocus3D = new BABYLON.Vector3(
                npcRoot.position.x + dirFromNpcToPlayer.x * Math.min(3.2, flatDist * 0.35),
                0.6,
                npcRoot.position.z + dirFromNpcToPlayer.z * Math.min(3.2, flatDist * 0.35)
            );
            const vp = camera.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight());
            const projected = BABYLON.Vector3.Project(
                acousticFocus3D,
                BABYLON.Matrix.Identity(),
                scene.getTransformMatrix(),
                vp
            );
            if (projected.z > 0.0 && projected.z < 1.0) {
                camConfig.soundScreenUV.x = projected.x / engine.getRenderWidth();
                camConfig.soundScreenUV.y = 1.0 - projected.y / engine.getRenderHeight();
                const gaitMult = npcState.isRunning ? 1.35 : 0.75;
                camConfig.soundDistortPower = proximityFactor * npcState.soundDistortionStrength * gaitMult;
            } else {
                camConfig.soundDistortPower = 0.0;
            }
        } else {
            camConfig.soundDistortPower = BABYLON.Scalar.Lerp(camConfig.soundDistortPower, 0.0, dt * 8);
        }

        const hearingStatusBadge = document.getElementById('hearingStatusBadge');
        const npcGaitTag = document.getElementById('npcGaitTag');
        if (npcGaitTag) {
            npcGaitTag.textContent = npcState.isRunning ? '🏃 Correndo' : '🚶 Andando';
        }
        if (hearingStatusBadge) {
            if (!isAudible) {
                hearingStatusBadge.textContent = '👂 Audição: Silêncio (Longe)';
                hearingStatusBadge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-700/40 border border-slate-500/30 text-slate-300';
            } else if (npcState.isRunning && isNpcBehindWall) {
                hearingStatusBadge.textContent = `👂 Passos Fortes Atrás da Parede (${distToPlayer.toFixed(0)}m)`;
                hearingStatusBadge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/30 border border-cyan-300/70 text-cyan-100 animate-pulse';
            } else if (npcState.isRunning) {
                hearingStatusBadge.textContent = `👂 Ouvindo Corrida (${distToPlayer.toFixed(0)}m)`;
                hearingStatusBadge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/25 border border-cyan-400/50 text-cyan-200';
            } else {
                hearingStatusBadge.textContent = `👂 Ouvindo Passos Leves (${distToPlayer.toFixed(0)}m)`;
                hearingStatusBadge.className = 'text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/40 text-sky-200';
            }
        }

        coneMesh.isVisible = npcState.showCone;
        if (npcState.showCone) {
            const coneY = 0.14;
            conePositions[0] = npcRoot.position.x;
            conePositions[1] = coneY;
            conePositions[2] = npcRoot.position.z;

            const rayOrigin = new BABYLON.Vector3(npcRoot.position.x, 1.2, npcRoot.position.z);
            for (let i = 0; i <= CONE_RAYS; i++) {
                const t = i / CONE_RAYS - 0.5;
                const rayAngle = npcState.heading + t * (halfFovRad * 2.0);
                const rDir = new BABYLON.Vector3(Math.sin(rayAngle), 0, Math.cos(rayAngle));
                let reach = npcState.viewDistance;
                const cRay = new BABYLON.Ray(rayOrigin, rDir, npcState.viewDistance);
                const cHit = scene.pickWithRay(cRay, (m: any) => cameraObstacleMeshes.indexOf(m) !== -1);
                if (cHit && cHit.hit && cHit.distance < reach) {
                    reach = cHit.distance;
                }
                const idx = (i + 1) * 3;
                conePositions[idx] = npcRoot.position.x + rDir.x * reach;
                conePositions[idx + 1] = coneY;
                conePositions[idx + 2] = npcRoot.position.z + rDir.z * reach;
            }
            coneMesh.updateVerticesData(BABYLON.VertexBuffer.PositionKind, conePositions);
        }
    }

    function resetar() {
        npcRoot.position.set(6, 0, 4);
        npcState.heading = Math.PI;
        npcState.status = 'PATROL';
        npcState.investigateTimer = 0;
        npcState.waypointIndex = 0;
        drawNpcAlertIcon('PATROL');
    }

    return {
        npcRoot,
        npcState,
        isEnabled: () => npcEnabled,
        setEnabled,
        atualizar,
        resetar,
        dispose: () => {
            toggleNpcEnabledBtn?.removeEventListener('click', aoAlternarNpc);
        },
    };
}
