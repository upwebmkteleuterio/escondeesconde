import type { MembroServidor, ServidorPrivado } from '@/types';

export const mockServers: ServidorPrivado[] = [
    {
        id: 'srv-familia-01',
        name: 'Sala da Família',
        invite_code: 'FAM-2026',
        owner_id: 'local-owner',
        created_at: '2026-12-27T00:00:00.000Z',
    },
];

export const mockServerMembers: MembroServidor[] = [
    {
        id: 'mem-01',
        server_id: 'srv-familia-01',
        user_id: 'local-owner',
        display_name: 'Anfitrião',
        status: 'approved',
        created_at: '2026-12-27T00:00:00.000Z',
    },
];
