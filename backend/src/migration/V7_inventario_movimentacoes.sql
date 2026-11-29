-- V7: movimentações do inventário (RF28 a RF31)

-- A transferência move o item inteiro (decisão registrada na issue #10): grava a quantidade movida,
-- que é o saldo do item no momento. Um item sem saldo (ex.: ferramenta cadastrada com 0) também
-- pode ser transferido, então a transferência passa a aceitar quantidade zero.
ALTER TABLE public.moin_movimentacao_inventario DROP CONSTRAINT IF EXISTS moin_quantidade_ck;
ALTER TABLE public.moin_movimentacao_inventario ADD CONSTRAINT moin_quantidade_ck CHECK (
    CASE moin_tipo
        WHEN 'ajuste'        THEN moin_quantidade <> 0
        WHEN 'transferencia' THEN moin_quantidade >= 0
        ELSE moin_quantidade > 0
    END
);
