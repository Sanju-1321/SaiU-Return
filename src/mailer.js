'use strict';

const config = require('./config');

/**
 * One relay for all outbound mail. With no SMTP_URL configured the message is
 * printed to the server console, so the site works on a laptop with no mail
 * account. Production must set SMTP_URL.
 */
async function send({ to, subject, text }) {
  if (!config.smtpUrl) {
    console.log(`\n[mail:console] to=${to}\n  subject: ${subject}\n  ${text.replace(/\n/g, '\n  ')}\n`);
    return { delivered: false, transport: 'console' };
  }
  const nodemailer = require('nodemailer');
  const transport = nodemailer.createTransport(config.smtpUrl);
  await transport.sendMail({ from: config.mailFrom, to, subject, text });
  return { delivered: true, transport: 'smtp' };
}

function signInCode(code, minutes) {
  return {
    subject: 'Your SaiU Return sign-in code',
    text:
      `Your code is ${code}. It works once and expires in ${minutes} minutes.\n\n` +
      'If you did not ask to sign in, you can ignore this message. Nobody can use ' +
      'the code without it reaching this mailbox.',
  };
}

module.exports = { send, signInCode };
