'use strict';

process.env.NODE_ENV = 'test';
process.env.DEV_OTP = '1';
process.env.STAFF_EMAILS = 'desk@saiuniversity.edu.in';
process.env.DB_PATH = ':memory:';

const request = require('supertest');
const { open } = require('../src/db');
const { createApp } = require('../src/app');

function fresh() {
  const database = open(':memory:');
  const app = createApp(database);
  return { database, app, agent: () => request.agent(app) };
}

async function signIn(agent, database, email) {
  await agent.post('/auth/signin').type('form').send({ email, next: '/' }).expect(302);
  const row = database.get(
    'SELECT dev_code FROM otp_codes WHERE email = ? AND consumed_at IS NULL ORDER BY id DESC LIMIT 1',
    [email],
  );
  const code = row ? row.dev_code : null;
  await agent.post('/auth/verify').type('form').send({ email, code, next: '/' }).expect(302);
  return code;
}

function csrfFrom(html) {
  const match = /name="_csrf" value="([^"]+)"/.exec(html);
  return match ? match[1] : '';
}

async function postFound(agent, overrides = {}) {
  const page = await agent.get('/report/found').expect(200);
  const body = {
    _csrf: csrfFrom(page.text),
    title: 'Black wireless earbuds',
    category: 'electronics',
    zone: 'Central Library — 2nd floor',
    spot: 'Quiet study desks',
    event_date: new Date().toISOString().slice(0, 10),
    public_description: 'Matte black earbuds in an open charging case with a sticker.',
    verification_question: 'What is the Bluetooth name of the case?',
    verification_answer: 'Aarav’s AirPods',
    consent: 'on',
    ...overrides,
  };
  return agent.post('/report/found').type('form').send(body);
}

module.exports = { fresh, signIn, csrfFrom, postFound, request };
