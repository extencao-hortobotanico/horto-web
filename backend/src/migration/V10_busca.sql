-- V10: busca sem diferenciar acentos (RF68) e sugestões de nomes parecidos (RF69)

CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- unaccent() não é IMMUTABLE (depende do dicionário configurado) e não pode ser usada em índice.
-- Com o dicionário fixo, o resultado não muda: o wrapper pode ser IMMUTABLE.
-- sem_acento('Feijão Preto') → 'feijao preto'
CREATE OR REPLACE FUNCTION public.sem_acento(texto text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, lower(texto)) $$;

-- Índices de trigramas: aceleram o LIKE '%termo%' e a similaridade das sugestões
CREATE INDEX IF NOT EXISTS espe_nome_popular_trgm_ix    ON public.espe_especie USING gin (public.sem_acento(espe_nome_popular) gin_trgm_ops);
CREATE INDEX IF NOT EXISTS espe_nome_cientifico_trgm_ix ON public.espe_especie USING gin (public.sem_acento(espe_nome_cientifico) gin_trgm_ops);
CREATE INDEX IF NOT EXISTS item_nome_trgm_ix            ON public.item_item    USING gin (public.sem_acento(item_nome) gin_trgm_ops);
CREATE INDEX IF NOT EXISTS estu_identificacao_trgm_ix   ON public.estu_estufa  USING gin (public.sem_acento(estu_identificacao) gin_trgm_ops);
