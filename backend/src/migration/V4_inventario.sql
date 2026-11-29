-- V4: inventário — itens (RF26, RF27) e movimentações/saldo (base para RF28 a RF31, issue #10)

-- Itens de inventário: sementes, adubos, ferramentas e equipamentos (as plantas vivas ficam nas semeaduras).
-- A quantidade não é guardada aqui: o saldo vem sempre das movimentações (RF29).
CREATE TABLE IF NOT EXISTS public.item_item (
    item_id            SERIAL       PRIMARY KEY,
    item_nome          VARCHAR(150) NOT NULL,
    item_categoria     VARCHAR(15)  NOT NULL,
    item_unidade       VARCHAR(10)  NOT NULL,                    -- unidade de medida da lista, ou 'outro'
    item_unidade_outra VARCHAR(20),                              -- texto livre, apenas quando item_unidade = 'outro'
    item_localizacao   VARCHAR(15)  NOT NULL,                    -- RF27: localização geral, sem vínculo com estufas
    item_ativo         BOOLEAN      NOT NULL DEFAULT TRUE,       -- false = excluído, mas mantido por ter movimentações
    item_criado_em     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    item_atualizado_em TIMESTAMPTZ,
    CONSTRAINT item_nome_ck        CHECK (BTRIM(item_nome) <> ''),
    -- unidade, pacote, saco e caixa: quantidades inteiras (validado no service); kg, g, l, ml e outro: até 3 casas
    CONSTRAINT item_unidade_ck     CHECK (item_unidade IN ('unidade', 'pacote', 'saco', 'caixa', 'kg', 'g', 'l', 'ml', 'outro')),
    CONSTRAINT item_unidade_outra_ck CHECK (
        CASE WHEN item_unidade = 'outro'
             THEN item_unidade_outra IS NOT NULL AND BTRIM(item_unidade_outra) <> ''
             ELSE item_unidade_outra IS NULL
        END
    ),
    CONSTRAINT item_categoria_ck   CHECK (item_categoria IN ('semente', 'adubo', 'ferramenta', 'equipamento', 'outro')),
    CONSTRAINT item_localizacao_ck CHECK (item_localizacao IN ('deposito', 'galpao', 'area_livre'))
);

-- Nome único (sem diferenciar maiúsculas) entre os itens ativos.
-- Um item desativado não impede reutilizar o nome.
CREATE UNIQUE INDEX IF NOT EXISTS item_nome_uk
    ON public.item_item (LOWER(item_nome))
    WHERE item_ativo;

-- Movimentações do inventário (RF28). Nesta versão só o saldo inicial é gravado (RF26);
-- o registro das demais movimentações é feito na issue #10.
CREATE TABLE IF NOT EXISTS public.moin_movimentacao_inventario (
    moin_id            SERIAL        PRIMARY KEY,
    moin_item_id       INTEGER       NOT NULL REFERENCES public.item_item (item_id),
    moin_tipo          VARCHAR(15)   NOT NULL,
    moin_quantidade    NUMERIC(12,3) NOT NULL,       -- entrada/saída/transferência > 0; ajuste pode ser + ou −
    moin_local_origem  VARCHAR(15),                  -- apenas transferência
    moin_local_destino VARCHAR(15),                  -- apenas transferência
    moin_data          DATE          NOT NULL DEFAULT CURRENT_DATE,
    moin_motivo        TEXT          NOT NULL,
    moin_usua_id       INTEGER       NOT NULL REFERENCES public.usua_usuario (usua_id), -- responsável
    moin_inicial       BOOLEAN       NOT NULL DEFAULT FALSE, -- true = saldo inicial gravado no cadastro do item (RF26)
    moin_criado_em     TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    CONSTRAINT moin_tipo_ck       CHECK (moin_tipo IN ('entrada', 'saida', 'transferencia', 'ajuste')),
    CONSTRAINT moin_quantidade_ck CHECK (CASE WHEN moin_tipo = 'ajuste' THEN moin_quantidade <> 0 ELSE moin_quantidade > 0 END),
    CONSTRAINT moin_locais_ck     CHECK (
        moin_local_origem  IN ('deposito', 'galpao', 'area_livre') AND
        moin_local_destino IN ('deposito', 'galpao', 'area_livre')
    ),
    -- Origem e destino só existem (e são diferentes) na transferência
    CONSTRAINT moin_transferencia_ck CHECK (
        CASE WHEN moin_tipo = 'transferencia'
             THEN moin_local_origem IS NOT NULL AND moin_local_destino IS NOT NULL
                  AND moin_local_origem <> moin_local_destino
             ELSE moin_local_origem IS NULL AND moin_local_destino IS NULL
        END
    ),
    CONSTRAINT moin_motivo_ck  CHECK (BTRIM(moin_motivo) <> '' AND CHAR_LENGTH(moin_motivo) <= 1000),
    CONSTRAINT moin_inicial_ck CHECK (NOT moin_inicial OR moin_tipo = 'entrada')
);

CREATE INDEX IF NOT EXISTS moin_item_id_ix ON public.moin_movimentacao_inventario (moin_item_id, moin_data);

-- No máximo um saldo inicial por item
CREATE UNIQUE INDEX IF NOT EXISTS moin_inicial_uk
    ON public.moin_movimentacao_inventario (moin_item_id)
    WHERE moin_inicial;

-- RF29: saldo calculado a partir das movimentações (a transferência só muda o local, não o saldo)
CREATE OR REPLACE VIEW public.vw_item_saldo AS
SELECT i.item_id,
       COALESCE(SUM(CASE m.moin_tipo
                    WHEN 'entrada' THEN m.moin_quantidade
                    WHEN 'saida'   THEN -m.moin_quantidade
                    WHEN 'ajuste'  THEN m.moin_quantidade
                    ELSE 0 END), 0) AS saldo
FROM public.item_item i
LEFT JOIN public.moin_movimentacao_inventario m ON m.moin_item_id = i.item_id
GROUP BY i.item_id;
