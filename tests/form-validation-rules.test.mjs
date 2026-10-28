import assert from 'node:assert/strict';
import test from 'node:test';

import { validateAnimalInput, validateEventInput, validateSignupInput } from '../web/assets/js/domain/validation.js';
import { userMessage } from '../web/assets/js/utils/errors.js';

const address = { cep: '86870-000', estado: 'PR', cidade: 'Sao Paulo', bairro: 'Centro', logradouro: 'Rua A', numero: '1', latitude: -24.2, longitude: -51.6 };
const event = { nome: 'Feira', data: '2020-01-01', horario: '10:00', local: 'Praca', endereco: 'Rua A, 1', descricao: 'Descricao longa.', tipo: 'BAZAR', ...address };
const animal = { nome: 'Rex', especie: 'CAO', genero: 'NAO_INFORMADO', porte: 'PORTE_MEDIO', historia: 'Historia longa o bastante.', ...address };

test('animal accepts the default "nao informado" gender the form offers', () => {
  assert.equal(validateAnimalInput(animal).genero, 'NAO_INFORMADO');
});

test('animal name must contain letters', () => {
  assert.throws(() => validateAnimalInput({ ...animal, nome: '123' }), /letras/);
  assert.throws(() => validateAnimalInput({ ...animal, nome: ' ' }), /Informe o nome do animal/);
});

test('new events cannot be in the past, existing ones stay editable', () => {
  assert.throws(() => validateEventInput(event, { today: '2026-09-29' }), /anterior à data atual/);
  assert.equal(validateEventInput(event, { operation: 'update', originalDate: '2020-01-01', today: '2026-09-29' }).data, '2020-01-01');
  assert.throws(() => validateEventInput(event, { operation: 'update', originalDate: '2020-01-02', today: '2026-09-29' }), /anterior à data atual/);
  assert.equal(validateEventInput({ ...event, data: '2026-09-29' }, { today: '2026-09-29' }).data, '2026-09-29');
});

test('signup validates e-mail, password confirmation and CPF', () => {
  const base = { nome: 'Ana', email: 'a@b.co', telefone: '(11) 99999-9999', password: 'senha1234', confirmPassword: 'senha1234', ...address };
  assert.equal(validateSignupInput(base).email, 'a@b.co');
  assert.throws(() => validateSignupInput({ ...base, password: '000000', confirmPassword: '000000' }), /pelo menos 8/);
  assert.throws(() => validateSignupInput({ ...base, password: '12345678', confirmPassword: '12345678' }), /letras e números/);
  assert.throws(() => validateSignupInput({ ...base, nome: 'Ana <b>' }), /não pode conter/);
  assert.throws(() => validateSignupInput({ ...base, email: 'x@' }), /e-mail informado não é válido/);
  assert.throws(() => validateSignupInput({ ...base, confirmPassword: 'x' }), /confirmação/);
  assert.throws(() => validateSignupInput({ ...base, cpf: '111.111.111-11' }), /CPF/);
});

test('backend error codes become specific messages', () => {
  assert.match(userMessage({ code: '22023', message: 'EVENT_DATE_PAST' }), /anterior à data atual/);
});

test('animal address is optional but validated when informed', () => {
  const minimal = { nome: 'Rex', especie: 'CAO', genero: 'NAO_INFORMADO', porte: 'PORTE_MEDIO', historia: 'Historia longa o bastante.' };
  const saved = validateAnimalInput({ ...minimal, cep: '', estado: '', cidade: '', bairro: '', logradouro: '', numero: '', latitude: null, longitude: null });
  assert.equal(saved.cidade, '');
  assert.equal(saved.cep, null);
  assert.equal(saved.latitude, null);
  assert.throws(() => validateAnimalInput({ ...minimal, cep: '123' }), /CEP válido/);
  assert.throws(() => validateAnimalInput({ ...minimal, latitude: -24.2, longitude: null }), /latitude e longitude/);
});
