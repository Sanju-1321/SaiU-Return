/**
 * Our own transactional templates: one brand, one layout, inline CSS (mail
 * clients ignore <style>), a plain-text twin for every message, and absolute
 * links so a tap lands on the right page.
 *
 * Rules that matter: never put a handover code in an email, never put a
 * verification answer in an email, and always give the reader one clear action.
 */
import { absolute } from '../site';

type Body = { heading: string; lines: string[]; action?: { label: string; href: string }; note?: string };

const BRAND = 'SaiU Return';
const INK = '#191140';
const MUTED = '#6b6389';
const LINE = '#e9e3fb';

function layout({ heading, lines, action, note }: Body): string {
  const paragraphs = lines
    .map(
      (line) =>
        `<p style="margin:0 0 14px;font-size:16px;line-height:1.55;color:${INK}">${line}</p>`,
    )
    .join('');

  const button = action
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 6px"><tr>
         <td style="border-radius:12px;background:#6d28d9">
           <a href="${action.href}" style="display:inline-block;padding:13px 22px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px">${action.label}</a>
         </td></tr></table>
       <p style="margin:0 0 14px;font-size:13px;color:${MUTED};word-break:break-all">${action.href}</p>`
    : '';

  const footerNote = note
    ? `<p style="margin:0 0 10px;font-size:13px;line-height:1.5;color:${MUTED}">${note}</p>`
    : '';

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${heading}</title></head>
<body style="margin:0;padding:0;background:#fbf9ff">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fbf9ff;padding:24px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid ${LINE};border-radius:18px;overflow:hidden">
        <tr><td style="padding:22px 26px 0">
          <div style="font-family:'Segoe UI',system-ui,-apple-system,sans-serif;font-size:18px;font-weight:800;color:${INK}">
            SaiU <span style="color:#6d28d9">Return</span>
          </div>
          <div style="height:3px;width:56px;background:linear-gradient(90deg,#6d28d9,#db2777);border-radius:3px;margin-top:10px"></div>
        </td></tr>
        <tr><td style="padding:20px 26px 4px">
          <h1 style="margin:0 0 14px;font-family:'Segoe UI',system-ui,-apple-system,sans-serif;font-size:24px;line-height:1.2;color:${INK}">${heading}</h1>
          ${paragraphs}
          ${button}
        </td></tr>
        <tr><td style="padding:8px 26px 24px">
          ${footerNote}
          <p style="margin:0;padding-top:14px;border-top:1px solid ${LINE};font-size:12px;line-height:1.5;color:${MUTED}">
            ${BRAND} · Sai University lost and found<br>
            Never pay to get an item back. Collect it at the security desk in person.<br>
            <a href="${absolute('/legal/privacy')}" style="color:#6d28d9;text-decoration:none">Privacy</a> ·
            <a href="${absolute('/legal/retention')}" style="color:#6d28d9;text-decoration:none">Retention</a>
          </p>
        </td></tr>
      </table>
      <div style="max-width:560px;margin:12px auto 0;font-size:11px;color:#8b83a8;font-family:'Segoe UI',system-ui,sans-serif;text-align:center">
        Sent by ${BRAND} because someone used this address on the campus lost and found.
      </div>
    </td></tr>
  </table>
</body></html>`;
}

const text = (lines: string[], action?: { label: string; href: string }, note?: string) =>
  [...lines, action ? `\n${action.label}: ${action.href}` : '', note ? `\n${note}` : '']
    .filter(Boolean)
    .join('\n\n');

export type Email = { subject: string; html: string; text: string };

export function signInCodeEmail(code: string, minutes: number): Email {
  const digits = code.split('').join(' ');
  return {
    subject: `${code} is your SaiU Return code`,
    html: layout({
      heading: 'Your sign-in code',
      lines: [
        `<span style="display:inline-block;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:32px;font-weight:800;letter-spacing:8px;color:#4c1d95;background:#f2ecff;border-radius:12px;padding:10px 16px">${digits}</span>`,
        `This code works once and expires in ${minutes} minutes.`,
        'If you did not ask to sign in, ignore this email — nobody can use the code without it reaching this mailbox.',
      ],
      action: { label: 'Enter the code', href: absolute('/auth/signin') },
      note: 'We never ask for this code by phone, chat or email.',
    }),
    text: text(
      [`Your SaiU Return sign-in code is ${code}.`, `It works once and expires in ${minutes} minutes.`,
        'If you did not ask to sign in, ignore this message.'],
      { label: 'Enter the code', href: absolute('/auth/signin') },
    ),
  };
}

export function claimReceivedEmail(opts: { claimRef: string; itemTitle: string; itemRef: string }): Email {
  return {
    subject: `Claim ${opts.claimRef} received — ${opts.itemTitle}`,
    html: layout({
      heading: 'We have your claim',
      lines: [
        `Your claim <strong>${opts.claimRef}</strong> on <strong>${opts.itemTitle}</strong> (${opts.itemRef}) is with the security desk.`,
        'Staff compare your answer with what the finder told us. You will get another email the moment it is decided.',
        'Nothing is released until you show the handover code at the desk with your student ID.',
      ],
      action: { label: 'Follow this claim', href: absolute(`/claims/${opts.claimRef}`) },
      note: 'Never pay to get an item back — anything asking for money is a scam.',
    }),
    text: text(
      [`Claim ${opts.claimRef} on ${opts.itemTitle} (${opts.itemRef}) is with the security desk.`,
        'You will get another email when it is decided.'],
      { label: 'Follow this claim', href: absolute(`/claims/${opts.claimRef}`) },
    ),
  };
}

export function claimApprovedEmail(opts: { claimRef: string; itemTitle: string }): Email {
  return {
    subject: `Approved — collect your ${opts.itemTitle}`,
    html: layout({
      heading: 'Your claim is approved',
      lines: [
        `Claim <strong>${opts.claimRef}</strong> for <strong>${opts.itemTitle}</strong> was approved.`,
        'Open the claim to see your six-character handover code. It is shown <strong>once</strong> — note it down or keep the page open.',
        'Bring your student ID to the desk and read the code to staff. They type it in and the item is yours.',
      ],
      action: { label: 'Show my handover code', href: absolute(`/claims/${opts.claimRef}`) },
      note: 'The code is not in this email, on purpose. Anyone with it could collect your item.',
    }),
    text: text(
      [`Claim ${opts.claimRef} for ${opts.itemTitle} was approved.`,
        'Open the claim to see your handover code — it is shown once. Bring your student ID to the desk.'],
      { label: 'Show my handover code', href: absolute(`/claims/${opts.claimRef}`) },
      'The code is not in this email, on purpose.',
    ),
  };
}

export function claimRejectedEmail(opts: { claimRef: string; itemTitle: string; reason: string }): Email {
  return {
    subject: `Claim ${opts.claimRef} was not approved`,
    html: layout({
      heading: 'We could not approve this claim',
      lines: [
        `Claim <strong>${opts.claimRef}</strong> for <strong>${opts.itemTitle}</strong> was not approved.`,
        `Reason: ${opts.reason}.`,
        'If you have more proof — a photo of you with it, the receipt, a detail only you would know — you can start a new claim from the item page.',
      ],
      action: { label: 'Browse the board', href: absolute('/browse') },
    }),
    text: text(
      [`Claim ${opts.claimRef} for ${opts.itemTitle} was not approved.`, `Reason: ${opts.reason}.`,
        'With more proof you can start a new claim from the item page.'],
      { label: 'Browse the board', href: absolute('/browse') },
    ),
  };
}

export function handoverConfirmedEmail(opts: { itemTitle: string; itemRef: string; claimRef: string }): Email {
  return {
    subject: `Collected — ${opts.itemTitle}`,
    html: layout({
      heading: 'That is it, it is yours',
      lines: [
        `<strong>${opts.itemTitle}</strong> (${opts.itemRef}) was handed over against claim ${opts.claimRef}.`,
        'The record is closed. If something about the handover looks wrong, tell the security desk with the reference code.',
      ],
      action: { label: 'See the board', href: absolute('/browse') },
    }),
    text: text(
      [`${opts.itemTitle} (${opts.itemRef}) was handed over against claim ${opts.claimRef}.`,
        'The record is closed.'],
      { label: 'See the board', href: absolute('/browse') },
    ),
  };
}

export function finderThanksEmail(opts: { itemTitle: string; itemRef: string }): Email {
  return {
    subject: `Your hand-in paid off — ${opts.itemTitle}`,
    html: layout({
      heading: 'Someone got their item back',
      lines: [
        `The <strong>${opts.itemTitle}</strong> you handed in (${opts.itemRef}) has been collected by its owner.`,
        'You did not have to do that. Thank you — it is the whole reason this board works.',
      ],
      action: { label: 'Hand in something else', href: absolute('/report/found') },
    }),
    text: text(
      [`The ${opts.itemTitle} you handed in (${opts.itemRef}) has been collected by its owner. Thank you.`],
      { label: 'Hand in something else', href: absolute('/report/found') },
    ),
  };
}
