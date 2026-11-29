-- V9: condição das plantas por semeadura (RF21, RF23, RF24, RF25)

-- A condição é ligada à semeadura (não à estufa): o histórico a acompanha nas mudanças de estufa (RF19).
-- Sem ON DELETE CASCADE: uma semeadura com registros de condição tem histórico e não pode ser excluída.
CREATE TABLE IF NOT EXISTS public.cond_condicao (
    cond_id            SERIAL       PRIMARY KEY,
    cond_seme_id       INTEGER      NOT NULL REFERENCES public.seme_semeadura (seme_id),
    cond_classificacao VARCHAR(4)   NOT NULL,                 -- RF21
    cond_data          DATE         NOT NULL,                 -- data da observação
    cond_observacao    TEXT,
    cond_foto          VARCHAR(255),                          -- RF23: nome do arquivo em uploads/ (opcional)
    cond_usua_id       INTEGER      NOT NULL REFERENCES public.usua_usuario (usua_id), -- quem registrou
    cond_criado_em     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT cond_classificacao_ck CHECK (cond_classificacao IN ('boa', 'ruim')),
    CONSTRAINT cond_observacao_ck    CHECK (cond_observacao IS NULL OR (BTRIM(cond_observacao) <> '' AND CHAR_LENGTH(cond_observacao) <= 1000)),
    -- Só o nome gerado pelo upload, nunca um caminho
    CONSTRAINT cond_foto_ck          CHECK (cond_foto ~ '^[0-9a-f-]{36}\.(jpg|png|webp)$'),
    CONSTRAINT cond_foto_uk          UNIQUE (cond_foto)
);

CREATE INDEX IF NOT EXISTS cond_seme_data_ix ON public.cond_condicao (cond_seme_id, cond_data DESC, cond_id DESC);

-- RF25: condição mais recente de cada semeadura (pela data da observação; no mesmo dia, o último registro)
CREATE OR REPLACE VIEW public.vw_semeadura_condicao_atual AS
SELECT DISTINCT ON (cond_seme_id)
       cond_seme_id       AS seme_id,
       cond_classificacao AS classificacao,
       cond_data          AS data
FROM public.cond_condicao
ORDER BY cond_seme_id, cond_data DESC, cond_id DESC;
