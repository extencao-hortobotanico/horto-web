import { EntidadeLog, RegistroHistorico } from '../types';

/** Nome legível de cada ação registrada (RF44). Ações novas sem nome aparecem como o próprio código. */
const ACAO_LABEL: Record<string, string> = {
    LOGIN: 'Entrou no sistema',
    ALTERAR_SENHA: 'Alterou a própria senha',
    CRIAR_USUARIO: 'Cadastrou usuário',
    EDITAR_USUARIO: 'Editou usuário',
    REDEFINIR_SENHA: 'Redefiniu senha de usuário',
    ATIVAR_USUARIO: 'Reativou usuário',
    DESATIVAR_USUARIO: 'Desativou usuário',
    CRIAR_ESTUFA: 'Cadastrou estufa',
    EDITAR_ESTUFA: 'Editou estufa',
    EXCLUIR_ESTUFA: 'Excluiu estufa',
    CRIAR_ESPECIE: 'Cadastrou espécie',
    EDITAR_ESPECIE: 'Editou espécie',
    EXCLUIR_ESPECIE: 'Excluiu espécie',
    DESATIVAR_ESPECIE: 'Desativou espécie',
    ADICIONAR_FOTO_ESPECIE: 'Adicionou foto de referência',
    EXCLUIR_FOTO_ESPECIE: 'Excluiu foto de referência',
    CRIAR_SEMEADURA: 'Cadastrou semeadura',
    EXCLUIR_SEMEADURA: 'Excluiu semeadura',
    AJUSTAR_QUANTIDADE_SEMEADURA: 'Ajustou quantidade',
    MOVER_SEMEADURA: 'Mudou semeadura de estufa',
    ENCERRAR_SEMEADURA: 'Encerrou semeadura',
    REGISTRAR_CONDICAO: 'Registrou condição',
    EXCLUIR_CONDICAO: 'Excluiu registro de condição',
    CRIAR_ITEM: 'Cadastrou item',
    EDITAR_ITEM: 'Editou item',
    EXCLUIR_ITEM: 'Excluiu item',
    DESATIVAR_ITEM: 'Desativou item',
    MOVIMENTAR_ITEM: 'Registrou movimentação',
};

export function nomeAcao(acao: string): string {
    return ACAO_LABEL[acao] ?? acao;
}

const ROTA: Partial<Record<EntidadeLog, string>> = {
    estufa: '/estufas', especie: '/especies', semeadura: '/semeaduras', item: '/inventario', usuario: '/usuarios',
};

/** Página do registro afetado (usuários abrem a edição); null quando não há um registro. */
export function rotaRegistro(r: RegistroHistorico): string | null {
    if (!r.entidade || !r.entidade_id || !ROTA[r.entidade]) return null;
    return r.entidade === 'usuario' ? `/usuarios/${r.entidade_id}/editar` : `${ROTA[r.entidade]}/${r.entidade_id}`;
}

/** Data e hora de um timestamp no fuso do navegador: "29/11/2026 14:05". */
export function formatarDataHora(timestamp: string): string {
    return new Date(timestamp).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}
