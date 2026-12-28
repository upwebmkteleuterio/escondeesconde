import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type TemaUi = 'light' | 'dark';
export type QualidadeGrafica = 'leve' | 'padrao' | 'alta';

interface UiState {
    tema: TemaUi;
    qualidadeGrafica: QualidadeGrafica;
    alternarTema: () => void;
    definirTema: (tema: TemaUi) => void;
    definirQualidadeGrafica: (qualidade: QualidadeGrafica) => void;
}

/**
 * Store global de UI (Zustand).
 * Guarda APENAS preferências locais de interface/controles — nunca dados de banco.
 */
export const useUiStore = create<UiState>()(
    persist(
        set => ({
            tema: 'light',
            qualidadeGrafica: 'padrao',
            alternarTema: () => set(state => ({ tema: state.tema === 'light' ? 'dark' : 'light' })),
            definirTema: tema => set({ tema }),
            definirQualidadeGrafica: qualidadeGrafica => set({ qualidadeGrafica }),
        }),
        {
            name: 'esconde.ui.v1',
        }
    )
);
