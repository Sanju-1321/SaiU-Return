import Link from 'next/link';
import { Lock, ShieldCheck } from 'lucide-react';

export const metadata = { title: 'Privacy notice' };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <span className="grid size-11 place-items-center rounded-xl bg-primary-wash text-primary"><ShieldCheck className="size-5" /></span>
        <h1 className="mt-3 text-3xl sm:text-4xl">Privacy, in <span className="gradient-text">plain language</span></h1>
        <p className="mt-2 text-sm text-ink-soft">
          We hold your university email, your listings, your claims and photos with the location data removed. Nothing else.
        </p>
      </header>

      <section className="rounded-2xl border border-line bg-white p-5">
        <h2 className="text-lg">What we collect and why</h2>
        <ul className="mt-3 space-y-2 text-sm text-ink-soft">
          <li><strong>University email</strong> — to sign you in and to contact you about your own listings and claims. Other domains are refused.</li>
          <li><strong>Listing details</strong> — what the item is, where and when it was lost or found, and a description. Published.</li>
          <li><strong>Proof question and answer</strong> — the question is public, the answer is visible to desk staff and admins only.</li>
          <li><strong>Photos</strong> — GPS location, camera model and capture time are stripped before the file is stored.</li>
          <li><strong>Claims</strong> — your answer, extra proof and the decision. Kept as the record of who received the item.</li>
          <li><strong>Events</strong> — aggregate counters. No contact details, no search strings.</li>
        </ul>
      </section>

      <section className="rounded-2xl border border-line bg-white p-5">
        <h2 className="text-lg">What we never collect</h2>
        <ul className="mt-3 space-y-2 text-sm text-ink-soft">
          <li>Aadhaar, PAN, ID scans or your address. A found ID document goes to the desk and to the issuing authority — never photographed or listed.</li>
          <li>Passwords. Sign-in is a one-time code.</li>
          <li>Payment details. <strong>Never pay to get an item back</strong> — anything asking for money is a scam.</li>
        </ul>
      </section>

      <section className="rounded-2xl border border-line bg-white p-5">
        <h2 className="text-lg">Who sees what</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {[
            { title: 'Everyone', body: 'Title, category, zone, date, description, the proof question, the desk holding it, and the photo unless the finder hid it.' },
            { title: 'You', body: 'Your own claims, and the handover code once.' },
            { title: 'Desk + admin', body: 'The proof answer, the finder contact and internal notes. Every staff action is logged.' },
          ].map((row) => (
            <div key={row.title} className="rounded-xl border border-line bg-canvas p-3">
              <p className="text-[12px] font-bold uppercase tracking-wider text-primary">{row.title}</p>
              <p className="mt-1 text-[13px] text-ink-soft">{row.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="report" className="rounded-2xl border border-line bg-white p-5">
        <h2 className="text-lg">Report a problem</h2>
        <p className="mt-2 text-sm text-ink-soft">
          Report a listing, a claim or a message that looks wrong at the security desk in person, or email the desk with the reference code.
          Do not reply to anyone asking for money.
        </p>
      </section>

      <section className="rounded-2xl border border-line bg-white p-5">
        <h2 className="text-lg">Your choices</h2>
        <ul className="mt-3 space-y-2 text-sm text-ink-soft">
          <li>Match alerts are a separate opt-in when you post a lost report.</li>
          <li>Ask the desk to delete a listing or claim record; the <Link className="font-semibold text-primary hover:underline" href="/legal/retention">retention page</Link> says how long we keep things.</li>
          <li>Withdraw a claim at any time before the handover.</li>
        </ul>
      </section>

      <p className="flex items-start gap-2 rounded-xl border border-line bg-white p-4 text-[12px] text-muted">
        <Lock className="mt-0.5 size-4 shrink-0" />
        This page is practical guidance and must match what the code does. Before a public launch, have the university&apos;s counsel confirm it
        against the DPDP Act and the institution&apos;s own policy.
      </p>
    </div>
  );
}
