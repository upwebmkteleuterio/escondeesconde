/**
 * Motor 3D Modular da Fase Cidade / Playground / Asset Zoo (HIDEFALL).
 * Refatoração completa de `lia-preview/movimento/camera.html` para TypeScript modular,
 * rodando Babylon.js diretamente no React (sem `<iframe>`), com 100% de paridade
 * de regras, física, shaders, controles, cache (`lia_camera_settings_v1`) e limpeza de memória.
 */

import { carregarBabylon, importarModuloMovimento } from './babylonLoader';
import { criarPosProcessoUE5 } from './posProcesso';
import { criarControlesEntrada } from './controlesEntrada';
import { criarRelogioSimulacao } from './relogioSimulacao';
import { criarSistemaNpcEAudicao } from './npcEAudicao';
import { criarPainelECache } from './painelECache';
import type { InstanciaMotorCidade, OpcoesMotorCidade } from './tipos';
import {
    aplicarQuickSettings,
    loadGameSettings,
    resetGameSettings,
    type GameSettingsJson,
    type PlayerQuickSettings,
} from '@/services/settingsService';
import { ALCANCE_PASSO_3D, audioEngine, volumeBasePasso3D } from '@/game/audio/audioEngine';
import { criarJuizOnisciente, type ParticipanteSnapshotJuiz } from '@/game/engine/juizOnisciente';
import { criarHudJuiz } from '@/game/engine/hudJuiz';
import { criarEfeitosJuiz3D } from '@/game/engine/efeitosJuiz3D';
import { criarPlaygroundGym } from '@/game/engine/playgroundGym';
import { sessionLeaderService } from '@/services/sessionLeaderService';

function shortestAngleDiff(fromAngle: number, toAngle: number): number {
    let diff = (toAngle - fromAngle + Math.PI) % (Math.PI * 2);
    if (diff < 0) diff += Math.PI * 2;
    return diff - Math.PI;
}

const IDS_DOM_DINAMICOS_JOGO = [
    'hidefallPowerHud',
    'hfXrayLens',
    'hfPowerCollectBanner',
    'hfWaterToast',
    'hidefallCycleClock',
    'hfClockPill',
    'hfMatchHudRoot',
    'hfPartidaOverlay',
    'hfRoleEntryBanner',
    'hfJuizHudRoot',
    'hfPlaygroundGym',
];

function limparDomDinamicoJogo(): void {
    for (const id of IDS_DOM_DINAMICOS_JOGO) {
        document.getElementById(id)?.remove();
    }
}

export async function iniciarMotorCidade(opcoes: OpcoesMotorCidade): Promise<InstanciaMotorCidade> {
    const {
        canvas,
        modo: modoCena,
        emPartida,
        papelJogador: papelParam,
        servidorId: servidorParam,
        signal,
        onProgressoCarga,
        onCenaPronta,
        onContextoPerdido,
        onEventoCaptura,
        onCheckpointPartida,
        onFimPartida,
    } = opcoes;

    const notificarProgresso = (pct: number, etapa: string) => {
        if (!signal.aborted) onProgressoCarga?.(pct, etapa);
    };

    const cleanups: Array<() => void> = [];
    const on = (
        el: EventTarget | null | undefined,
        type: string,
        handler: EventListenerOrEventListenerObject,
        options?: boolean | AddEventListenerOptions
    ) => {
        if (!el) return;
        el.addEventListener(type, handler, options);
        cleanups.push(() => el.removeEventListener(type, handler, options));
    };

    const timeoutsAtivos = new Set<number>();
    const agendarTimeout = (fn: () => void, ms: number): number => {
        const id = window.setTimeout(() => {
            timeoutsAtivos.delete(id);
            if (!signal.aborted) fn();
        }, ms);
        timeoutsAtivos.add(id);
        return id;
    };

    const limparTimeouts = () => {
        for (const id of timeoutsAtivos) window.clearTimeout(id);
        timeoutsAtivos.clear();
    };

    const noopInstancia: InstanciaMotorCidade = {
        dispararMatchGo: () => {},
        encerrarPartida: () => {},
        aplicarConfiguracoesRapidas: (quick) => aplicarQuickSettings(loadGameSettings(), quick),
        restaurarConfiguracoesPadrao: () => resetGameSettings(),
        dispose: () => {
            limparTimeouts();
            limparDomDinamicoJogo();
        },
    };

    notificarProgresso(10, 'Carregando motor 3D Babylon.js…');
    const BABYLON = await carregarBabylon();
    if (signal.aborted) return noopInstancia;

    notificarProgresso(16, 'Carregando módulos do mundo 3D…');
    const [
        { criarOclusaoDoPiso },
        { criarSombrasDiurnas },
        { criarCeuComNuvens },
        { criarAsfalto },
        { criarPrediosPlayground },
        { criarSistemaClima },
        { criarSistemaAtmosfera },
        { criarSistemaVento },
        { criarSistemaEscuridao },
        { criarSistemaPostes },
        { criarFaseCidade },
        { sortearSpawnsPolarizados, encontrarSpawnMaisDistante },
        { criarAssetZoo },
        { lerCores, personalizarLia, lerPersonagem, obterPersonagem, aplicarEstiloAnime },
        { criarSeguimento },
        { lerAnalogico },
        { criarEscada },
        { corrida, configurarCorrida },
        { criarSalto, alturaSegundoPuloPadrao },
        { criarSistemaEstamina },
        { criarMotorPartida },
        { criarAnticolisao },
        { criarImpulso },
        { criarParticulasSolo },
        { criarTorreEnergia },
        { criarFumacaCaptura },
        { criarBombaFumaca },
        { criarAudicaoPassos },
        { criarSistemaPoderes },
        { criarSistemaClones },
        { criarCronometroCiclo },
        { criarTesteMultiplayer },
        { animacaoHumana },
        { carregarAnimacoesExtras },
        { criarAnimacoesContextuais },
        { criarLocomocaoAvancada },
    ] = await Promise.all([
        importarModuloMovimento('cenario/oclusao.js'),
        importarModuloMovimento('cenario/sombras.js'),
        importarModuloMovimento('cenario/nuvens.js'),
        importarModuloMovimento('cenario/asfalto.js'),
        importarModuloMovimento('cenario/predios.js'),
        importarModuloMovimento('cenario/clima.js'),
        importarModuloMovimento('cenario/atmosfera.js'),
        importarModuloMovimento('cenario/vento.js'),
        importarModuloMovimento('cenario/escuridao.js'),
        importarModuloMovimento('cenario/postes.js'),
        importarModuloMovimento('cenario/cidade.js'),
        importarModuloMovimento('cenario/spawnsPolarizados.js'),
        importarModuloMovimento('cenario/zoo.js'),
        importarModuloMovimento('personagens/personalizacao.js'),
        importarModuloMovimento('camera/seguimento.js'),
        importarModuloMovimento('controles/analogico.js'),
        importarModuloMovimento('cenario/escada.js'),
        importarModuloMovimento('personagens/corrida.js'),
        importarModuloMovimento('fisica/salto.js'),
        importarModuloMovimento('fisica/estamina.js'),
        importarModuloMovimento('fisica/partidaMotor.js'),
        importarModuloMovimento('camera/anticolisao.js'),
        importarModuloMovimento('efeitos/impulso.js'),
        importarModuloMovimento('efeitos/particulasSolo.js'),
        importarModuloMovimento('efeitos/torreEnergia.js'),
        importarModuloMovimento('efeitos/fumacaCaptura.js'),
        importarModuloMovimento('efeitos/bombaFumaca.js'),
        importarModuloMovimento('ia/audicaoPassos.js'),
        importarModuloMovimento('efeitos/poderes.js'),
        importarModuloMovimento('efeitos/clones.js'),
        importarModuloMovimento('cenario/cronometroCiclo.js'),
        importarModuloMovimento('testes/multiplayer.js'),
        importarModuloMovimento('personagens/animacao.js'),
        importarModuloMovimento('personagens/animacoes/catalogo.js'),
        importarModuloMovimento('personagens/animacoes/contextuais.js'),
        importarModuloMovimento('personagens/animacoes/locomocao.js'),
    ]);

    if (signal.aborted) return noopInstancia;

    // Garante DOM limpo antes de montar os widgets dinâmicos (poderes, relógio, placar)
    limparDomDinamicoJogo();

    // ============================================================================
    // 1. INICIALIZAÇÃO DO MOTOR BABYLON.JS E CENA URBANA (GRAMA, RUAS E PRÉDIOS)
    // ============================================================================
    const engine = new BABYLON.Engine(canvas, true, {
        preserveDrawingBuffer: false,
        stencil: false,
        antialias: true,
        adaptToDeviceRatio: true,
        powerPreference: 'high-performance',
    });

    let disposed = false;
    const QUALITY_MODES = [
        { id: 'hd', label: 'HD Nativo', dpr: 2.5, scale: (dpr: number) => 1 / Math.min(dpr, 2.5) },
        { id: 'equilibrado', label: 'Equilibrado', dpr: 1.55, scale: (dpr: number) => 1 / Math.min(dpr, 1.55) },
        { id: 'medio', label: 'Médio (1×)', dpr: 1.0, scale: () => 1.0 },
        { id: 'leve', label: 'Modo Leve', dpr: 0.8, scale: () => 1.25 },
    ];
    let qualityModeIdx = 0;
    let isHighQuality = true;

    function applyGraphicsQuality(modeOrBool: boolean | string | number) {
        if (typeof modeOrBool === 'boolean') {
            qualityModeIdx = modeOrBool ? 0 : 3;
        } else if (typeof modeOrBool === 'string') {
            const idx = QUALITY_MODES.findIndex((m) => m.id === modeOrBool);
            qualityModeIdx = idx >= 0 ? idx : 0;
        } else if (typeof modeOrBool === 'number') {
            qualityModeIdx = ((modeOrBool % QUALITY_MODES.length) + QUALITY_MODES.length) % QUALITY_MODES.length;
        }
        const mode = QUALITY_MODES[qualityModeIdx];
        isHighQuality = qualityModeIdx === 0;
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        engine.setHardwareScalingLevel(mode.scale(dpr));
        return mode;
    }
    applyGraphicsQuality('hd');

    const scene = new BABYLON.Scene(engine);
    on(window, 'pagehide', (event: Event) => {
        const pe = event as PageTransitionEvent;
        if (!pe.persisted && !disposed) engine.dispose();
    });
    scene.clearColor = new BABYLON.Color4(0.48, 0.72, 0.95, 1.0);
    scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
    scene.fogDensity = 0.0065;
    scene.fogColor = new BABYLON.Color3(0.58, 0.78, 0.96);

    // Iluminação Solar + Hemisférica
    const hemiLight = new BABYLON.HemisphericLight('hemi', new BABYLON.Vector3(0, 1, 0), scene);
    hemiLight.intensity = 0.54;
    hemiLight.groundColor = new BABYLON.Color3(0.22, 0.30, 0.25);

    const dirLight = new BABYLON.DirectionalLight('sun', new BABYLON.Vector3(-0.82, -1, 0.40).normalize(), scene);
    dirLight.position = new BABYLON.Vector3(30, 50, -30);
    dirLight.intensity = 1.36;

    // ============================================================================
    // 2. CONSTRUÇÃO DO MUNDO: GRAMA, AVENIDAS CRUZADAS, CALÇADAS E PRÉDIOS
    // ============================================================================
    const cameraObstacleMeshes: any[] = [];
    const buildingData: any[] = [];
    const sombras = criarSombrasDiurnas(dirLight, scene);
    const renovarNuvens = criarCeuComNuvens(scene);
    const toggleDayShadowsBtn = document.getElementById('toggleDayShadowsBtn');

    function matte(hex: string) {
        const material = new BABYLON.StandardMaterial(hex, scene);
        material.diffuseColor = BABYLON.Color3.FromHexString(hex);
        material.specularColor = BABYLON.Color3.Black();
        material.diffuseColor.scaleInPlace(0.51);
        return material;
    }

    notificarProgresso(24, 'Montando a cidade e prédios…');
    const postes = criarSistemaPostes(scene);
    const plazaRadius = 15;
    let asfalto: any;
    let floorHeight: any;
    let limitesMundo: any;
    let atualizarHorizonte: ((ehNoite: boolean, intensidadeNoite: number) => void) | undefined;
    let atualizarPenumbra: ((pos: any) => void) | undefined;
    let atualizarArvores: ((...args: any[]) => void) | undefined;
    let spawnX = 0;
    let spawnZ = -4;
    let spawnsPolarizados: any = null;

    if (modoCena === 'cidade') {
        const fase = criarFaseCidade(scene, { buildingData, cameraObstacleMeshes, sombras, postes });
        asfalto = fase.asfalto;
        floorHeight = fase.floorHeight;
        limitesMundo = fase.limites;
        atualizarPenumbra = fase.atualizarPenumbra;
        atualizarHorizonte = fase.atualizarHorizonte;
        atualizarArvores = fase.atualizarArvores;
        if (emPartida) {
            spawnsPolarizados = sortearSpawnsPolarizados(papelParam);
            (window as any).__hidefallSpawns = spawnsPolarizados;
            spawnX = spawnsPolarizados.jogador.x;
            spawnZ = spawnsPolarizados.jogador.z;
        } else {
            spawnX = fase.spawn.x;
            spawnZ = fase.spawn.z;
        }
        notificarProgresso(46, 'Carregando personagem e animações…');
    } else if (modoCena === 'zoo') {
        const zoo = criarAssetZoo(scene, { buildingData, cameraObstacleMeshes, sombras, postes, matte });
        asfalto = zoo.asfalto;
        floorHeight = zoo.floorHeight;
        limitesMundo = zoo.limites;
        atualizarArvores = zoo.atualizarArvores;
        spawnX = zoo.spawn.x;
        spawnZ = zoo.spawn.z;
    } else {
        asfalto = criarAsfalto(scene);
        sombras.registrar(asfalto, false);
        const gardenRadius = plazaRadius + 2.5;
        const grass = matte('#86ad80');
        const wood = matte('#84634b');
        const leaves = ['#538a75', '#83a35f', '#538477', '#e7a755'].map(matte);
        for (let i = 0; i < 32; i++) {
            const angle = (i * Math.PI) / 16;
            const x = gardenRadius * Math.sin(angle);
            const z = gardenRadius * Math.cos(angle);
            const bed = BABYLON.MeshBuilder.CreateCylinder('Jardim', { height: 0.25, diameter: 4.3, tessellation: 12 }, scene);
            bed.position.set(x, 0, z);
            bed.material = grass;
            sombras.registrar([bed], false);
            const trunk = BABYLON.MeshBuilder.CreateCylinder('Tronco', { height: 1.7, diameter: 0.23, tessellation: 7 }, scene);
            cameraObstacleMeshes.push(trunk);
            trunk.material = wood;
            trunk.position.set(x, 0.8, z);
            const tree = BABYLON.MeshBuilder.CreateIcoSphere('Copa', { radius: 1, subdivisions: 2, flat: true }, scene);
            tree.position.set(x, 2.1 + 0.4 * Math.cos(i * 7), z);
            tree.scaling.y = 1.2 + 0.5 * Math.cos(i * 7);
            cameraObstacleMeshes.push(tree);
            tree.material = leaves[i % 4];
        }
        const wall = BABYLON.MeshBuilder.CreateBox('muroTeste', { width: 3, height: 2.2, depth: 0.34 }, scene);
        wall.position.set(-5, 1.1, 3);
        wall.material = matte('#aaa28c');
        cameraObstacleMeshes.push(wall);
        buildingData.push({ x: -5, z: 3, w: 3, d: 0.34, height: 2.2 });
        criarPrediosPlayground(scene, { buildingData, cameraObstacleMeshes, sombras });
        floorHeight = criarEscada(scene, matte, cameraObstacleMeshes);
        sombras.registrar(cameraObstacleMeshes.filter((m) => m.isVisible));
        for (const m of cameraObstacleMeshes) {
            if (m.name === 'Copa') m.receiveShadows = false;
        }
        limitesMundo = { tipo: 'circulo', raio: plazaRadius };
    }

    const clima = criarSistemaClima(scene, { hemiLight, dirLight, cameraObstacleMeshes, noiteUrbana: modoCena === 'cidade' });
    const escuridao = criarSistemaEscuridao(buildingData, dirLight, postes.obterIluminacao);
    const oclusao = criarOclusaoDoPiso(scene, buildingData);
    if (modoCena === 'playground') oclusao.registrar(asfalto);

    function definirSombras(ativo: boolean) {
        sombras.ativo = ativo;
        oclusao.definirAtiva(ativo);
        if (toggleDayShadowsBtn) {
            toggleDayShadowsBtn.setAttribute('aria-pressed', String(ativo));
            toggleDayShadowsBtn.textContent = ativo ? 'Sombras: ligadas' : 'Sombras: desligadas';
        }
    }
    on(toggleDayShadowsBtn, 'click', () => definirSombras(!sombras.ativo));

    const limitarCamera = criarAnticolisao(cameraObstacleMeshes);
    const ancoraCamera = new BABYLON.Vector3();
    const deslocamentoAlvo = new BABYLON.Vector3();

    const playerRoot = new BABYLON.TransformNode('playerRoot', scene);
    playerRoot.position.set(spawnX, floorHeight(spawnX, spawnZ), spawnZ);

    // Garante que qualquer Torre (Salve ou teletransporte), Card ou Água nasça ESTRITAMENTE
    // no asfalto de uma rua DENTRO da zona jogável (nunca fora do limite invisível, nunca na calçada/grama/prédio).
    function estaNaRuaLimpa(x: number, z: number, folgaPredio = 2.4): boolean {
        if (limitesMundo?.tipo === 'retangulo') {
            const limX = limitesMundo.xMax ?? limitesMundo.meiaLargura ?? 49;
            const limZ = limitesMundo.zMax ?? limitesMundo.meiaProfundidade ?? 46;
            const minZ = limitesMundo.zMin ?? -limZ;
            if (Math.abs(x) > limX - 4.5 || z < minZ + 4.5 || z > limZ - 4.5) {
                return false;
            }
        }
        if (floorHeight(x, z) > 0.02) return false;
        if (floorHeight.surfaceType && floorHeight.surfaceType(x, z) === 'grama') return false;
        for (let i = 0; i < buildingData.length; i++) {
            const b = buildingData[i];
            if (Math.abs(x - b.x) < b.w * 0.5 + folgaPredio && Math.abs(z - b.z) < b.d * 0.5 + folgaPredio) {
                return false;
            }
        }
        return true;
    }

    function encontrarPontoNaRua(xAlvo: number, zAlvo: number) {
        let cxBase = xAlvo;
        let czBase = zAlvo;
        if (limitesMundo?.tipo === 'retangulo') {
            const limX = (limitesMundo.xMax ?? limitesMundo.meiaLargura ?? 49) - 5.0;
            const limZ = limitesMundo.zMax ?? limitesMundo.meiaProfundidade ?? 46;
            const minZ = limitesMundo.zMin ?? -limZ;
            cxBase = Math.max(-limX, Math.min(limX, xAlvo));
            czBase = Math.max(minZ + 5, Math.min(limZ - 5, zAlvo));
        }
        if (estaNaRuaLimpa(cxBase, czBase)) return { x: cxBase, y: floorHeight(cxBase, czBase), z: czBase };
        for (let raio = 2; raio <= 36; raio += 2) {
            for (let i = 0; i < 16; i++) {
                const ang = (i / 16) * Math.PI * 2;
                const cx = cxBase + Math.cos(ang) * raio;
                const cz = czBase + Math.sin(ang) * raio;
                if (estaNaRuaLimpa(cx, cz)) return { x: cx, y: floorHeight(cx, cz), z: cz };
            }
        }
        return { x: 0, y: floorHeight(0, 0), z: 0 };
    }

    // Torres de Energia 3D (teletransporte de nascimento do jogador + bots & Torre do Salve)
    const torreSpawn = criarTorreEnergia(scene, { tipo: papelParam, altura: 28, raioBase: 1.55 });
    const torreSalve = criarTorreEnergia(scene, { tipo: 'salve', altura: 26, raioBase: 1.45 });
    const torresBots = [
        criarTorreEnergia(scene, { tipo: 'fugitivo', altura: 26, raioBase: 1.4 }),
        criarTorreEnergia(scene, { tipo: 'fugitivo', altura: 26, raioBase: 1.4 }),
        criarTorreEnergia(scene, { tipo: 'fugitivo', altura: 26, raioBase: 1.4 }),
    ];

    if (modoCena === 'cidade') {
        const candidatosSalve = [
            [0, 0],
            [-25.5, 0],
            [25.5, 0],
            [0, 22],
            [0, -22],
        ];
        const [sx, sz] = candidatosSalve[Math.floor(Math.random() * candidatosSalve.length)];
        const pontoSalve = encontrarPontoNaRua(sx, sz);
        torreSalve.ativar({
            tipo: 'salve',
            posicao: pontoSalve,
            duracaoSegundos: 0,
        });
    }

    let entradaDisparada = false;
    let multiplayerTeste: any = null;

    function iniciarSequenciaEntradaPartida() {
        if (entradaDisparada || !emPartida || disposed) return;
        entradaDisparada = true;

        // 1. Acende a torre de teletransporte em cima do jogador (dura 5.5s)
        torreSpawn.ativar({
            tipo: papelParam,
            posicao: { x: playerRoot.position.x, y: playerRoot.position.y, z: playerRoot.position.z },
            duracaoSegundos: 5.5,
        });
        audioEngine.tocarPulsoPortal(3.8, 0.82);

        // 2. Acende as torres dos outros 3 jogadores/bots nascendo pela cidade ao fundo
        const posicoesBots = multiplayerTeste?.obterPosicoes?.() || [];
        const indiceBotCacador = papelParam === 'fugitivo' ? 0 : -1;
        posicoesBots.slice(0, torresBots.length).forEach((pos: any, idx: number) => {
            const tipoBot = idx === indiceBotCacador ? 'cacador' : 'fugitivo';
            torresBots[idx].ativar({
                tipo: tipoBot,
                posicao: { x: pos.x, y: pos.y, z: pos.z },
                duracaoSegundos: 5.5,
            });
        });

        // 3. Após 0.7s vendo o feixe de energia em cena, exibe o aviso unificado de papel (e o aviso dourado de LÍDER se aplicável!)
        agendarTimeout(() => {
            const ehCacador = papelParam === 'cacador';
            const exibirCentral = (window as any).__hidefallBannerCentral;
            if (typeof exibirCentral === 'function') {
                exibirCentral({
                    titulo: ehCacador ? 'CAÇADOR' : 'FUGITIVO',
                    subtitulo: ehCacador ? 'ENCONTRE OS FUGITIVOS' : 'ESCONDA-SE DO CAÇADOR',
                    corTexto: ehCacador ? '#f59e0b' : '#38bdf8',
                    corLinha: ehCacador ? 'rgba(245,158,11,0.78)' : 'rgba(56,189,248,0.82)',
                    duracaoMs: 3200,
                });
                if (nivelLiderLocal >= 1) {
                    agendarTimeout(() => {
                        (window as any).__hidefallBannerCentral?.({
                            titulo: nivelLiderLocal >= 2 ? 'LÍDER 2X+' : 'LÍDER DA RODADA',
                            subtitulo: 'COROA E REGALIAS ATIVAS',
                            corTexto: '#fde68a',
                            corLinha: 'rgba(251,191,36,0.9)',
                            duracaoMs: 2800,
                        });
                    }, 3600);
                }
            }
        }, 700);
    }

    // ============================================================================
    // 3. PERSONAGEM (LIA), ANIMAÇÕES, ESTAMINA, PODERES, RELÓGIO E MOTOR DE PARTIDA
    // ============================================================================
    const playerVisual = new BABYLON.TransformNode('playerVisual', scene);
    playerVisual.parent = playerRoot;
    let poseLia: any;
    let clipesLia: any;
    let atualizarEscuridaoLia: any;
    let malhasLia: any[] = [];
    const coresJogador = lerCores();
    const personagemAtual = obterPersonagem(lerPersonagem());

    try {
        const lia = await BABYLON.SceneLoader.ImportMeshAsync('', '/movimento/personagens/', personagemAtual.arquivo, scene);
        if (signal.aborted) {
            engine.dispose();
            return noopInstancia;
        }
        malhasLia = lia.meshes;
        lia.meshes[0].parent = playerVisual;
        if (personagemAtual.estilo === 'anime') aplicarEstiloAnime(lia.meshes);
        personalizarLia(lia.meshes)(coresJogador);
        sombras.registrar(lia.meshes);
        postes.registrarPersonagem(lia.meshes);
        atualizarEscuridaoLia = escuridao.criarControladorPersonagem(lia.meshes, true);
        const response = await fetch('/movimento/personagens/lia-ual.json');
        if (!response.ok) throw new Error('Clipes da Lia indisponíveis');
        clipesLia = await response.json();
        await carregarAnimacoesExtras(clipesLia, '/movimento/personagens/animacoes/');
        if (signal.aborted) {
            engine.dispose();
            return noopInstancia;
        }
        poseLia = animacaoHumana(lia.skeletons[0], playerRoot, clipesLia, floorHeight, buildingData);
    } catch (error) {
        console.error('[motorCidade] Falha ao carregar a Lia:', error);
        engine.dispose();
        throw error;
    }

    let sistemaPoderes: any = null;
    let sistemaClones: any = null;
    let motorPartida: any = null;
    const sistemaEstamina = criarSistemaEstamina({
        usarTempoSimulacao: true,
        onAguaMudou: (gotas: number) => {
            sistemaPoderes?.definirAguaGotas(gotas);
        },
    });
    (window as any).__hidefallEstamina = sistemaEstamina;

    const nivelLiderLocal = sessionLeaderService.obterNivelLiderDoJogador(servidorParam, 'voce');
    const cargasSupervelLocal = sessionLeaderService.obterCargasPoder(servidorParam, 'supervelocidade', 'voce');
    const cargasClonesLocal = sessionLeaderService.obterCargasPoder(servidorParam, 'clones', 'voce');
    if (nivelLiderLocal >= 1) {
        sistemaEstamina.adicionarAgua?.(3);
    }

    const suportaSistemasJogo = modoCena === 'cidade' || modoCena === 'playground';

    sistemaPoderes =
        suportaSistemasJogo
            ? criarSistemaPoderes(scene, {
                  encontrarPontoNaRua,
                  spawnPos: { x: spawnX, y: floorHeight(spawnX, spawnZ), z: spawnZ },
                  malhasJogador: malhasLia,
                  sombras,
                  malhasPredios: cameraObstacleMeshes,
                  cargasPorPoder: {
                      supervelocidade: cargasSupervelLocal,
                      clones: cargasClonesLocal,
                  },
                  onColetarAgua: () => {
                      sistemaEstamina.adicionarAgua(1);
                      audioEngine.tocarSfx('agua-coleta', 0.85);
                      juizOnisciente?.registrarColetaItem('voce', motorPartida?.obterTodos?.() || []);
                  },
                  podeColetarAgua: () =>
                      sistemaEstamina.estado.aguaGotas < 3 ||
                      sistemaEstamina.estado.recuperandoFolego ||
                      sistemaEstamina.estado.estamina < 95,
                  estaNoLimbo: () => Boolean(motorPartida?.estaNoLimboLocal?.()),
                  onAtivarClones: (duracaoSegundos: number) => {
                      sistemaClones?.ativar(playerRoot.position, playerState.heading, duracaoSegundos);
                  },
                  onAtivarBombaFumaca: () => {
                      const { x, y, z } = playerRoot.position;
                      return bombaFumaca?.disparar({ x, y: y + 0.9, z }, { x, y: floorHeight(x, z) + 0.08, z });
                  },
                  onEncerrarClones: () => {
                      sistemaClones?.desativar(true);
                  },
                  onSomColetaPoder: () => {
                      audioEngine.tocarSfx('poder-coleta', 0.34);
                      juizOnisciente?.registrarColetaItem('voce', motorPartida?.obterTodos?.() || []);
                  },
                  onSomAbsorverPoder: () => {
                      audioEngine.tocarSfx('poder-absorver', 0.45);
                  },
                  onSomAtivarPoder: (poderId: string, tempoRestanteMs: number) => {
                      // Som do botão de poder em patamar discreto (abaixo do portal/travessia/coleta)
                      audioEngine.tocarSfx('poder-ativar', 0.45);
                      juizOnisciente?.registrarEventoEnergia('poder');
                      if (poderId === 'supervelocidade') {
                          audioEngine.tocarSupervelocidade(tempoRestanteMs);
                      } else if (poderId === 'invisibilidade') {
                          // Entra 0,5s após o clique como camada atmosférica suave de translúcido
                          audioEngine.tocarEfeitoPoder('poder-invisibilidade', 500, 0.28);
                      }
                  },
              })
            : null;
    if (sistemaPoderes) (window as any).__hidefallPoderes = sistemaPoderes;

    const hudJuiz = suportaSistemasJogo
        ? criarHudJuiz(papelParam, modoCena === 'cidade' ? emPartida : false, modoCena === 'playground')
        : null;
    const efeitosJuiz3D = suportaSistemasJogo
        ? criarEfeitosJuiz3D(BABYLON, scene, criarTorreEnergia)
        : null;
    if (modoCena === 'cidade' && nivelLiderLocal >= 1 && efeitosJuiz3D) {
        efeitosJuiz3D.ativarCoroaLider(playerRoot);
    }

    const juizOnisciente =
        modoCena === 'cidade'
            ? criarJuizOnisciente({
                  encontrarPontoNaRua,
                  onAbrirPortalVermelho: (ev) => {
                      const yPortal = floorHeight(ev.origemPortal.x, ev.origemPortal.z);
                      efeitosJuiz3D?.abrirPortalVermelho(ev.origemPortal.x, yPortal, ev.origemPortal.z);
                      // Som sombrio (epic braam) toca EXCLUSIVAMENTE no celular do fugitivo alvo!
                      if (ev.alvoId === 'voce') {
                          audioEngine.tocarSfx('portal-vermelho-braam', 0.68);
                          hudJuiz?.mostrarAvisoPortalVermelho('PERIGO IMINENTE');
                      }
                  },
                  onFecharPortalVermelho: () => {
                      efeitosJuiz3D?.fecharPortalVermelho();
                  },
                  onMedalhaConquistada: (ev) => {
                      if (ev.ehLocal) {
                          audioEngine.tocarSfx('medalha-conquista', 0.56);
                      }
                      hudJuiz?.mostrarMedalha(ev);
                  },
                  onIniciarChuvaPoderes: (ev) => {
                      sistemaPoderes?.ativarChuvaPoderes?.();
                      hudJuiz?.mostrarAvisoChuvaPoderes(ev.duracaoSeg);
                  },
                  onEncerrarChuvaPoderes: () => {
                      sistemaPoderes?.encerrarChuvaPoderes?.();
                  },
              })
            : null;
    if (juizOnisciente) (window as any).__hidefallJuiz = juizOnisciente;

    let painelCtrlRef: ReturnType<typeof criarPainelECache> | null = null;

    const cronometroCiclo =
        modoCena === 'cidade'
            ? criarCronometroCiclo({
                  duracaoSegundos: 7 * 60,
                  papelJogador: papelParam,
                  encerrarNoFimDaNoite: emPartida,
                  onTrocarPeriodo: (periodo: string) => {
                      clima.setModo(periodo);
                      juizOnisciente?.definirPeriodo(periodo === 'noite' ? 'noite' : 'dia');
                      painelCtrlRef?.atualizarUIClima();
                  },
              })
            : null;
    if (cronometroCiclo) (window as any).__hidefallCiclo = cronometroCiclo;

    const animacoesContextuais = criarAnimacoesContextuais(buildingData);
    const locomocaoAvancada = criarLocomocaoAvancada();
    const camForwardLoco = new BABYLON.Vector3();
    let ultimoContextualAtivo = false;
    const fumacaCaptura = criarFumacaCaptura(scene);
    const estourarFumacaBase = fumacaCaptura.estourar.bind(fumacaCaptura);
    fumacaCaptura.estourar = (pos: { x: number; y: number; z: number }) => {
        estourarFumacaBase(pos);
        audioEngine.tocarFumaca3D(pos, 0.48);
    };
    const bombaFumaca = suportaSistemasJogo
        ? criarBombaFumaca(scene, BABYLON, {
              onImpacto: (pos: { x: number; y: number; z: number }) => audioEngine.tocarFumaca3D(pos, 0.48),
          })
        : null;
    const audicaoPassos = modoCena === 'cidade' && papelParam === 'fugitivo'
        ? criarAudicaoPassos(volumeBasePasso3D, () => performance.now())
        : null;
    let cadenciaPassosLocal = 0.2;
    let tempoSemApoioPassos = 0;
    const atorFumacaPlayground = { id: 'voce', x: 0, z: 0, capturado: false };
    const obterPersonagensNaFumaca = () => {
        if (motorPartida) return motorPartida.obterTodos();
        atorFumacaPlayground.x = playerRoot.position.x;
        atorFumacaPlayground.z = playerRoot.position.z;
        return [atorFumacaPlayground];
    };
    let indiceTorreRespawnBot = 0;

    motorPartida =
        modoCena === 'cidade'
            ? criarMotorPartida({
                  papelJogador: papelParam,
                  servidorId: servidorParam,
                  obstaculos: buildingData,
                  fumacaBloqueiaVisao: bombaFumaca?.bloqueiaVisao,
                  onJogadorCapturado: (fug: ParticipanteSnapshotJuiz & { invisivel?: boolean }, cacador: ParticipanteSnapshotJuiz | null) => {
                      const cacadorComPoderAtivo =
                          cacador?.ehLocal
                              ? Boolean(sistemaPoderes?.estado?.ativo || bombaFumaca?.efeitoAtivo())
                              : Boolean(
                                    multiplayerTeste?.bots?.some(
                                        (b: any) => b.id === cacador?.id && Boolean(b.poderAtivo)
                                    )
                                );
                      const vitimaInvisivel = Boolean(
                          fug.ehLocal
                              ? sistemaPoderes?.estado?.invisibilidadeAtiva
                              : fug.invisivel ||
                                    multiplayerTeste?.bots?.some(
                                        (b: any) => b.id === fug.id && b.poderAtivo === 'invisibilidade'
                                    )
                      );
                      const vitimaComClonesAtivos = Boolean(
                          sistemaClones?.ativo &&
                              ((fug.ehLocal && sistemaClones?.ehDoJogadorLocal) ||
                                  (!fug.ehLocal &&
                                      !sistemaClones?.ehDoJogadorLocal &&
                                      sistemaClones?.papelAtual === 'fugitivo'))
                      );
                      juizOnisciente?.registrarCapturaCacador(cacador, fug, {
                          cacadorComPoderAtivo,
                          vitimaInvisivel,
                          vitimaComClonesAtivos,
                      });

                      fumacaCaptura.estourar({
                          x: fug.x,
                          y: floorHeight(fug.x, fug.z),
                          z: fug.z,
                      });
                      if (fug.ehLocal) {
                          audioEngine.pararEfeitoPoder();
                          audioEngine.tocarSfx('jogador-capturado', 0.78);
                          sistemaClones?.desativar(true);
                          for (const m of malhasLia) {
                              if (m) m.isVisible = false;
                          }
                          sombras.remover(malhasLia);
                      } else if (papelParam === 'cacador') {
                          // Som de flash cinematográfico quando você (Caçador) captura um fugitivo!
                          audioEngine.tocarSfx('cacador-captura', 0.72);
                      }
                  },
                  onJogadorRenascer: (fug: any, cacador: any) => {
                      const dest = encontrarSpawnMaisDistante(cacador);
                      const yDest = floorHeight(dest.x, dest.z);
                      const pontoDest = { x: dest.x, y: yDest, z: dest.z };
                      if (fug.ehLocal) {
                          playerRoot.position.set(dest.x, yDest, dest.z);
                          sistemaEstamina.resetarParaRespawn?.();
                          sistemaPoderes?.resetarParaRespawn?.();
                          sistemaClones?.desativar(false);
                          for (const m of malhasLia) {
                              if (m) m.isVisible = true;
                          }
                          sombras.registrar(malhasLia, true);
                          // Regra oficial: luz DOURADA ('salve') no renascimento e teletransporte (azul/vermelha só no nascimento inicial!)
                          torreSpawn.ativar({
                              tipo: 'salve',
                              posicao: pontoDest,
                              duracaoSegundos: 3.4,
                          });
                          audioEngine.tocarPulsoPortal(3.0, 0.86);
                      } else {
                          multiplayerTeste?.reposicionarBot(fug.id, pontoDest);
                          const torreBot = torresBots[indiceTorreRespawnBot % torresBots.length];
                          indiceTorreRespawnBot++;
                          torreBot?.ativar({
                              tipo: 'salve',
                              posicao: pontoDest,
                              duracaoSegundos: 3.4,
                          });
                          audioEngine.tocarPulsoPortal3D(pontoDest, 3.0, 0.86);
                      }
                  },
              })
            : null;
    if (motorPartida) (window as any).__hidefallPartida = motorPartida;

    sistemaClones =
        suportaSistemasJogo
            ? criarSistemaClones(scene, {
                  personagemAtual,
                  coresJogador,
                  clipesAnimacao: clipesLia,
                  floorHeight,
                  buildingData,
                  limitesMundo,
                  sombras,
                  malhasJogador: malhasLia,
                  fumacaCaptura,
                  motorPartida,
                  papelJogador: papelParam,
              })
            : null;
    if (sistemaClones) {
        (window as any).__hidefallClones = sistemaClones;
        sistemaClones.preparar?.();
    }

    const playgroundGym =
        modoCena === 'playground'
            ? criarPlaygroundGym({
                  obterPosFrente: (distMetros = 4) => {
                      const fx = playerRoot.position.x + Math.sin(playerState.heading) * distMetros;
                      const fz = playerRoot.position.z + Math.cos(playerState.heading) * distMetros;
                      // Sempre passa por encontrarPontoNaRua para evitar spawn dentro de prédios/obstáculos
                      return encontrarPontoNaRua(fx, fz);
                  },
                  obterPlayerNode: () => playerRoot,
                  efeitosJuiz3D,
                  hudJuiz,
                  sistemaPoderes,
                  sistemaEstamina,
                  audioEngine,
                  definirClima: (modo) => {
                      clima.setModo(modo);
                      painelCtrlRef?.atualizarUIClima();
                  },
              })
            : null;

    // Ponte direta dos eventos do motorPartida (postMessage no mesmo window) para callbacks tipados do React
    on(window, 'message', (ev: Event) => {
        const msg = (ev as MessageEvent).data;
        if (!msg || typeof msg !== 'object') return;
        if (msg.tipo === 'hidefall:evento_captura' && msg.evento) {
            juizOnisciente?.registrarEventoEnergia('captura');
            if (hudJuiz && juizOnisciente && motorPartida) {
                hudJuiz.mostrarRankingVivo(
                    juizOnisciente.obterRankingFugitivosOrdenado(motorPartida.obterTodos())
                );
            }
            onEventoCaptura?.(msg.evento);
        } else if (msg.tipo === 'hidefall:checkpoint_partida' && msg.checkpoint) {
            onCheckpointPartida?.(msg.checkpoint);
        } else if (msg.tipo === 'hidefall:fim_partida' && msg.resultado) {
            try {
                const res = msg.resultado;
                if (juizOnisciente && Array.isArray(res.results)) {
                    for (const item of res.results) {
                        const resumo = juizOnisciente.obterResumoMedalhas(item.userId);
                        if (resumo) {
                            item.medals = { ...resumo.medalhas };
                            item.meritPoints = resumo.pontosMerito;
                        }
                    }
                }
                const fugitivosOrdenados = juizOnisciente
                    ? juizOnisciente.obterRankingFugitivosOrdenado(motorPartida?.obterTodos?.() || [])
                    : [];
                const liderRodada = fugitivosOrdenados[0];
                if (liderRodada) {
                    sessionLeaderService.registrarVencedorRodada(
                        servidorParam,
                        liderRodada.id,
                        liderRodada.nome
                    );
                }
                const localRes = Array.isArray(res.results)
                    ? res.results.find((r: any) => r.userId === 'voce')
                    : null;
                if (localRes) {
                    const posFug = fugitivosOrdenados.findIndex((p) => p.id === 'voce');
                    const resumoLocal = juizOnisciente?.obterResumoMedalhas('voce');
                    const histAtual = sessionLeaderService.obterHistoricoIndividual(servidorParam, 'voce');
                    sessionLeaderService.registrarRodadaIndividual(
                        servidorParam,
                        {
                            matchId: res.matchId || `match_${Date.now()}`,
                            roundNumber: histAtual.rounds.length + 1,
                            role: localRes.role === 'cacador' ? 'cacador' : 'fugitivo',
                            rankPosition: posFug >= 0 ? posFug + 1 : null,
                            capturesCount: Number(localRes.capturesCount || 0),
                            secondsSpotted: Number(localRes.secondsSpotted || 0),
                            medals: resumoLocal ? { ...resumoLocal.medalhas } : {},
                            finishedAt: new Date().toISOString(),
                        },
                        'voce'
                    );
                }
            } catch {
                // Não bloqueia tela de resultado caso localStorage falhe
            }
            onFimPartida?.(msg.resultado);
        }
    });

    notificarProgresso(74, 'Preparando poderes, bots e iluminação…');
    multiplayerTeste = criarTesteMultiplayer(
        scene,
        floorHeight,
        clipesLia,
        coresJogador,
        sombras,
        buildingData,
        escuridao,
        {
            modoCidade: modoCena === 'cidade',
            papelJogador: papelParam,
            motorPartida,
            sistemaPoderes,
            spawnsBots: spawnsPolarizados ? spawnsPolarizados.bots : null,
            onBotTocarTorre: () => {
                const ang = Math.random() * Math.PI * 2;
                const dest = encontrarPontoNaRua(spawnX + Math.cos(ang) * 28, spawnZ + Math.sin(ang) * 28);
                const prox = encontrarPontoNaRua(dest.x > 0 ? -18 : 18, dest.z > 0 ? -18 : 18);
                torreSalve.posicionar(prox.x, prox.y, prox.z);
                const torreBot = torresBots[indiceTorreRespawnBot % torresBots.length];
                indiceTorreRespawnBot++;
                torreBot?.ativar({
                    tipo: 'salve',
                    posicao: dest,
                    duracaoSegundos: 3.2,
                });
                audioEngine.tocarTravessiaPortal3D(dest, 0.65);
                audioEngine.tocarPulsoPortal3D(dest, 3.0, 0.9);
                return dest;
            },
        }
    );
    (window as any).__hidefallBots = multiplayerTeste;

    const endMatchBtn = document.getElementById('endMatchBtn');
    on(endMatchBtn, 'click', () => {
        motorPartida?.encerrar('host_ended');
    });

    const toggleBotsBtn = document.getElementById('toggleBotsBtn') as HTMLButtonElement | null;
    on(toggleBotsBtn, 'click', async () => {
        if (!toggleBotsBtn) return;
        if (toggleBotsBtn.getAttribute('aria-pressed') === 'true') {
            multiplayerTeste.desativar();
            toggleBotsBtn.setAttribute('aria-pressed', 'false');
            toggleBotsBtn.textContent = 'Bots: 0';
            return;
        }
        toggleBotsBtn.disabled = true;
        toggleBotsBtn.textContent = 'Carregando bots…';
        try {
            await multiplayerTeste.ativar();
            toggleBotsBtn.setAttribute('aria-pressed', 'true');
            toggleBotsBtn.textContent = 'Bots: 3';
        } catch (erro) {
            console.error(erro);
            toggleBotsBtn.textContent = 'Tentar bots de novo';
        } finally {
            toggleBotsBtn.disabled = false;
        }
    });

    if (emPartida && modoCena === 'cidade') {
        try {
            await multiplayerTeste.ativar();
            if (toggleBotsBtn) {
                toggleBotsBtn.setAttribute('aria-pressed', 'true');
                toggleBotsBtn.textContent = 'Bots: 3';
            }
        } catch (erro) {
            console.error(erro);
        }
    }

    if (signal.aborted) {
        multiplayerTeste?.desativar?.();
        engine.dispose();
        limparDomDinamicoJogo();
        return noopInstancia;
    }

    // ============================================================================
    // 4. CÂMERA CINEMATOGRÁFICA UE5, ATMOSFERA, VENTO, PÓS-PROCESSO, NPC E CONTROLES
    // ============================================================================
    const camera = new BABYLON.FreeCamera('SpringArmCam', new BABYLON.Vector3(0, 3, -10), scene);
    const atmosfera = criarSistemaAtmosfera(scene, {
        dirLight, hemiLight, camera,
        diametroCeu: modoCena === 'cidade' ? 640 : 240,
        noiteUrbana: modoCena === 'cidade',
    });
    const vento = criarSistemaVento();
    camera.minZ = 0.15;

    const enquadramentoPadrao = { lenteMm: 25, inclinacaoGraus: 17, distancia: 6.5 };
    const radianos = (graus: number) => (graus * Math.PI) / 180;
    const calcularFov = (lenteMm: number) => 2 * Math.atan(24 / (2 * lenteMm));
    camera.fov = calcularFov(enquadramentoPadrao.lenteMm);

    const camConfig = {
        targetYaw: 0,
        targetPitch: radianos(enquadramentoPadrao.inclinacaoGraus),
        yaw: 0,
        pitch: radianos(enquadramentoPadrao.inclinacaoGraus),
        rotSmoothSpeed: 8.0,
        blurStrengthMultiplier: 1.3,
        filterMode: 1,
        chromaStrengthMultiplier: 0.6,
        currentBlurVelX: 0,
        currentBlurVelY: 0,
        whipPanFocusLoss: 0,
        breathTimer: 0,
        soundScreenUV: new BABYLON.Vector2(-1, -1),
        soundDistortRadius: 0.0,
        soundDistortPower: 0.0,
        desiredDistance: enquadramentoPadrao.distancia,
        currentDistance: enquadramentoPadrao.distancia,
        followSmoothSpeed: 6.5,
        curveAutoAlignStrength: 2.2,
        springRayEnabled: true,
        collisionMargin: 0.45,
        smoothTarget: new BABYLON.Vector3(spawnX, floorHeight(spawnX, spawnZ) + 1.65, spawnZ),
        lookAheadOffset: new BABYLON.Vector3(0, 0, 0),
    };

    const posProcesso = criarPosProcessoUE5({
        BABYLON,
        engine,
        scene,
        camera,
        playerRoot,
        camConfig,
        clima,
        atmosfera,
        escuridao,
    });

    const npcCtrl = criarSistemaNpcEAudicao({
        BABYLON,
        engine,
        scene,
        camera,
        playerRoot,
        camConfig,
        buildingData,
        cameraObstacleMeshes,
        shortestAngleDiff,
    });

    const playerState = {
        heading: 0,
        walkSpeed: 2.6,
        runSpeed: 4.1,
        isRunningMode: false,
        moveSpeed: 2.6,
        currentSpeed: 0,
        velocityX: 0,
        velocityZ: 0,
        velocityY: 0,
        isGrounded: true,
        walkCycle: 0,
        turnRate: 0,
    };

    const seguimento = criarSeguimento(camConfig, shortestAngleDiff);
    const salto = criarSalto(playerState, playerRoot.position, floorHeight, criarImpulso(scene));
    const particulasSolo = criarParticulasSolo(scene);

    const controles = criarControlesEntrada({
        canvas,
        camConfig,
        playerState,
        seguimento,
        lerAnalogico,
        salto,
        alturaSegundoPuloPadrao,
        podePular: () => !motorPartida?.estaNoLimboLocal?.() && !sistemaEstamina.estado.bloqueiaMovimento,
    });

    // ============================================================================
    // 5. PAINÉIS INTERATIVOS E CACHE (`lia_camera_settings_v1`)
    // ============================================================================
    const painelCtrl = criarPainelECache({
        scene,
        camera,
        hemiLight,
        dirLight,
        playerRoot,
        playerState,
        camConfig,
        enquadramentoPadrao,
        radianos,
        calcularFov,
        salto,
        seguimento,
        corrida,
        configurarCorrida,
        clima,
        escuridao,
        atmosfera,
        vento,
        sombras,
        definirSombras,
        renovarNuvens,
        npcCtrl,
        posProcesso,
        controles,
        QUALITY_MODES,
        getQualityModeIdx: () => qualityModeIdx,
        getIsHighQuality: () => isHighQuality,
        applyGraphicsQuality,
    });
    painelCtrlRef = painelCtrl;
    const { bolhaSecundaria } = painelCtrl;

    let settingsAtuais: GameSettingsJson = loadGameSettings();

    function aplicarSettingsNoMotor(cfg: GameSettingsJson) {
        settingsAtuais = cfg;
        // 1. Corrida & movimento (Fonte Única — bots e clones leem de playerState.runSpeed!)
        playerState.runSpeed = cfg.corrida.velocidade;
        if (playerState.isRunningMode) playerState.moveSpeed = playerState.runSpeed;
        if (corrida) {
            corrida.velocidade = cfg.corrida.velocidade;
            corrida.ritmo = cfg.corrida.ritmo;
            corrida.inclinacao = cfg.corrida.inclinacao;
            corrida.bracos = cfg.corrida.bracos;
        }
        if (typeof salto?.definirAlturaSegundoPulo === 'function') {
            salto.definirAlturaSegundoPulo(cfg.movimento.alturaSegundoPulo);
        } else if (salto) {
            salto.alturaSegundoPulo = cfg.movimento.alturaSegundoPulo;
        }

        // 2. Câmera & pós-processamento
        camera.fov = calcularFov(cfg.camera.focalLengthMm);
        camera.minZ = cfg.camera.minZ;
        camConfig.desiredDistance = cfg.camera.desiredDistance;
        camConfig.rotSmoothSpeed = cfg.camera.rotSmoothSpeed;
        camConfig.followSmoothSpeed = cfg.camera.followSmoothSpeed;
        camConfig.curveAutoAlignStrength = cfg.camera.curveAutoAlignStrength;
        camConfig.springRayEnabled = cfg.camera.springRayEnabled;
        camConfig.collisionMargin = cfg.camera.collisionMargin;
        camConfig.blurStrengthMultiplier = cfg.camera.blurStrengthMultiplier;
        camConfig.chromaStrengthMultiplier = cfg.camera.chromaStrengthMultiplier;
        camConfig.filterMode = cfg.camera.filterMode;

        // 3. Qualidade gráfica, sombras & motion blur
        applyGraphicsQuality(cfg.graphics.qualityMode);
        definirSombras(cfg.graphics.sombrasDiurnas);
        (bolhaSecundaria as any).sombrasPersonagens = cfg.graphics.sombrasPersonagens ?? true;
        posProcesso.setMotionBlurAtivo(cfg.graphics.motionBlurAtivo);

        // 4. Clima, escuridão, atmosfera (porDoSol) & vento
        clima.setLensFlare(cfg.clima.lensFlareAtivo);
        clima.setIntensidadeNoite(cfg.clima.intensidadeNoite);
        clima.setDessaturacaoNoite(cfg.clima.dessaturacaoNoite);
        clima.setModo(emPartida ? 'dia' : cfg.clima.modo);

        escuridao.setAtivo(cfg.escuridao.ativo);
        escuridao.setForca(cfg.escuridao.forca);
        escuridao.setAlcance(cfg.escuridao.alcance);

        atmosfera.estado.preset = cfg.atmosfera.preset;
        atmosfera.estado.ativo = cfg.atmosfera.ativo;
        atmosfera.estado.nevoaAtiva = cfg.atmosfera.nevoaAtiva;
        atmosfera.estado.nevoaForca = cfg.atmosfera.nevoaForca;
        atmosfera.estado.densidadeManual = cfg.atmosfera.densidadeManual;
        atmosfera.estado.gradingAtivo = cfg.atmosfera.gradingAtivo;
        atmosfera.estado.gradingForca = cfg.atmosfera.gradingForca;
        atmosfera.estado.poeiraAtiva = cfg.atmosfera.poeiraAtiva;
        atmosfera.estado.poeiraForca = cfg.atmosfera.poeiraForca;
        atmosfera.estado.luzDouradaAtiva = cfg.atmosfera.luzDouradaAtiva;
        atmosfera.estado.solQuenteForca = cfg.atmosfera.solQuenteForca;
        atmosfera.estado.reflexoVidroForca = cfg.atmosfera.reflexoVidroForca;
        atmosfera.estado.corReflexoVidro = cfg.atmosfera.corReflexoVidro;
        atmosfera.estado.brilhoRuaForca = cfg.atmosfera.brilhoRuaForca;
        atmosfera.estado.godRaysAtivo = cfg.atmosfera.godRaysAtivo;
        atmosfera.estado.godRaysForca = cfg.atmosfera.godRaysForca;
        atmosfera.estado.godRaysAlcance = cfg.atmosfera.godRaysAlcance;
        atmosfera.estado.godRaysDensidade = cfg.atmosfera.godRaysDensidade;
        atmosfera.estado.godRaysQualidade = cfg.atmosfera.godRaysQualidade;
        atmosfera.sincronizarPaleta();

        vento.estado.ativo = cfg.vento.ativo;
        vento.estado.forca = cfg.vento.forca;

        audioEngine.definirSomAtivo(cfg.audio?.efeitosSonoros ?? true);

        painelCtrl.atualizarUIClima();
        painelCtrl.atualizarUIAtmosfera();
    }

    // Aplica o padrão oficial do HIDEFALL (ou preferências salvas do jogador) imediatamente!
    aplicarSettingsNoMotor(settingsAtuais);
    if (modoCena === 'cidade') {
        void audioEngine.precarregar();
    }

    // ============================================================================
    // 6. LOOP FÍSICO E MATEMÁTICA DE CÂMERA (EASE-OUT + SPRING-ARM + UE5 BLUR)
    // ============================================================================
    const springRayBadge = document.getElementById('springRayBadge');
    const motionBlurBadge = document.getElementById('motionBlurBadge');
    const camLensSliderEl = document.getElementById('camLensSlider') as HTMLInputElement | null;
    const alleyDarknessBadgeEl = document.getElementById('alleyDarknessBadge');
    const idealPivotTmp = new BABYLON.Vector3();
    const offsetDirTmp = new BABYLON.Vector3();
    const ouvintePosTmp = { x: 0, y: 0, z: 0 };
    const velocidadesPadraoTmp = {
        walkSpeed: 0,
        runSpeed: 0,
        exhaustedSpeed: 0,
        fatorCansaco: 0.80,
        adrenalinaMult: 1.4,
        supervelocidadeMult: 1.18,
        supervelocidadeEscalaMundo: 0.20,
    };

    const relogioSimulacao = criarRelogioSimulacao();
    const posicaoAnterior = playerRoot.position.clone();
    const posicaoSimulada = playerRoot.position.clone();
    const posicaoApresentada = playerRoot.position.clone();
    let reiniciarDeltaDoQuadro = false;
    let moveXApresentado = 0;
    let moveYApresentado = 0;
    let velocidadeAnimacao = 0;
    let freandoApresentacao = true;
    let contextualApresentado: any = null;
    let locomocaoApresentada: any = null;

    function simularPasso(dt: number, ehNoite: boolean, dtMundo: number, camYawAtual: number) {
        posicaoAnterior.copyFrom(playerRoot.position);
        const { joyInput, lookInput, keyState, setPlayerSprintingState } = controles;

        // Entrada combinada (Joystick Touch ou WASD/Setas no PC)
        const horizontal = Number(!!(keyState.KeyD || keyState.ArrowRight)) - Number(!!(keyState.KeyA || keyState.ArrowLeft));
        const vertical = Number(!!(keyState.KeyW || keyState.ArrowUp)) - Number(!!(keyState.KeyS || keyState.ArrowDown));
        const usandoTeclado = horizontal !== 0 || vertical !== 0;
        const noLimboLocal = Boolean(motorPartida?.estaNoLimboLocal?.());
        const descansoForcadoLocal = Boolean(sistemaEstamina.estado.bloqueiaMovimento);
        const bloqueadoMover = noLimboLocal || descansoForcadoLocal;
        const moveX = bloqueadoMover ? 0 : usandoTeclado ? horizontal : joyInput.x;
        const moveY = bloqueadoMover ? 0 : usandoTeclado ? vertical : joyInput.y;
        const inputMag = Math.min(1.0, Math.hypot(moveX, moveY));
        const movendo = inputMag > 0;
        const querCorrer = usandoTeclado ? Boolean(keyState.ShiftLeft || keyState.ShiftRight) : joyInput.correndo;
        const estadoEstamina = sistemaEstamina.atualizar(dt, {
            tentandoCorrer: querCorrer,
            movendo,
        });
        const podeCorrerAgora = querCorrer && !estadoEstamina.recuperandoFolego && !estadoEstamina.bloqueiaMovimento;
        setPlayerSprintingState(podeCorrerAgora);

        const onSteps = floorHeight.nearSteps(playerRoot.position.x, playerRoot.position.z);
        const targetHeading = seguimento.direcao(moveX, moveY);
        const multEstamina = estadoEstamina.bloqueiaMovimento
            ? 0
            : playerState.isRunningMode
              ? estadoEstamina.multiplicadorVelocidade
              : 1;
        const multPoder = sistemaPoderes?.estado.multiplicadorVelocidade ?? 1;
        const desiredSpeed = playerState.moveSpeed * multEstamina * multPoder * inputMag;
        const targetSpeed = onSteps && !playerState.isRunningMode ? Math.min(1.65, desiredSpeed) : desiredSpeed;
        const estadoLoco = locomocaoAvancada.atualizar(dt, {
            grounded: playerState.isGrounded,
            rolling: salto.roll !== null,
            movendo,
            velX: playerState.velocityX,
            velZ: playerState.velocityZ,
            heading: playerState.heading,
            targetHeading,
            targetSpeed,
            onSteps,
            camYaw: camYawAtual,
            cameraMovendoManual: Boolean(lookInput.active),
            temContextual: ultimoContextualAtivo,
        });

        if (salto.roll !== null) {
            playerState.turnRate = 0;
            salto.avancarRolamento(dt, targetSpeed);
            if (salto.roll > 0.72 && movendo) {
                playerState.heading += shortestAngleDiff(playerState.heading, targetHeading) * -Math.expm1(-dt * 7);
            }
            playerState.velocityX = Math.sin(playerState.heading) * playerState.currentSpeed;
            playerState.velocityZ = Math.cos(playerState.heading) * playerState.currentSpeed;
        } else if (!playerState.isGrounded) {
            if (movendo) {
                const desired = Math.max(playerState.currentSpeed, playerState.moveSpeed) * inputMag;
                const dx = Math.sin(targetHeading) * desired - playerState.velocityX;
                const dz = Math.cos(targetHeading) * desired - playerState.velocityZ;
                const fraction = Math.min(1, (3 * dt) / Math.max(0.001, Math.hypot(dx, dz)));
                playerState.velocityX += dx * fraction;
                playerState.velocityZ += dz * fraction;
            }
            playerState.currentSpeed = Math.hypot(playerState.velocityX, playerState.velocityZ);
            if (playerState.currentSpeed > 0.08) {
                const direction = Math.atan2(playerState.velocityX, playerState.velocityZ);
                playerState.heading += shortestAngleDiff(playerState.heading, direction) * Math.min(1, dt * 10.5);
            }
        } else if (estadoLoco.movimento) {
            playerState.velocityX = estadoLoco.movimento.velX;
            playerState.velocityZ = estadoLoco.movimento.velZ;
            playerState.currentSpeed = estadoLoco.movimento.speed;
            playerState.heading = estadoLoco.movimento.heading;
            playerState.turnRate = estadoLoco.movimento.turnRate;
        }

        let nextX = playerRoot.position.x + playerState.velocityX * dt;
        let nextZ = playerRoot.position.z + playerState.velocityZ * dt;

        if (limitesMundo.tipo === 'retangulo') {
            nextX = BABYLON.Scalar.Clamp(nextX, -limitesMundo.xMax, limitesMundo.xMax);
            nextZ = BABYLON.Scalar.Clamp(nextZ, limitesMundo.zMin ?? -limitesMundo.zMax, limitesMundo.zMax);
        } else {
            const proposedRadius = Math.hypot(nextX, nextZ);
            if (proposedRadius > limitesMundo.raio) {
                nextX *= limitesMundo.raio / proposedRadius;
                nextZ *= limitesMundo.raio / proposedRadius;
            }
        }

        const playerRadius = 0.28;
        let bloqueouX = false;
        let bloqueouZ = false;
        for (let i = 0; i < buildingData.length; i++) {
            const b = buildingData[i];
            const topo = (b.baseY || 0) + b.height;
            if (playerRoot.position.y >= topo - 0.14) continue;
            const halfW = b.w * 0.5 + playerRadius;
            const halfD = b.d * 0.5 + playerRadius;
            const dx = nextX - b.x;
            const dz = nextZ - b.z;
            if (Math.abs(dx) >= halfW || Math.abs(dz) >= halfD) continue;

            const penX = halfW - Math.abs(dx);
            const penZ = halfD - Math.abs(dz);
            if (penX < penZ) {
                const ladoX = Math.sign(playerRoot.position.x - b.x) || Math.sign(dx) || 1;
                nextX = b.x + ladoX * halfW;
                bloqueouX = true;
            } else {
                const ladoZ = Math.sign(playerRoot.position.z - b.z) || Math.sign(dz) || 1;
                nextZ = b.z + ladoZ * halfD;
                bloqueouZ = true;
            }
        }

        if (dt > 0) {
            if (bloqueouX) playerState.velocityX = 0;
            else playerState.velocityX = (nextX - playerRoot.position.x) / dt;
            if (bloqueouZ) playerState.velocityZ = 0;
            else playerState.velocityZ = (nextZ - playerRoot.position.z) / dt;
            if ((bloqueouX || bloqueouZ) && !movendo && playerState.isGrounded) {
                const atritoParede = Math.exp(-dt * 24);
                playerState.velocityX *= atritoParede;
                playerState.velocityZ *= atritoParede;
            }
        }

        const actualSpeed = Math.hypot(playerState.velocityX, playerState.velocityZ);
        playerRoot.position.x = nextX;
        playerRoot.position.z = nextZ;

        const contextualAtivo = animacoesContextuais.atualizar(
            dt,
            playerRoot.position,
            actualSpeed,
            playerState.isGrounded,
            salto.roll !== null || movendo
        );
        ultimoContextualAtivo = Boolean(contextualAtivo);
        let velAnimacao = actualSpeed;
        let freandoAnimacao = !movendo || actualSpeed < 0.02;

        if (contextualAtivo && !movendo) {
            const diffHeading = shortestAngleDiff(playerState.heading, contextualAtivo.headingAlvo);
            playerState.heading += diffHeading * (1 - Math.exp(-dt * 9.5));
            if (contextualAtivo.tipo === 'aproximandoArvore' && contextualAtivo.distAlvo > 0.01) {
                const passoMax = Math.min(contextualAtivo.distAlvo, contextualAtivo.velocidadeCaminhada * dt);
                const candX = playerRoot.position.x + Math.sin(contextualAtivo.headingAlvo) * passoMax;
                const candZ = playerRoot.position.z + Math.cos(contextualAtivo.headingAlvo) * passoMax;
                let bloqueado = false;
                for (let i = 0; i < buildingData.length; i++) {
                    const b = buildingData[i];
                    const topoObstaculo = (b.baseY || 0) + b.height;
                    if (playerRoot.position.y >= topoObstaculo - 0.12) continue;
                    if (Math.abs(candX - b.x) < b.w * 0.5 + playerRadius && Math.abs(candZ - b.z) < b.d * 0.5 + playerRadius) {
                        bloqueado = true;
                        break;
                    }
                }
                if (!bloqueado && dt > 0) {
                    playerRoot.position.x = candX;
                    playerRoot.position.z = candZ;
                    velAnimacao = passoMax / dt;
                    freandoAnimacao = false;
                }
            } else if (contextualAtivo.tipo === 'pegarFolha' && contextualAtivo.recuoPasso > 0.0005) {
                const candX = playerRoot.position.x - Math.sin(contextualAtivo.headingAlvo) * contextualAtivo.recuoPasso;
                const candZ = playerRoot.position.z - Math.cos(contextualAtivo.headingAlvo) * contextualAtivo.recuoPasso;
                let bloqueado = false;
                for (let i = 0; i < buildingData.length; i++) {
                    const b = buildingData[i];
                    const topoObstaculo = (b.baseY || 0) + b.height;
                    if (playerRoot.position.y >= topoObstaculo - 0.12) continue;
                    if (Math.abs(candX - b.x) < b.w * 0.5 + playerRadius && Math.abs(candZ - b.z) < b.d * 0.5 + playerRadius) {
                        bloqueado = true;
                        break;
                    }
                }
                if (!bloqueado) {
                    playerRoot.position.x = candX;
                    playerRoot.position.z = candZ;
                }
            } else if (contextualAtivo.distFace > 0.39) {
                const passoEncosto = (contextualAtivo.distFace - 0.38) * (1 - Math.exp(-dt * 7.0));
                playerRoot.position.x -= contextualAtivo.normalX * passoEncosto;
                playerRoot.position.z -= contextualAtivo.normalZ * passoEncosto;
            }
        }
        playerRoot.rotation.y = playerState.heading;

        const surface = floorHeight(playerRoot.position.x, playerRoot.position.z);
        if (playerState.isGrounded) {
            if (playerRoot.position.y - surface > 0.22) {
                playerState.isGrounded = false;
                playerState.velocityY = 0;
            } else if (surface - playerRoot.position.y <= 0.22) {
                const moving = BABYLON.Scalar.Clamp(velAnimacao / 0.65, 0, 1);
                const guide = BABYLON.Scalar.Lerp(surface, floorHeight.guide(playerRoot.position.x, playerRoot.position.z), moving);
                playerRoot.position.y = BABYLON.Scalar.Lerp(playerRoot.position.y, guide, 1 - Math.exp(-dt * 20));
            }
        }
        salto.update(dt);


        moveXApresentado = moveX;
        moveYApresentado = moveY;
        velocidadeAnimacao = velAnimacao;
        freandoApresentacao = freandoAnimacao;
        contextualApresentado = contextualAtivo;
        locomocaoApresentada = estadoLoco;

        // Regra oficial: APENAS Fugitivos VIVOS (fora do Limbo) podem teletransportar na Torre do Salve (o Caçador passa direto!)
        if (modoCena === 'cidade' && !noLimboLocal && papelParam !== 'cacador' && torreSalve.estaAtiva()) {
            const dxT = playerRoot.position.x - torreSalve.root.position.x;
            const dzT = playerRoot.position.z - torreSalve.root.position.z;
            if (dxT * dxT + dzT * dzT < 2.25) {
                const ang = Math.random() * Math.PI * 2;
                const dest = encontrarPontoNaRua(spawnX + Math.cos(ang) * 26, spawnZ + Math.sin(ang) * 26);
                playerRoot.position.set(dest.x, dest.y, dest.z);
                torreSpawn.ativar({
                    tipo: 'salve',
                    posicao: dest,
                    duracaoSegundos: 3.2,
                });
                audioEngine.tocarTravessiaPortal(0.76);
                audioEngine.tocarPulsoPortal(3.0, 0.85);
                const prox = encontrarPontoNaRua(dest.x > 0 ? -18 : 18, dest.z > 0 ? -18 : 18);
                torreSalve.posicionar(prox.x, prox.y, prox.z);
            }
        }

        if (motorPartida) {
            motorPartida.atualizarEstadoParticipante('voce', {
                x: playerRoot.position.x,
                z: playerRoot.position.z,
                heading: playerState.heading,
                invisivel: Boolean(sistemaPoderes?.estado.ativo && sistemaPoderes?.estado.poderId === 'invisibilidade'),
                raioXAtivo: Boolean(sistemaPoderes?.estado.raioXAtivo),
            });
        }

        if (modoCena === 'cidade') {
            const pulos = Number(salto.numeroPulos || 0);
            tempoSemApoioPassos = playerState.isGrounded ? 0 : tempoSemApoioPassos + dt;
            const apoiadoOuDegrau = playerState.isGrounded || (pulos === 0 && tempoSemApoioPassos < 0.15);
            if (!noLimboLocal && apoiadoOuDegrau && actualSpeed > 0.55 && salto.roll === null) {
                const intervalo = Math.max(0.14, Math.min(0.46, 1.18 / Math.max(1.5, actualSpeed)));
                cadenciaPassosLocal += dt;
                if (cadenciaPassosLocal >= intervalo) {
                    cadenciaPassosLocal %= intervalo;
                    const pos = playerRoot.position;
                    const piso = floorHeight.surfaceType?.(pos.x, pos.z) === 'grama' ? 'grama' : 'concreto';
                    audioEngine.tocarPassoLocal(playerState.isRunningMode, piso);
                    audicaoPassos?.registrar('voce', pos, playerState.isRunningMode);
                }
            } else if (pulos > 0 || actualSpeed <= 0.35) {
                cadenciaPassosLocal = 0.2;
            }
        }

        velocidadesPadraoTmp.walkSpeed = playerState.walkSpeed;
        velocidadesPadraoTmp.runSpeed = playerState.runSpeed;
        velocidadesPadraoTmp.exhaustedSpeed = playerState.walkSpeed * 0.65;
        const superVelAtiva = Boolean(sistemaPoderes?.estado.supervelocidadeAtiva);
        multiplayerTeste.atualizar(
            dtMundo,
            playerRoot.position,
            ehNoite,
            camera,
            bolhaSecundaria,
            torreSalve.estaAtiva() ? torreSalve.root.position : null,
            {
                dtReal: dt,
                clonesAtivos: sistemaClones?.obterClonesAtivos?.() || [],
                fumaca: bombaFumaca,
                ouvirPasso: audicaoPassos?.ouvir,
                supervelocidadeAtiva: superVelAtiva,
                velocidadesPadrao: velocidadesPadraoTmp,
                portalVermelhoPos: efeitosJuiz3D?.obterPosicaoPortalVermelho() || null,
                onBotEntrarPortalVermelho: () => {
                    const evPortal = juizOnisciente?.consumirPortalVermelho();
                    if (!evPortal) return null;
                    const yDest = floorHeight(evPortal.destinoCacador.x, evPortal.destinoCacador.z);
                    audioEngine.tocarPulsoPortal3D(
                        { x: evPortal.destinoCacador.x, y: yDest, z: evPortal.destinoCacador.z },
                        2.6,
                        0.75
                    );
                    return evPortal.destinoCacador;
                },
                onBotAtivarClones: (botOrigem: any, duracaoSeg: number) => {
                    if (sistemaClones && !sistemaClones.ativo && botOrigem?.root?.position) {
                        sistemaClones.ativar(botOrigem.root.position, botOrigem.heading || 0, duracaoSeg, {
                            papelOverride: botOrigem.papel || 'cacador',
                            ehDoJogadorLocal: false,
                            coresOverride: botOrigem.cores || botOrigem.rota?.cores || null,
                        });
                    }
                },
                onPassoBot: (posBot: { x: number; y: number; z: number }, correndoBot: boolean, id: string, papel: string) => {
                    if (papel === 'fugitivo') audicaoPassos?.registrar(id, posBot, correndoBot);
                    const dxB = posBot.x - playerRoot.position.x;
                    const dzB = posBot.z - playerRoot.position.z;
                    if (dxB * dxB + dzB * dzB >= ALCANCE_PASSO_3D ** 2) return;
                    const supBot = floorHeight.surfaceType?.(posBot.x, posBot.z) === 'grama' ? 'grama' : 'concreto';
                    audioEngine.tocarPasso3D(posBot, correndoBot, supBot);
                },
            }
        );
        sistemaClones?.atualizar(dtMundo, playerRoot.position, ehNoite, velocidadesPadraoTmp);

        if (motorPartida && !motorPartida.encerrada) {
            motorPartida.atualizar(dt);
            juizOnisciente?.atualizar(dt, motorPartida.obterTodos());
            if (efeitosJuiz3D) {
                const posPortal = efeitosJuiz3D.obterPosicaoPortalVermelho();
                if (posPortal && papelParam === 'cacador') {
                    const dxP = playerRoot.position.x - posPortal.x;
                    const dzP = playerRoot.position.z - posPortal.z;
                    if (dxP * dxP + dzP * dzP <= 1.45 * 1.45) {
                        const evPortal = juizOnisciente?.consumirPortalVermelho();
                        if (evPortal) {
                            const yDest = floorHeight(evPortal.destinoCacador.x, evPortal.destinoCacador.z);
                            playerRoot.position.set(evPortal.destinoCacador.x, yDest, evPortal.destinoCacador.z);
                            audioEngine.tocarSfx('portal-travessia', 0.62);
                        }
                    }
                }
            }
        }


        // Renascimentos e portais devem aparecer de imediato, sem interpolar através da cidade.
        if (BABYLON.Vector3.DistanceSquared(posicaoAnterior, playerRoot.position) > 1) {
            posicaoAnterior.copyFrom(playerRoot.position);
        }
        posicaoSimulada.copyFrom(playerRoot.position);
    }

    scene.onBeforeRenderObservable.add(() => {
        const deltaQuadro = reiniciarDeltaDoQuadro ? 0 : engine.getDeltaTime() * 0.001;
        reiniciarDeltaDoQuadro = false;
        const dt = Math.min(deltaQuadro, 0.05);
        const nowSec = performance.now() * 0.001;
        const ehNoite = clima.modo === 'noite';
        const controleManual = seguimento.temControleManual(nowSec, controles.lookInput.active);
        camera.getDirectionToRef(BABYLON.Vector3.Forward(), camForwardLoco);
        const camYawAtual = Math.atan2(camForwardLoco.x, camForwardLoco.z);

        // Os prazos absolutos são avaliados no começo do quadro para valer em todos os passos.
        cronometroCiclo?.atualizar(dt);
        sistemaPoderes?.atualizarDuracaoPoder();
        const dtMundo = dt * (sistemaPoderes?.estado.escalaTempoMundo ?? 1);
        const estadoVento = vento.atualizar(dtMundo);
        bolhaSecundaria.raioXAtivo = Boolean(sistemaPoderes?.estado.raioXAtivo);
        if (emPartida && cronometroCiclo && cronometroCiclo.estado.ciclosCompletos >= 1 && !motorPartida?.encerrada) {
            motorPartida?.encerrar('time_up');
        }

        bombaFumaca?.atualizar(dt, estadoVento, camera.position, obterPersonagensNaFumaca);
        if (!posicaoSimulada.equals(playerRoot.position)) {
            posicaoAnterior.copyFrom(playerRoot.position);
            posicaoSimulada.copyFrom(playerRoot.position);
        }
        const alfa = relogioSimulacao.avancar(deltaQuadro, passo => {
            const escalaMundo = sistemaPoderes?.estado.escalaTempoMundo ?? 1;
            simularPasso(passo, ehNoite, passo * escalaMundo, camYawAtual);
        });
        BABYLON.Vector3.LerpToRef(posicaoAnterior, posicaoSimulada, alfa, posicaoApresentada);

        const visualX = posicaoApresentada.x - playerRoot.position.x;
        const visualZ = posicaoApresentada.z - playerRoot.position.z;
        const cosHeading = Math.cos(playerState.heading);
        const sinHeading = Math.sin(playerState.heading);
        playerVisual.position.set(
            cosHeading * visualX - sinHeading * visualZ,
            posicaoApresentada.y - playerRoot.position.y,
            sinHeading * visualX + cosHeading * visualZ
        );

        const moveX = moveXApresentado;
        const moveY = moveYApresentado;
        const noLimboLocal = Boolean(motorPartida?.estaNoLimboLocal?.());
        const movendo = Math.hypot(moveX, moveY) > 0 && !noLimboLocal;
        const actualSpeed = noLimboLocal ? 0 : Math.hypot(playerState.velocityX, playerState.velocityZ);
        const estadoEstamina = sistemaEstamina.estado;
        const velAnimacao = noLimboLocal ? 0 : velocidadeAnimacao;
        const freandoAnimacao = freandoApresentacao;
        const contextualAtivo = contextualApresentado;
        const estadoLoco = locomocaoApresentada;
        const superVelAtiva = Boolean(sistemaPoderes?.estado.supervelocidadeAtiva);

        // Animação procedural dos braços, pernas, inclinação e cabelo em camadas (quem ativou Supervelocidade roda em dt normal!)
        const speedRatio = velAnimacao / playerState.moveSpeed;
        poseLia(
            dt,
            velAnimacao,
            playerState.isGrounded,
            BABYLON.Scalar.Clamp((velAnimacao - playerState.walkSpeed) / (playerState.runSpeed - playerState.walkSpeed), 0, 1),
            salto.roll,
            freandoAnimacao,
            salto.numeroPulos,
            {
                contextual: contextualAtivo,
                locomocao: contextualAtivo ? null : estadoLoco,
                velocityY: playerState.velocityY,
                vento: estadoVento,
            }
        );

        // Pose rápida de puxar o fôlego (inclina levemente para frente respirando fundo; cancela na hora ao andar!)
        const alvoFolegoX = estadoEstamina.puxandoFolegoAnim ? 0.34 + Math.sin(nowSec * 7.5) * 0.055 : 0;
        playerVisual.rotation.x = BABYLON.Scalar.Lerp(playerVisual.rotation.x, alvoFolegoX, Math.min(1, dt * 10));

        // Mundo 3D desacelera 3x (dtMundo) durante Supervelocidade enquanto jogador e relógio oficial seguem em tempo real!
        postes.atualizar(playerRoot.position, ehNoite);
        const intensidadeNoite = clima.estado.intensidadeNoite;
        atmosfera.atualizar(dtMundo, playerRoot.position, ehNoite, estadoVento, intensidadeNoite);
        atualizarHorizonte?.(ehNoite, intensidadeNoite);
        torreSpawn.atualizar(dtMundo);
        torreSalve.atualizar(dtMundo);
        fumacaCaptura.atualizar(dtMundo);
        for (let i = 0; i < torresBots.length; i++) torresBots[i].atualizar(dtMundo);

        atualizarPenumbra?.(playerRoot.position);
        atualizarArvores?.(
            dtMundo,
            playerRoot.position,
            playerState.velocityX,
            playerState.velocityZ,
            !playerState.isGrounded,
            floorHeight,
            estadoVento,
            bolhaSecundaria
        );

        const tipoPisoJogador = floorHeight.surfaceType
            ? floorHeight.surfaceType(playerRoot.position.x, playerRoot.position.z)
            : 'concreto';
        if (!noLimboLocal) {
            particulasSolo.atualizarPersonagem(
                'player',
                dt,
                playerRoot.position,
                playerState.velocityX,
                playerState.velocityZ,
                playerState.isGrounded,
                playerState.isRunningMode,
                salto.roll !== null,
                tipoPisoJogador
            );
        }
        particulasSolo.atualizar(dtMundo);

        if (sistemaPoderes) {
            sistemaPoderes.atualizar(dtMundo, playerRoot.position, { atualizarDuracao: false });
            bolhaSecundaria.raioXAtivo = Boolean(sistemaPoderes.estado.raioXAtivo);
        }
        if (npcCtrl.isEnabled()) npcCtrl.atualizar(dtMundo, nowSec);

        // Efeito visual "Flash" (Supervelocidade): distorção radial forte no shader + abertura cinematográfica do FOV!
        const alvoFlash = superVelAtiva ? 0.55 + Math.min(0.45, (actualSpeed / Math.max(1, playerState.runSpeed)) * 0.45) : 0;
        (camConfig as any).superSpeedFactor = BABYLON.Scalar.Lerp((camConfig as any).superSpeedFactor || 0, alvoFlash, Math.min(1, dt * 8));
        const lenteBaseMm = Number(camLensSliderEl?.value || enquadramentoPadrao.lenteMm);
        const fovAlvoFlash = calcularFov(lenteBaseMm) + ((camConfig as any).superSpeedFactor || 0) * 0.25;
        if (superVelAtiva || Math.abs(camera.fov - fovAlvoFlash) > 0.002) {
            camera.fov = BABYLON.Scalar.Lerp(camera.fov, fovAlvoFlash, Math.min(1, dt * 8));
        }

        if (efeitosJuiz3D) {
            efeitosJuiz3D.atualizar(dt);
        }

        sombras.atualizar(playerRoot.position, ehNoite);
        if (modoCena === 'cidade') {
            ouvintePosTmp.x = playerRoot.position.x;
            ouvintePosTmp.y = playerRoot.position.y + 1.5;
            ouvintePosTmp.z = playerRoot.position.z;
            audioEngine.atualizarOuvinte3D(ouvintePosTmp, camForwardLoco);
            audioEngine.atualizarPortal3D(
                torreSalve.estaAtiva(),
                torreSalve.estaAtiva() ? torreSalve.root.position : null
            );

            const supLocal: 'concreto' | 'grama' = tipoPisoJogador === 'grama' ? 'grama' : 'concreto';

            // Som cinematográfico de Pulo (1º / 2º pulo) e Aterrissagem
            const pulosAgora = Number(salto.numeroPulos || 0);
            const pulosAntes = Number((playerState as any)._ultimosPulos || 0);
            const estavaNoAr = Boolean((playerState as any)._estavaNoAr);
            const tempoNoAr = playerState.isGrounded ? 0 : ((playerState as any)._tempoNoAr || 0) + dt;
            if (!noLimboLocal) {
                if (pulosAgora > pulosAntes) {
                    audioEngine.tocarPulo(pulosAgora >= 2 ? 2 : 1);
                } else if (estavaNoAr && playerState.isGrounded && ((playerState as any)._tempoNoAr || 0) > 0.16) {
                    // Só toca impacto de aterrissagem após pulo real (> 160ms no ar), não ao descer o degrau da calçada!
                    audioEngine.tocarAterrissagem(supLocal);
                }
            }
            (playerState as any)._ultimosPulos = pulosAgora;
            (playerState as any)._estavaNoAr = !playerState.isGrounded;
            (playerState as any)._tempoNoAr = tempoNoAr;

            // Relógio cinemático de urgência: toca só quando sendo visto e com vida < 60% (últimos ~5-6s)
            const euPartida = motorPartida?.obterParticipante?.('voce');
            const alertaContagem = Boolean(
                euPartida &&
                    !euPartida.capturado &&
                    euPartida.papel === 'fugitivo' &&
                    euPartida.sendoVisto &&
                    euPartida.vida < 60 &&
                    euPartida.vida > 0
            );
            const urgencia = alertaContagem ? Math.max(0, Math.min(1, (60 - euPartida.vida) / 60)) : 0;
            audioEngine.atualizarContagemVida(alertaContagem, urgencia);

            // Brilho vermelho (sendo visto), verde (regenerando) e escuro (limbo) direto no shader WebGL (0% custo DOM!)
            let alvoVigForca = 0;
            if (euPartida && euPartida.papel === 'fugitivo') {
                if (euPartida.capturado) {
                    (camConfig as any).hudVignetteColor = [0.04, 0.06, 0.13];
                    alvoVigForca = 0.68;
                } else if (euPartida.sendoVisto) {
                    (camConfig as any).hudVignetteColor = [0.94, 0.24, 0.24];
                    const pulso = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(nowSec * 7.4));
                    alvoVigForca = 0.58 * pulso;
                } else if (euPartida.regenerando) {
                    (camConfig as any).hudVignetteColor = [0.20, 0.83, 0.60];
                    alvoVigForca = 0.36;
                }
            }
            (camConfig as any).hudVignetteStrength = BABYLON.Scalar.Lerp(
                (camConfig as any).hudVignetteStrength || 0,
                alvoVigForca,
                Math.min(1, dt * 8.5)
            );
        }
        if (atualizarEscuridaoLia) {
            const nivelEscuro = atualizarEscuridaoLia(dt, playerRoot.position, ehNoite);
            if (alleyDarknessBadgeEl) {
                const pct = `${Math.round(nivelEscuro * 100)}%`;
                if (alleyDarknessBadgeEl.textContent !== pct) alleyDarknessBadgeEl.textContent = pct;
            }
        }

        // ============================================================================
        // 6.3 ATUALIZAÇÃO DA CÂMERA (INÉRCIA ROTACIONAL UE5 + MOTION BLUR + SPRING-ARM)
        // ============================================================================
        seguimento.atualizar(
            dt,
            playerState.heading,
            moveX,
            moveY,
            movendo && actualSpeed > 0.15 && salto.roll === null,
            controleManual
        );
        const prevYaw = camConfig.yaw;
        const prevPitch = camConfig.pitch;

        const rotLerp = -Math.expm1(-dt * camConfig.rotSmoothSpeed);
        const yawDelta = shortestAngleDiff(camConfig.yaw, camConfig.targetYaw);
        camConfig.yaw += yawDelta * rotLerp;
        camConfig.pitch = BABYLON.Scalar.Lerp(camConfig.pitch, camConfig.targetPitch, rotLerp);

        const angVelYaw = shortestAngleDiff(prevYaw, camConfig.yaw) / Math.max(dt, 0.001);
        const angVelPitch = (camConfig.pitch - prevPitch) / Math.max(dt, 0.001);

        const rawBlurX = -angVelYaw * 0.0042 * camConfig.blurStrengthMultiplier;
        const rawBlurY = angVelPitch * 0.0035 * camConfig.blurStrengthMultiplier;

        camConfig.currentBlurVelX = BABYLON.Scalar.Lerp(
            camConfig.currentBlurVelX,
            BABYLON.Scalar.Clamp(rawBlurX, -0.065, 0.065),
            Math.min(1.0, dt * 16)
        );
        camConfig.currentBlurVelY = BABYLON.Scalar.Lerp(
            camConfig.currentBlurVelY,
            BABYLON.Scalar.Clamp(rawBlurY, -0.05, 0.05),
            Math.min(1.0, dt * 16)
        );

        const rotSpeedTotal = Math.hypot(angVelYaw, angVelPitch);
        const targetDefocus = BABYLON.Scalar.Clamp((rotSpeedTotal - 0.6) * 0.25 * camConfig.blurStrengthMultiplier, 0.0, 1.0);
        camConfig.whipPanFocusLoss = BABYLON.Scalar.Lerp(camConfig.whipPanFocusLoss, targetDefocus, Math.min(1.0, dt * 10.0));

        if (motionBlurBadge) {
            if (!posProcesso.getMotionBlurAtivo()) {
                motionBlurBadge.textContent = 'Motion Blur desligado';
            } else if (
                camConfig.whipPanFocusLoss > 0.08 ||
                Math.hypot(camConfig.currentBlurVelX, camConfig.currentBlurVelY) > 0.004
            ) {
                const pct = Math.min(
                    100,
                    Math.round((camConfig.whipPanFocusLoss * 0.7 + Math.hypot(camConfig.currentBlurVelX, camConfig.currentBlurVelY) * 12) * 100)
                );
                motionBlurBadge.textContent = `💨 Motion Blur Ativo (${pct}%)`;
                motionBlurBadge.className =
                    'text-[10px] font-medium px-2 py-0.5 rounded-full bg-fuchsia-500/25 border border-fuchsia-400/50 text-fuchsia-200';
            } else {
                motionBlurBadge.textContent = '🎬 Foco Estável';
                motionBlurBadge.className =
                    'text-[10px] font-medium px-2 py-0.5 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300';
            }
        }

        // Seguimento do personagem com Ease-Out e Look-Ahead
        const desiredLookAheadX = Math.sin(playerState.heading) * (speedRatio * 0.85);
        const desiredLookAheadZ = Math.cos(playerState.heading) * (speedRatio * 0.85);
        camConfig.lookAheadOffset.x = BABYLON.Scalar.Lerp(camConfig.lookAheadOffset.x, desiredLookAheadX, Math.min(1.0, dt * 4.5));
        camConfig.lookAheadOffset.z = BABYLON.Scalar.Lerp(camConfig.lookAheadOffset.z, desiredLookAheadZ, Math.min(1.0, dt * 4.5));

        idealPivotTmp.set(
            posicaoApresentada.x + camConfig.lookAheadOffset.x,
            posicaoApresentada.y + 1.55,
            posicaoApresentada.z + camConfig.lookAheadOffset.z
        );
        const followFactor = Math.min(1.0, dt * camConfig.followSmoothSpeed);
        BABYLON.Vector3.LerpToRef(camConfig.smoothTarget, idealPivotTmp, followFactor, camConfig.smoothTarget);

        const cosPitch = Math.cos(camConfig.pitch);
        const sinPitch = Math.sin(camConfig.pitch);
        offsetDirTmp
            .set(-Math.sin(camConfig.yaw) * cosPitch, sinPitch, -Math.cos(camConfig.yaw) * cosPitch)
            .normalize();
        const offsetDir = offsetDirTmp;

        let allowedDist = camConfig.desiredDistance;
        let collidingBuilding = false;
        if (camConfig.springRayEnabled) {
            const meioQuadro = camera.minZ * Math.tan(camera.fov / 2);
            const raio = meioQuadro * Math.hypot(1, engine.getAspectRatio(camera)) + 0.025;
            ancoraCamera.set(playerRoot.position.x, playerRoot.position.y + 1.55, playerRoot.position.z);
            camConfig.smoothTarget.subtractToRef(ancoraCamera, deslocamentoAlvo);
            const tamanho = deslocamentoAlvo.length();
            if (tamanho > 0.001) {
                deslocamentoAlvo.scaleInPlace(1 / tamanho);
                const livre = limitarCamera(ancoraCamera, deslocamentoAlvo, tamanho, raio);
                if (livre < tamanho) {
                    camConfig.smoothTarget.copyFrom(ancoraCamera).addInPlace(deslocamentoAlvo.scaleInPlace(livre));
                }
            }
            allowedDist = limitarCamera(camConfig.smoothTarget, offsetDir, allowedDist, raio);
            collidingBuilding = allowedDist < camConfig.desiredDistance;
        }

        const minCamY = 0.28;
        if (offsetDir.y < -0.01) {
            allowedDist = Math.min(allowedDist, Math.max(0, (camConfig.smoothTarget.y - minCamY) / -offsetDir.y));
        }

        const targetDistance = collidingBuilding ? Math.max(0, allowedDist - camConfig.collisionMargin * 0.25) : allowedDist;
        const distSpeed = collidingBuilding ? 18 : 6;
        camConfig.currentDistance = Math.min(
            allowedDist,
            BABYLON.Scalar.Lerp(camConfig.currentDistance, targetDistance, -Math.expm1(-dt * distSpeed))
        );

        const velHorizCam = Math.hypot(playerState.velocityX, playerState.velocityZ);
        const fatorResp = Math.min(1, velHorizCam / 1.4);
        camConfig.breathTimer += dt * 1.6 * fatorResp;
        const breathY = Math.sin(camConfig.breathTimer) * 0.018 * fatorResp;

        let elevacaoLimboCam = 0;
        if (noLimboLocal) {
            camConfig.targetYaw += dt * 0.45;
            elevacaoLimboCam = 3.2;
        }
        camera.position.x = camConfig.smoothTarget.x + offsetDir.x * camConfig.currentDistance;
        let camY = Math.max(minCamY, camConfig.smoothTarget.y + offsetDir.y * camConfig.currentDistance + breathY + elevacaoLimboCam);
        camera.position.z = camConfig.smoothTarget.z + offsetDir.z * camConfig.currentDistance;

        const distHorizCabeca = Math.hypot(camera.position.x - playerRoot.position.x, camera.position.z - playerRoot.position.z);
        const alturaTopoCabeca = playerRoot.position.y + 2.08;
        let fatorSobreCabeca = 0;
        if (distHorizCabeca < 0.85 && camY < alturaTopoCabeca) {
            const f = BABYLON.Scalar.Clamp((0.85 - distHorizCabeca) / 0.72, 0, 1);
            fatorSobreCabeca = f * f * (3 - 2 * f);
            camY = BABYLON.Scalar.Lerp(camY, alturaTopoCabeca, fatorSobreCabeca);
        }
        camera.position.y = camY;

        if (camConfig.currentDistance < 0.18 || fatorSobreCabeca > 0.45) {
            deslocamentoAlvo.set(
                camera.position.x - offsetDir.x * 2.0,
                camera.position.y - offsetDir.y * 2.0,
                camera.position.z - offsetDir.z * 2.0
            );
            if (fatorSobreCabeca > 0 && camConfig.currentDistance >= 0.18) {
                BABYLON.Vector3.LerpToRef(camConfig.smoothTarget, deslocamentoAlvo, fatorSobreCabeca, deslocamentoAlvo);
            }
            camera.setTarget(deslocamentoAlvo);
        } else {
            camera.setTarget(camConfig.smoothTarget);
        }

        if (springRayBadge) {
            if (collidingBuilding) {
                springRayBadge.textContent = `⚠️ Desviando de obstáculo (${camConfig.currentDistance.toFixed(1)}m)`;
                springRayBadge.className =
                    'text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-500/25 border border-amber-400/50 text-amber-200';
            } else {
                springRayBadge.textContent = `✓ Câmera Livre (${camConfig.currentDistance.toFixed(1)}m)`;
                springRayBadge.className =
                    'text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300';
            }
        }
    });

    // ============================================================================
    // 7. LOOP DE RENDERIZAÇÃO, FPS E RECUPERAÇÃO DE CONTEXTO WEBGL
    // ============================================================================
    const fpsBadge = document.getElementById('fpsBadge');
    let ultimaLeituraFps = -Infinity;
    let framesRenderizados = 0;
    let cenaNotificada = false;
    let contextoPerdido = false;
    let timerRecuperacaoContexto = 0;

    const notificarRecuperacaoContexto = () => {
        if (timerRecuperacaoContexto) window.clearTimeout(timerRecuperacaoContexto);
        if (!contextoPerdido || document.hidden || disposed) return;
        timerRecuperacaoContexto = window.setTimeout(() => {
            if (!contextoPerdido || disposed) return;
            onContextoPerdido?.();
        }, 1400);
    };

    on(
        canvas,
        'webglcontextlost',
        (e: Event) => {
            e.preventDefault();
            contextoPerdido = true;
            relogioSimulacao.resetar();
            posicaoAnterior.copyFrom(playerRoot.position);
            reiniciarDeltaDoQuadro = true;
            notificarRecuperacaoContexto();
        },
        false
    );

    on(
        canvas,
        'webglcontextrestored',
        () => {
            contextoPerdido = false;
            if (timerRecuperacaoContexto) window.clearTimeout(timerRecuperacaoContexto);
            if (!disposed) engine.resize();
        },
        false
    );

    on(document, 'visibilitychange', () => {
        if (document.hidden) controles.limparEntrada();
        relogioSimulacao.resetar();
        posicaoAnterior.copyFrom(playerRoot.position);
        reiniciarDeltaDoQuadro = true;
        if (!document.hidden && !disposed) {
            if (contextoPerdido) notificarRecuperacaoContexto();
            else engine.resize();
        }
    });

    on(window, 'resize', () => {
        if (!disposed) engine.resize();
    });

    notificarProgresso(92, 'Compilando shaders da GPU…');

    engine.runRenderLoop(() => {
        if (disposed || document.hidden || contextoPerdido) return;
        posProcesso.atualizar();
        scene.render();
        if (!cenaNotificada) {
            framesRenderizados++;
            if (framesRenderizados >= 4) {
                cenaNotificada = true;
                onCenaPronta?.();
            }
        }
        const agora = performance.now();
        if (fpsBadge && agora - ultimaLeituraFps >= 500 && engine.getFps() > 0) {
            const texto = `${Math.round(engine.getFps())} FPS`;
            if (fpsBadge.textContent !== texto) fpsBadge.textContent = texto;
            ultimaLeituraFps = agora;
        }
    });

    return {
        dispararMatchGo: (startedAtMs?: number) => {
            if (disposed) return;
            if (typeof startedAtMs === 'number') {
                cronometroCiclo?.sincronizarInicioPartida(startedAtMs);
            }
            if (emPartida && !entradaDisparada) {
                hudJuiz?.mostrarBandeja();
                iniciarSequenciaEntradaPartida();
            }
        },
        encerrarPartida: (motivo: 'time_up' | 'host_ended' = 'host_ended') => {
            if (!disposed) motorPartida?.encerrar(motivo);
        },
        aplicarConfiguracoesRapidas: (quick: Partial<PlayerQuickSettings>) => {
            const next = aplicarQuickSettings(settingsAtuais, quick);
            if (!disposed) aplicarSettingsNoMotor(next);
            return next;
        },
        restaurarConfiguracoesPadrao: () => {
            const padrao = resetGameSettings();
            if (!disposed) aplicarSettingsNoMotor(padrao);
            return padrao;
        },
        dispose: () => {
            if (disposed) return;
            disposed = true;
            audioEngine.pararTodosLoops();
            if (timerRecuperacaoContexto) window.clearTimeout(timerRecuperacaoContexto);
            limparTimeouts();
            for (const fn of cleanups) fn();
            cleanups.length = 0;
            painelCtrl.dispose();
            controles.dispose();
            npcCtrl.dispose();
            posProcesso.dispose();
            bombaFumaca?.destruir();
            try {
                motorPartida?.destruir?.();
                playgroundGym?.destruir();
                hudJuiz?.destruir();
                efeitosJuiz3D?.destruir();
                sistemaClones?.dispose?.();
                multiplayerTeste?.desativar?.();
            } catch {
                // ignora
            }
            try {
                engine.stopRenderLoop();
                scene.dispose();
                engine.dispose();
            } catch {
                // ignora
            }
            limparDomDinamicoJogo();
        },
    };
}
