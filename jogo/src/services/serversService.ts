import { mockServerMembers, mockServers } from '@/mocks/servers';
import type { MembroServidor, ServidorPrivado, StatusMembro } from '@/types';

const CHAVE_SERVIDORES = 'esconde.servers.v1';
const CHAVE_MEMBROS = 'esconde.server_members.v1';
const LATENCIA_MS = 250;

const esperar = (ms = LATENCIA_MS) => new Promise<void>(resolve => setTimeout(resolve, ms));

function lerLista<T>(chave: string, fallback: T[]): T[] {
    try {
        const bruto = localStorage.getItem(chave);
        if (!bruto) return [...fallback];
        const dados = JSON.parse(bruto);
        return Array.isArray(dados) ? dados : [...fallback];
    } catch {
        return [...fallback];
    }
}

function salvarLista<T>(chave: string, itens: T[]): void {
    try {
        localStorage.setItem(chave, JSON.stringify(itens));
    } catch {
        // Ignora falha de quota em modo privado
    }
}

function gerarCodigoConvite(): string {
    const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const prefixo = Array.from({ length: 3 }, () => letras[Math.floor(Math.random() * letras.length)]).join('');
    const numeros = String(Math.floor(100 + Math.random() * 900));
    return `${prefixo}-${numeros}`;
}

/**
 * Repositório local de Servidores Privados.
 * Mantém a mesma assinatura assíncrona que será usada pelo Supabase na etapa final.
 */
export const serversService = {
    async getAll(): Promise<ServidorPrivado[]> {
        await esperar();
        return lerLista(CHAVE_SERVIDORES, mockServers);
    },

    async getById(id: string): Promise<ServidorPrivado | null> {
        await esperar();
        return lerLista(CHAVE_SERVIDORES, mockServers).find(s => s.id === id) ?? null;
    },

    async findByInviteCode(inviteCode: string): Promise<ServidorPrivado | null> {
        await esperar();
        const normalizado = inviteCode.trim().toUpperCase();
        return lerLista(CHAVE_SERVIDORES, mockServers).find(
            s => s.invite_code.toUpperCase() === normalizado
        ) ?? null;
    },

    async create(name: string, ownerId: string, ownerDisplayName: string): Promise<ServidorPrivado> {
        await esperar();
        const servidores = lerLista(CHAVE_SERVIDORES, mockServers);
        const novo: ServidorPrivado = {
            id: `srv-${Date.now()}`,
            name: name.trim(),
            invite_code: gerarCodigoConvite(),
            owner_id: ownerId,
            created_at: new Date().toISOString(),
        };
        salvarLista(CHAVE_SERVIDORES, [...servidores, novo]);

        const membros = lerLista(CHAVE_MEMBROS, mockServerMembers);
        membros.push({
            id: `mem-${Date.now()}`,
            server_id: novo.id,
            user_id: ownerId,
            display_name: ownerDisplayName,
            status: 'approved',
            created_at: novo.created_at,
        });
        salvarLista(CHAVE_MEMBROS, membros);
        return novo;
    },

    async getMembers(serverId: string): Promise<MembroServidor[]> {
        await esperar();
        return lerLista(CHAVE_MEMBROS, mockServerMembers).filter(m => m.server_id === serverId);
    },

    async requestJoin(serverId: string, userId: string, displayName: string): Promise<MembroServidor> {
        await esperar();
        const membros = lerLista(CHAVE_MEMBROS, mockServerMembers);
        const existente = membros.find(m => m.server_id === serverId && m.user_id === userId);
        if (existente) return existente;

        const novo: MembroServidor = {
            id: `mem-${Date.now()}`,
            server_id: serverId,
            user_id: userId,
            display_name: displayName,
            status: 'pending',
            created_at: new Date().toISOString(),
        };
        salvarLista(CHAVE_MEMBROS, [...membros, novo]);
        return novo;
    },

    async updateMemberStatus(memberId: string, status: StatusMembro): Promise<MembroServidor | null> {
        await esperar();
        const membros = lerLista(CHAVE_MEMBROS, mockServerMembers);
        let atualizado: MembroServidor | null = null;
        const proximos = membros.map(m => {
            if (m.id !== memberId) return m;
            atualizado = { ...m, status };
            return atualizado;
        });
        salvarLista(CHAVE_MEMBROS, proximos);
        return atualizado;
    },

    async removeMember(memberId: string): Promise<void> {
        await esperar();
        const membros = lerLista(CHAVE_MEMBROS, mockServerMembers);
        salvarLista(CHAVE_MEMBROS, membros.filter(m => m.id !== memberId));
    },
};
