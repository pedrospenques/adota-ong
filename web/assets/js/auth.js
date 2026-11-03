import { getSupabase } from './supabase.js';
import { appUrl, safeInternalPath } from './utils/url.js';

export async function signUp({
  email, password, nome, telefone, whatsapp, cidade, estado, cep, bairro, logradouro, numero, complemento, latitude, longitude, cpf, lar,
}) {
  return getSupabase().auth.signUp({
    email,
    password,
    options: {
      data: { nome, telefone, whatsapp, cidade, estado, cep, bairro, logradouro, numero, complemento, latitude, longitude, cpf, lar },
      emailRedirectTo: appUrl('?view=login'),
    },
  });
}

export async function resendConfirmation(email) {
  return getSupabase().auth.resend({
    type: 'signup',
    email,
    options: { emailRedirectTo: appUrl('?view=login') },
  });
}

export async function signIn(email, password) {
  return getSupabase().auth.signInWithPassword({ email, password });
}

export async function signOut() {
  const result = await getSupabase().auth.signOut();
  if (!result.error) window.location.replace(appUrl());
  return result;
}

export async function requestPasswordReset(email) {
  return getSupabase().auth.resetPasswordForEmail(email, {
    redirectTo: appUrl('?view=redefinir-senha'),
  });
}

export async function updatePassword(password) {
  return getSupabase().auth.updateUser({ password });
}

export async function getSession() {
  const { data, error } = await getSupabase().auth.getSession();
  if (error) throw error;
  return data.session;
}

export async function getCurrentProfile() {
  const session = await getSession();
  if (!session) return null;

  const { data, error } = await getSupabase()
    .from('usuarios')
    .select('id,nome,telefone,whatsapp,email,cep,estado,cidade,bairro,logradouro,numero,complemento,latitude,longitude,tipo,avatar_url,lar')
    .eq('id', session.user.id)
    .single();

  if (error) throw error;
  return data;
}

export async function requireAuth({ redirectTo = '?view=login' } = {}) {
  const session = await getSession();
  if (session) return session;

  const next = safeInternalPath(window.location.href, appUrl());
  const destination = new URL(safeInternalPath(redirectTo, appUrl('?view=login')), window.location.origin);
  destination.searchParams.set('next', next);
  window.location.replace(destination.href);
  return null;
}

export async function requireAdmin() {
  const session = await requireAuth();
  if (!session) return null;

  const profile = await getCurrentProfile();
  if (profile?.tipo !== 'ADMIN') {
    window.location.replace(appUrl());
    return null;
  }
  return profile;
}

export function onAuthStateChange(callback) {
  return getSupabase().auth.onAuthStateChange(callback);
}