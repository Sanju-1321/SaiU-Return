-- Demo content for SaiU Return. Idempotent: every insert is guarded by a
-- unique key, so running it twice changes nothing.
-- Accounts are demo only — delete them from /admin → Users before a real launch.

insert into users (id, email, name, role, verified_at) values
  ('11111111-1111-1111-1111-111111111101', 'aarav.menon@saiuniversity.edu.in', 'Aarav Menon', 'student', now()),
  ('11111111-1111-1111-1111-111111111102', 'priya.rao@saiuniversity.edu.in', 'Priya Rao', 'student', now()),
  ('11111111-1111-1111-1111-111111111103', 'karan.iyer@saiuniversity.edu.in', 'Karan Iyer', 'student', now()),
  ('11111111-1111-1111-1111-111111111104', 'security.desk@saiuniversity.edu.in', 'Security Desk', 'staff', now()),
  ('11111111-1111-1111-1111-111111111105', 'admin@saiuniversity.edu.in', 'Campus Admin', 'admin', now())
on conflict (email) do nothing;

insert into items (ref_code, type, status, title, category, zone, spot, event_date, public_description,
                   verification_question, verification_answer, private_notes, sensitive_hidden_photo,
                   custody_label, reporter_id, reporter_contact, alerts_opt_in, created_at, expires_at, recovered_at)
values
  ('LF-2026-0001','found','recovered','Black wireless earbuds in a charging case','electronics','Central Library — 2nd floor','Quiet study desks by the north windows', current_date - 12, 'Matte black earbuds in an open case. Small sticker on the back of the case.', 'What is the custom Bluetooth name of the case?', 'Aarav’s AirPods', null, false, 'Main Security Desk (Student Union 104)', '11111111-1111-1111-1111-111111111101', 'aarav.menon@saiuniversity.edu.in', false, now() - interval '12 days', now() + interval '48 days', now() - interval '10 days'),
  ('LF-2026-0002','found','recovered','Blue steel water bottle with a dented base','bottle','Cafeteria / Food Court','Table near the juice counter', current_date - 9, 'One-litre steel bottle, dark blue, a dent on the base and a faded sticker.', 'What is written on the sticker?', 'Chess club 2025', null, false, 'Main Security Desk (Student Union 104)', '11111111-1111-1111-1111-111111111102', 'priya.rao@saiuniversity.edu.in', false, now() - interval '9 days', now() + interval '51 days', now() - interval '7 days'),
  ('LF-2026-0003','found','claim_approved','Grey hoodie, size M','clothing','Sports Complex','Bleachers, east side', current_date - 6, 'Plain grey hoodie, drawstring missing on the left side. Faint smell of chlorine.', 'What is printed inside the collar?', 'SaiU Sports 2024', null, false, 'Main Security Desk (Student Union 104)', '11111111-1111-1111-1111-111111111103', 'karan.iyer@saiuniversity.edu.in', false, now() - interval '6 days', now() + interval '54 days', null),
  ('LF-2026-0004','found','claim_pending','Samsung phone, black, cracked corner','phone','Hostel Block C','Common room sofa', current_date - 4, 'Black phone with a cracked top-right corner and a transparent case. Screen locked.', 'What is the lock screen wallpaper?', 'A photo of a black labrador', null, false, 'Main Security Desk (Student Union 104)', '11111111-1111-1111-1111-111111111102', 'priya.rao@saiuniversity.edu.in', false, now() - interval '4 days', now() + interval '56 days', null),
  ('LF-2026-0005','found','available','Bunch of three keys with a red tag','keys','Lecture Hall Complex','Lecture Hall 2, third row', current_date - 5, 'Three keys on a steel ring, red plastic tag with a number in marker.', 'What number is on the tag?', 'B-14', null, false, 'Main Security Desk (Student Union 104)', '11111111-1111-1111-1111-111111111101', 'aarav.menon@saiuniversity.edu.in', false, now() - interval '5 days', now() + interval '55 days', null),
  ('LF-2026-0006','found','available','Brown leather wallet, no cash inside','other','Main Gate','Near the visitor register', current_date - 4, 'Brown bi-fold wallet. Cards and cash were removed at the desk and logged separately.', 'What is embossed on the inside flap?', 'Initials A.M.', 'Wallet logged with security; cards held separately.', false, 'Main Security Desk (Student Union 104)', '11111111-1111-1111-1111-111111111104', 'security.desk@saiuniversity.edu.in', false, now() - interval '4 days', now() + interval '56 days', null),
  ('LF-2026-0007','found','available','Prescription glasses in a hard case','other','Central Library — ground floor','Reference section, table 4', current_date - 3, 'Black rectangular frames in a dark blue hard case with a cleaning cloth.', 'What is the power written on the left arm?', '-2.25', null, false, 'Main Security Desk (Student Union 104)', '11111111-1111-1111-1111-111111111103', 'karan.iyer@saiuniversity.edu.in', false, now() - interval '3 days', now() + interval '57 days', null),
  ('LF-2026-0008','found','available','Casio digital watch, black strap','jewellery','Hostel Block D','Washroom sink, first floor', current_date - 3, 'Black resin strap, digital display, small scratch on the glass.', 'What time is the alarm set to?', '06:30', null, false, 'Main Security Desk (Student Union 104)', '11111111-1111-1111-1111-111111111102', 'priya.rao@saiuniversity.edu.in', false, now() - interval '3 days', now() + interval '57 days', null),
  ('LF-2026-0009','found','available','Notebook with handwritten physics notes','books','Academic Block B','Room B-101', current_date - 2, 'Spiral notebook, blue cover, filled with derivations and a name inside.', 'What is the name written inside the front cover?', 'Aarav M.', null, false, 'Main Security Desk (Student Union 104)', '11111111-1111-1111-1111-111111111101', 'aarav.menon@saiuniversity.edu.in', false, now() - interval '2 days', now() + interval '58 days', null),
  ('LF-2026-0010','found','available','Navy blue backpack, broken zip pull','bag','Cafeteria / Food Court','Chair by the west window', current_date - 2, 'Navy backpack, one zip pull missing, a bottle pocket on the side.', 'What is inside the front pocket?', 'A red pen and a bus pass', null, false, 'Main Security Desk (Student Union 104)', '11111111-1111-1111-1111-111111111103', 'karan.iyer@saiuniversity.edu.in', false, now() - interval '2 days', now() + interval '58 days', null),
  ('LF-2026-0011','found','available','Badminton racket in a black cover','sports','Sports Complex','Court 2, near the net', current_date - 1, 'Yonex racket, black cover, grip tape worn at the top.', 'What colour is the grip tape?', 'Yellow', null, false, 'Main Security Desk (Student Union 104)', '11111111-1111-1111-1111-111111111102', 'priya.rao@saiuniversity.edu.in', false, now() - interval '1 day', now() + interval '59 days', null),
  ('LF-2026-0012','found','available','White USB-C charger with a frayed cable','electronics','Academic Block A','Seminar hall, front row', current_date - 1, 'White 65 W charger, cable frayed near the connector.', 'What is the wattage printed on it?', '65W', null, false, 'Main Security Desk (Student Union 104)', '11111111-1111-1111-1111-111111111101', 'aarav.menon@saiuniversity.edu.in', false, now() - interval '1 day', now() + interval '59 days', null),
  ('LF-2026-0013','found','available','Steel tiffin box, three tiers','other','Cafeteria / Food Court','Cleaning counter', current_date - 1, 'Three-tier steel tiffin with a blue rubber band around it.', 'What is in the bottom tier?', 'Nothing, it was empty', null, false, 'Main Security Desk (Student Union 104)', '11111111-1111-1111-1111-111111111103', 'karan.iyer@saiuniversity.edu.in', false, now() - interval '1 day', now() + interval '59 days', null),
  ('LF-2026-0014','found','available','Pair of blue flip-flops, size 8','clothing','Hostel Block C','Outside the shower block', current_date, 'Blue rubber flip-flops, size 8, one strap repaired with tape.', 'What colour is the tape?', 'White', null, false, 'Main Security Desk (Student Union 104)', '11111111-1111-1111-1111-111111111102', 'priya.rao@saiuniversity.edu.in', false, now(), now() + interval '60 days', null),
  ('LF-2026-0015','found','available','Scientific calculator, Casio fx-991','electronics','Lecture Hall Complex','Lecture Hall 1, last bench', current_date, 'Grey Casio calculator with a name scratched on the back.', 'What is scratched on the back?', 'P. Rao', null, false, 'Main Security Desk (Student Union 104)', '11111111-1111-1111-1111-111111111101', 'aarav.menon@saiuniversity.edu.in', false, now(), now() + interval '60 days', null),
  ('LF-2026-0016','found','quarantined','Student ID card in a clear sleeve','other','Academic Block A','Room A-204, back bench', current_date - 7, 'Card in a clear plastic sleeve with a lanyard. Held at the desk — collect in person with another photo ID.', 'What is the name on the card?', 'Verified in person at the desk', 'ID document: verified in person, never photographed.', true, 'Main Security Desk (Student Union 104)', '11111111-1111-1111-1111-111111111104', 'security.desk@saiuniversity.edu.in', false, now() - interval '7 days', now() + interval '53 days', null),
  ('LF-2026-0017','found','expired','Umbrella, black, wooden handle','other','Shuttle stop','Under the bench', current_date - 70, 'Black folding umbrella with a wooden handle and one bent rib.', 'What is scratched on the handle?', 'A small star', null, false, 'Main Security Desk (Student Union 104)', '11111111-1111-1111-1111-111111111103', 'karan.iyer@saiuniversity.edu.in', false, now() - interval '70 days', now() - interval '10 days', null),
  ('LF-2026-0018','found','available','Sports jersey, number 7, blue','clothing','Sports Complex','Changing room bench', current_date - 2, 'Blue jersey with the number 7 on the back, name faded on the inside label.', 'What name is on the inside label?', 'R. Sharma', null, false, 'Main Security Desk (Student Union 104)', '11111111-1111-1111-1111-111111111102', 'priya.rao@saiuniversity.edu.in', false, now() - interval '2 days', now() + interval '58 days', null),
  ('LF-2026-0019','lost','available','Lost: black wireless earbuds, case with a sticker','electronics','Central Library — 2nd floor', null, current_date - 11, 'Lost somewhere between the library and the cafeteria on Tuesday evening. Case has a small sticker on the back.', null, null, null, false, 'Reported lost — not held at a desk', '11111111-1111-1111-1111-111111111102', '+91 90000 00001', true, now() - interval '11 days', now() + interval '49 days', null),
  ('LF-2026-0020','lost','available','Lost: blue steel water bottle','bottle','Cafeteria / Food Court', null, current_date - 8, 'One-litre blue bottle, dented base, chess club sticker. Last seen at lunch.', null, null, null, false, 'Reported lost — not held at a desk', '11111111-1111-1111-1111-111111111101', null, true, now() - interval '8 days', now() + interval '52 days', null),
  ('LF-2026-0021','lost','available','Lost: grey hoodie after sports','clothing','Sports Complex', null, current_date - 6, 'Left on the bleachers after the evening match. Plain grey, size M.', null, null, null, false, 'Reported lost — not held at a desk', '11111111-1111-1111-1111-111111111103', '+91 90000 00002', false, now() - interval '6 days', now() + interval '54 days', null),
  ('LF-2026-0022','lost','available','Lost: bunch of keys with a red tag','keys','Lecture Hall Complex', null, current_date - 5, 'Three keys, red tag, lost during the 11 am lecture.', null, null, null, false, 'Reported lost — not held at a desk', '11111111-1111-1111-1111-111111111102', null, true, now() - interval '5 days', now() + interval '55 days', null),
  ('LF-2026-0023','lost','available','Lost: prescription glasses, black frames','other','Central Library — ground floor', null, current_date - 3, 'Left on a table in the reference section. Black rectangular frames.', null, null, null, false, 'Reported lost — not held at a desk', '11111111-1111-1111-1111-111111111101', null, false, now() - interval '3 days', now() + interval '57 days', null),
  ('LF-2026-0024','lost','available','Lost: silver hoop earring near the food court','jewellery','Cafeteria / Food Court', null, current_date - 1, 'One silver hoop earring, small, lost around the payment counter at lunch.', null, null, null, false, 'Reported lost — not held at a desk', '11111111-1111-1111-1111-111111111103', null, false, now() - interval '1 day', now() + interval '59 days', null)
on conflict (ref_code) do nothing;

insert into claims (ref_code, item_id, claimant_id, answer, extra_proof, status, reason_code, handover_code,
                    handover_code_seen_at, created_at, decided_at, decided_by, recovered_at)
select 'CLM-0001', i.id, '11111111-1111-1111-1111-111111111101', 'Aarav’s AirPods', null, 'handover_confirmed', null, 'K7M2QP', now() - interval '10 days', now() - interval '12 days', now() - interval '11 days', '11111111-1111-1111-1111-111111111104', now() - interval '10 days'
  from items i where i.ref_code = 'LF-2026-0001' on conflict (ref_code) do nothing;

insert into claims (ref_code, item_id, claimant_id, answer, extra_proof, status, reason_code, handover_code,
                    handover_code_seen_at, created_at, decided_at, decided_by, recovered_at)
select 'CLM-0002', i.id, '11111111-1111-1111-1111-111111111102', 'Chess club 2025', 'Photo of the bottle on my desk', 'handover_confirmed', null, 'R4TN8X', now() - interval '7 days', now() - interval '9 days', now() - interval '8 days', '11111111-1111-1111-1111-111111111104', now() - interval '7 days'
  from items i where i.ref_code = 'LF-2026-0002' on conflict (ref_code) do nothing;

insert into claims (ref_code, item_id, claimant_id, answer, extra_proof, status, reason_code, handover_code,
                    handover_code_seen_at, created_at, decided_at, decided_by, recovered_at)
select 'CLM-0003', i.id, '11111111-1111-1111-1111-111111111103', 'SaiU Sports 2024', null, 'approved', null, 'B9WQ3D', null, now() - interval '2 days', now() - interval '1 day', '11111111-1111-1111-1111-111111111104', null
  from items i where i.ref_code = 'LF-2026-0003' on conflict (ref_code) do nothing;

insert into claims (ref_code, item_id, claimant_id, answer, extra_proof, status, reason_code, handover_code,
                    handover_code_seen_at, created_at, decided_at, decided_by, recovered_at)
select 'CLM-0004', i.id, '11111111-1111-1111-1111-111111111102', 'Yellow', null, 'submitted', null, null, null, now() - interval '1 day', null, null, null
  from items i where i.ref_code = 'LF-2026-0004' on conflict (ref_code) do nothing;

insert into claims (ref_code, item_id, claimant_id, answer, extra_proof, status, reason_code, handover_code,
                    handover_code_seen_at, created_at, decided_at, decided_by, recovered_at)
select 'CLM-0005', i.id, '11111111-1111-1111-1111-111111111103', 'Not sure, it looked like mine', null, 'rejected', 'answer_mismatch', null, null, now() - interval '3 days', now() - interval '2 days', '11111111-1111-1111-1111-111111111104', null
  from items i where i.ref_code = 'LF-2026-0005' on conflict (ref_code) do nothing;

-- Aggregate events so the funnel and metrics are not blank on day one.
insert into events (name, props, created_at)
select 'item_reported_found', '{"category":"electronics","zone":"Central Library — 2nd floor","hasPhoto":false}'::jsonb, now() - (n || ' days')::interval
  from generate_series(1, 18) as n
 where not exists (select 1 from events where name = 'item_reported_found');
insert into events (name, props, created_at)
select 'claim_submitted', '{}'::jsonb, now() - (n || ' days')::interval from generate_series(1, 5) as n
 where not exists (select 1 from events where name = 'claim_submitted');
insert into events (name, props, created_at)
select 'handover_confirmed', '{}'::jsonb, now() - (n || ' days')::interval from generate_series(1, 2) as n
 where not exists (select 1 from events where name = 'handover_confirmed');

-- Keep generated reference codes ahead of the demo rows.
select setval('item_ref_seq', greatest(100, (select count(*) + 1 from items)));
select setval('claim_ref_seq', greatest(100, (select count(*) + 1 from claims)));
