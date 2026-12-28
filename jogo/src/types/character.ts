export type EstiloPersonagem = 'estilizado' | 'anime';

export interface PersonagemInfo {
    id: string;
    nome: string;
    arquivo: string;
    estilo: EstiloPersonagem;
}

export type CoresPersonagem = Record<string, string>;
