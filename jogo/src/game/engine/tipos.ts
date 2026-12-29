import type { RegistroPartida, ResultadoJogadorPartida } from '@/services/matchesService';
import type { GameSettingsJson, PlayerQuickSettings } from '@/services/settingsService';

export type ModoCena = 'cidade' | 'playground' | 'zoo';
export type PapelJogador = 'cacador' | 'fugitivo';

export interface EventoCapturaPayload {
    matchId: string;
    serverId: string;
    hunterId: string;
    hunterName: string;
    fugitiveId: string;
    fugitiveName: string;
    porToque: boolean;
    hunterCapturesTotal: number;
    fugitiveDeathsTotal: number;
    fugitiveSecondsSpotted: number;
    recordedAt: string;
}

export interface CheckpointPartidaPayload {
    matchId: string;
    serverId: string;
    minute: number;
    updatedAt: string;
    results: ResultadoJogadorPartida[];
}

export interface OpcoesMotorCidade {
    canvas: HTMLCanvasElement;
    modo: ModoCena;
    emPartida: boolean;
    papelJogador: PapelJogador;
    servidorId: string;
    signal: AbortSignal;
    onProgressoCarga?: (pct: number, etapa: string) => void;
    onCenaPronta?: () => void;
    onContextoPerdido?: () => void;
    onEventoCaptura?: (evento: EventoCapturaPayload) => void;
    onCheckpointPartida?: (checkpoint: CheckpointPartidaPayload) => void;
    onFimPartida?: (resultado: RegistroPartida) => void;
    onAbrirPersonalizacao?: () => void;
}

export interface InstanciaMotorCidade {
    dispararMatchGo: (startedAtMs?: number) => void;
    encerrarPartida: (motivo?: 'time_up' | 'host_ended') => void;
    aplicarConfiguracoesRapidas: (quick: Partial<PlayerQuickSettings>) => GameSettingsJson;
    restaurarConfiguracoesPadrao: () => GameSettingsJson;
    dispose: () => void;
}

export interface EstadoJogador {
    walkSpeed: number;
    runSpeed: number;
    moveSpeed: number;
    isRunningMode: boolean;
    acceleration: number;
    deceleration: number;
    turnRate: number;
    currentSpeed: number;
    velocityX: number;
    velocityZ: number;
    velocityY: number;
    isGrounded: boolean;
    heading: number;
    stepCycle: number;
    bobOffset: number;
    radius: number;
    height: number;
    stepHeight: number;
    maxSlopeCos: number;
    visualPitch: number;
    visualRoll: number;
    visualYawOffset: number;
}

export interface ConfigCamera {
    yaw: number;
    pitch: number;
    targetYaw: number;
    targetPitch: number;
    minPitch: number;
    maxPitch: number;
    distance: number;
    currentDistance: number;
    targetHeightOffset: number;
    sensibility: number;
    smoothness: number;
    fov: number;
    isOrbiting: boolean;
    blurIntensity: number;
    motionBlurFactor: number;
    filterMode: number;
    lensDistortion: number;
    vignetteStrength: number;
    vignetteRadius: number;
    saturation: number;
    contrast: number;
    exposure: number;
    grainIntensity: number;
    bloomStrength: number;
    cinematicBars: number;
    chromaticAberration: number;
}

export interface BolhaSecundaria {
    raio: number;
    fade: number;
    raioXAtivo: boolean;
}

export interface ConfigGodRays {
    ativo: boolean;
    qualidade: 'leve' | 'medio' | 'alto';
    exposicao: number;
    decaimento: number;
    peso: number;
    densidade: number;
    escalaSol: number;
    somenteQuandoVisivel: boolean;
    coneAtivacaoGraus: number;
    alturaMinimaCamera: number;
}
