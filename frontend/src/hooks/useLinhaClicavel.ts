import React, { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * Linha de lista que abre o detalhe ao ser clicada em qualquer ponto (no celular, o cartão inteiro).
 * Cliques em links, botões e campos dentro da linha mantêm o próprio comportamento.
 * Uso: const linha = useLinhaClicavel(); <tr {...linha(`/estufas/${e.id}`)}>
 */
export function useLinhaClicavel() {
    const navigate = useNavigate();

    return useCallback((destino: string) => ({
        className: 'linha-clicavel',
        onClick: (e: React.MouseEvent<HTMLElement>) => {
            if ((e.target as HTMLElement).closest('a, button, input, select, textarea, label')) return;
            // Ctrl/Cmd + clique: abre em outra aba, como num link
            if (e.ctrlKey || e.metaKey) window.open(destino, '_blank');
            else navigate(destino);
        },
    }), [navigate]);
}
