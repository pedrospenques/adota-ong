/**
 * Configuração do projeto Supabase usado por esta instalação.
 *
 * Os valores abaixo são marcadores. Substitua-os de UMA destas formas:
 *   1. Em hospedagem (Vercel/Netlify): defina as variáveis SUPABASE_URL e
 *      SUPABASE_ANON_KEY; `scripts/generate-config.mjs` reescreve este arquivo
 *      durante o build.
 *   2. Localmente: copie `.env.example` para `.env`, preencha e rode
 *      `npm run config`, ou edite este arquivo (sem fazer commit dele).
 *
 * A URL e a chave pública (anon/publishable) identificam o projeto Supabase e
 * podem estar no navegador. A segurança dos dados é garantida por grants e RLS.
 * Nunca coloque chaves secretas (service_role / secret key) neste arquivo.
 */
export const SUPABASE_URL = 'https://SEU-PROJETO.supabase.co';
export const SUPABASE_ANON_KEY = 'SUA_CHAVE_PUBLICA';

export function hasSupabaseConfig() {
  return !SUPABASE_URL.includes('SEU-PROJETO')
    && !SUPABASE_ANON_KEY.includes('SUA_CHAVE');
}
