-- V8: fotos de referência das espécies (RF22). Os arquivos ficam em uploads/ (RF43).

CREATE TABLE IF NOT EXISTS public.fore_foto_referencia (
    fore_id            SERIAL       PRIMARY KEY,
    fore_espe_id       INTEGER      NOT NULL REFERENCES public.espe_especie (espe_id) ON DELETE CASCADE,
    fore_tipo          VARCHAR(4)   NOT NULL,
    fore_arquivo       VARCHAR(255) NOT NULL,      -- nome do arquivo em uploads/ (UUID + extensão)
    fore_nome_original VARCHAR(255),               -- nome do arquivo enviado, para exibição
    fore_usua_id       INTEGER      NOT NULL REFERENCES public.usua_usuario (usua_id),
    fore_criado_em     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CONSTRAINT fore_tipo_ck    CHECK (fore_tipo IN ('boa', 'ruim')),
    -- Só o nome gerado, nunca um caminho
    CONSTRAINT fore_arquivo_ck CHECK (fore_arquivo ~ '^[0-9a-f-]{36}\.(jpg|png|webp)$'),
    CONSTRAINT fore_arquivo_uk UNIQUE (fore_arquivo)
);

CREATE INDEX IF NOT EXISTS fore_espe_id_ix ON public.fore_foto_referencia (fore_espe_id, fore_tipo);
