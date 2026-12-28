export type StatusMembro = 'pending' | 'approved' | 'banned';

export interface ServidorPrivado {
    id: string;
    name: string;
    invite_code: string;
    owner_id: string;
    created_at: string;
}

export interface MembroServidor {
    id: string;
    server_id: string;
    user_id: string;
    display_name: string;
    status: StatusMembro;
    created_at: string;
}
