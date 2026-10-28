begin;

-- Novo status para animais que saem de circulação sem serem excluídos (ex.: falecimento),
-- preservando o histórico de fotos, candidaturas de adoção etc. Fica fora das políticas
-- públicas de select (animais_select_publico só libera DISPONIVEL/EM_TRATAMENTO), então
-- some do catálogo automaticamente assim que marcado.
alter type public.status_animal add value if not exists 'INATIVO';

commit;
