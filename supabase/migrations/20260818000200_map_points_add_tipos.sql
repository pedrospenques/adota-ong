begin;

-- Novos tipos de ponto do mapa: petshops e empresas/comércios parceiros, além dos
-- já existentes (ABRIGO, CLINICA, PONTO_ENTREGA, EVENTO). Usados pelo admin para
-- marcar locais de apoio no mapa de rede territorial.
alter type public.tipo_ponto_mapa add value if not exists 'PETSHOP';
alter type public.tipo_ponto_mapa add value if not exists 'PARCEIRO';

commit;
