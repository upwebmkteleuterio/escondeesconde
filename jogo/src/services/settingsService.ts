/**
 * Serviço oficial de Configurações do HIDEFALL (pronto para migrar do localStorage para nuvem/Supabase).
 *
 * Contém o JSON padrão oficial aprovado pelo criador do jogo.
 * Sempre que um jogador entra pela primeira vez (ou clica em "Restaurar Padrão"),
 * o jogo aplica exatamente estas configurações; alterações do jogador ficam salvas
 * localmente e depois sincronizarão automaticamente com a tabela de preferências na nuvem.
 */

export type QualityModeId = 'hd' | 'equilibrado' | 'medio' | 'leve';

export interface GameSettingsJson {
    version: number;
    corrida: {
        velocidade: number;
        ritmo: number;
        inclinacao: number;
        bracos: number;
    };
    movimento: {
        alturaSegundoPulo: number;
    };
    camera: {
        fov: number;
        focalLengthMm: number;
        defaultPitchDegrees: number;
        minZ: number;
        desiredDistance: number;
        rotSmoothSpeed: number;
        followSmoothSpeed: number;
        curveAutoAlignStrength: number;
        springRayEnabled: boolean;
        collisionMargin: number;
        blurStrengthMultiplier: number;
        chromaStrengthMultiplier: number;
        filterMode: number;
    };
    lighting: {
        clearColor: [number, number, number, number];
        fog: {
            mode: number;
            density: number;
            color: [number, number, number];
        };
        hemi: {
            direction: [number, number, number];
            intensity: number;
            groundColor: [number, number, number];
        };
        sun: {
            direction: [number, number, number];
            position: [number, number, number];
            intensity: number;
        };
    };
    graphics: {
        qualityMode: QualityModeId;
        isHighQuality: boolean;
        sombrasDiurnas: boolean;
        sombrasPersonagens: boolean;
        motionBlurAtivo: boolean;
    };
    clima: {
        modo: 'dia' | 'noite';
        lensFlareAtivo: boolean;
        intensidadeNoite: number;
        dessaturacaoNoite: number;
    };
    escuridao: {
        ativo: boolean;
        forca: number;
        alcance: number;
        nivelAtual: number;
    };
    atmosfera: {
        ativo: boolean;
        preset: string;
        nevoaAtiva: boolean;
        nevoaForca: number;
        densidadeManual: number | null;
        gradingAtivo: boolean;
        gradingForca: number;
        poeiraAtiva: boolean;
        poeiraForca: number;
        luzDouradaAtiva: boolean;
        solQuenteForca: number;
        reflexoVidroForca: number;
        corReflexoVidro: string;
        brilhoRuaForca: number;
        godRaysAtivo: boolean;
        godRaysForca: number;
        godRaysAlcance: number;
        godRaysDensidade: number;
        godRaysQualidade: string;
    };
    vento: {
        ativo: boolean;
        forca: number;
    };
    audio: {
        efeitosSonoros: boolean;
    };
}

export interface PlayerQuickSettings {
    qualityMode: QualityModeId;
    sombrasDiurnas: boolean;
    sombrasPersonagens: boolean;
    motionBlurAtivo: boolean;
    cameraDinamica: boolean;
    nevoaAtmosfera: boolean;
    particulasAr: boolean;
    reflexoSol: boolean;
    ventoArvores: boolean;
    efeitosSonoros: boolean;
}

export const SETTINGS_STORAGE_KEY = 'hidefall_game_settings_v2';
export const LEGACY_CAMERA_CACHE_KEY = 'lia_camera_settings_v1';

export const DEFAULT_GAME_SETTINGS: GameSettingsJson = Object.freeze<GameSettingsJson>({
    version: 2,
    corrida: {
        velocidade: 5,
        ritmo: 105,
        inclinacao: 0,
        bracos: 100,
    },
    movimento: {
        alturaSegundoPulo: 0.6,
    },
    camera: {
        fov: 0.8950399503143397,
        focalLengthMm: 25,
        defaultPitchDegrees: 17,
        minZ: 0.15,
        desiredDistance: 6.5,
        rotSmoothSpeed: 18,
        followSmoothSpeed: 6.5,
        curveAutoAlignStrength: 2.2,
        springRayEnabled: true,
        collisionMargin: 0.45,
        blurStrengthMultiplier: 0.5,
        chromaStrengthMultiplier: 0.6,
        filterMode: 0,
    },
    lighting: {
        clearColor: [0.48, 0.72, 0.95, 1],
        fog: {
            mode: 2,
            density: 0.01116,
            color: [0.3237201119972709, 0.4246073623966332, 0.644212997175106],
        },
        hemi: {
            direction: [0, 1, 0],
            intensity: 0.54,
            groundColor: [0.322, 0.3, 0.22025],
        },
        sun: {
            direction: [-0.6057643498098462, -0.738737011963227, 0.29549480478529083],
            position: [74.53125, 50, -5.53125],
            intensity: 1.36,
        },
    },
    graphics: {
        qualityMode: 'equilibrado',
        isHighQuality: false,
        sombrasDiurnas: true,
        sombrasPersonagens: true,
        motionBlurAtivo: true,
    },
    clima: {
        modo: 'dia',
        lensFlareAtivo: true,
        intensidadeNoite: 0.35,
        dessaturacaoNoite: 0.35,
    },
    escuridao: {
        ativo: true,
        forca: 0.75,
        alcance: 5.6,
        nivelAtual: 0,
    },
    atmosfera: {
        ativo: true,
        preset: 'porDoSol',
        nevoaAtiva: true,
        nevoaForca: 0.62,
        densidadeManual: null,
        gradingAtivo: true,
        gradingForca: 0.6,
        poeiraAtiva: true,
        poeiraForca: 0.15,
        luzDouradaAtiva: true,
        solQuenteForca: 0.5,
        reflexoVidroForca: 0.9,
        corReflexoVidro: '#ff8a2b',
        brilhoRuaForca: 0.45,
        godRaysAtivo: false,
        godRaysForca: 0.6,
        godRaysAlcance: 0.78,
        godRaysDensidade: 0.8,
        godRaysQualidade: 'medio',
    },
    vento: {
        ativo: true,
        forca: 0.75,
    },
    audio: {
        efeitosSonoros: true,
    },
});

function clonarPadrao(): GameSettingsJson {
    return JSON.parse(JSON.stringify(DEFAULT_GAME_SETTINGS));
}

export function loadGameSettings(): GameSettingsJson {
    const base = clonarPadrao();
    try {
        const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
        if (!raw) return base;
        const saved = JSON.parse(raw);
        if (!saved || typeof saved !== 'object') return base;
        return {
            ...base,
            ...saved,
            corrida: { ...base.corrida, ...(saved.corrida || {}) },
            movimento: { ...base.movimento, ...(saved.movimento || {}) },
            camera: { ...base.camera, ...(saved.camera || {}) },
            lighting: {
                ...base.lighting,
                ...(saved.lighting || {}),
                fog: { ...base.lighting.fog, ...(saved.lighting?.fog || {}) },
                hemi: { ...base.lighting.hemi, ...(saved.lighting?.hemi || {}) },
                sun: { ...base.lighting.sun, ...(saved.lighting?.sun || {}) },
            },
            graphics: { ...base.graphics, ...(saved.graphics || {}) },
            clima: { ...base.clima, ...(saved.clima || {}) },
            escuridao: { ...base.escuridao, ...(saved.escuridao || {}) },
            atmosfera: { ...base.atmosfera, ...(saved.atmosfera || {}) },
            vento: { ...base.vento, ...(saved.vento || {}) },
            audio: { ...base.audio, ...(saved.audio || {}) },
        };
    } catch {
        return base;
    }
}

export function saveGameSettings(settings: GameSettingsJson): void {
    try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
        localStorage.setItem(LEGACY_CAMERA_CACHE_KEY, JSON.stringify(settings));
    } catch {
        // Ignora indisponibilidade de storage privado
    }
}

export function resetGameSettings(): GameSettingsJson {
    const padrao = clonarPadrao();
    saveGameSettings(padrao);
    return padrao;
}

export function extrairQuickSettings(s: GameSettingsJson): PlayerQuickSettings {
    return {
        qualityMode: s.graphics.qualityMode,
        sombrasDiurnas: s.graphics.sombrasDiurnas,
        sombrasPersonagens: s.graphics.sombrasPersonagens ?? true,
        motionBlurAtivo: s.graphics.motionBlurAtivo,
        cameraDinamica: s.camera.springRayEnabled,
        nevoaAtmosfera: s.atmosfera.nevoaAtiva,
        particulasAr: s.atmosfera.poeiraAtiva,
        reflexoSol: s.clima.lensFlareAtivo,
        ventoArvores: s.vento.ativo,
        efeitosSonoros: s.audio?.efeitosSonoros ?? true,
    };
}

export function aplicarQuickSettings(
    atual: GameSettingsJson,
    quick: Partial<PlayerQuickSettings>
): GameSettingsJson {
    const next = JSON.parse(JSON.stringify(atual)) as GameSettingsJson;
    if (!next.audio) next.audio = { efeitosSonoros: true };
    if (quick.qualityMode !== undefined) {
        next.graphics.qualityMode = quick.qualityMode;
        next.graphics.isHighQuality = quick.qualityMode === 'hd';
    }
    if (quick.sombrasDiurnas !== undefined) {
        next.graphics.sombrasDiurnas = quick.sombrasDiurnas;
    }
    if (quick.sombrasPersonagens !== undefined) {
        next.graphics.sombrasPersonagens = quick.sombrasPersonagens;
    }
    if (quick.motionBlurAtivo !== undefined) {
        next.graphics.motionBlurAtivo = quick.motionBlurAtivo;
    }
    if (quick.cameraDinamica !== undefined) {
        next.camera.springRayEnabled = quick.cameraDinamica;
        next.camera.curveAutoAlignStrength = quick.cameraDinamica ? 2.2 : 0;
    }
    if (quick.nevoaAtmosfera !== undefined) {
        next.atmosfera.nevoaAtiva = quick.nevoaAtmosfera;
        next.atmosfera.gradingAtivo = quick.nevoaAtmosfera;
    }
    if (quick.particulasAr !== undefined) {
        next.atmosfera.poeiraAtiva = quick.particulasAr;
    }
    if (quick.reflexoSol !== undefined) {
        next.clima.lensFlareAtivo = quick.reflexoSol;
        next.atmosfera.luzDouradaAtiva = quick.reflexoSol;
    }
    if (quick.ventoArvores !== undefined) {
        next.vento.ativo = quick.ventoArvores;
    }
    if (quick.efeitosSonoros !== undefined) {
        next.audio.efeitosSonoros = quick.efeitosSonoros;
    }
    saveGameSettings(next);
    return next;
}
