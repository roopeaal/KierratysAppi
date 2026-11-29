-- Apply after 0001. Keep existing published versions and their source snapshots intact.
BEGIN;

INSERT INTO rule_sources (id, organization, title, source_url, checked_at, verification_status, license_snapshot) VALUES
  ('00000000-0000-4000-8000-000000000103', 'Suomen Palautuspakkaus Oy (Palpa)', 'Checking deposit eligibility',
   'https://www.palpa.fi/for-consumers/faq/', '2026-11-27', 'verified', '{"reuse":"link-and-paraphrase"}'),
  ('00000000-0000-4000-8000-000000000104', 'Suomen Pakkauskierrätys RINKI Oy', 'Hazardous residues and nonempty aerosol packaging',
   'https://rinkiin.fi/lajittelu-kotona/usein-kysyttya/', '2026-11-27', 'verified', '{"reuse":"link-and-paraphrase"}')
ON CONFLICT (id) DO NOTHING;

-- This is a safety referral, not an assertion about a particular collection site.
INSERT INTO sorting_rules (id, region_id, destination_id, lifecycle_status) VALUES
  ('fi.packaging.hazardous-residue', 'FI', NULL, 'published')
ON CONFLICT (id) DO NOTHING;

INSERT INTO sorting_rule_versions (id, sorting_rule_id, version, rule_source_id, rule_definition, effective_from, published_at) VALUES
  ('00000000-0000-4000-8000-000000000206', 'fi.deposit.palpa', 'fi-palpa-2026-11-27.1', '00000000-0000-4000-8000-000000000103',
   '{"when":{"deposit_return_status":"yes","shapes":["bottle","can"],"deposit_evidence":["verified","manufacturer","user_confirmed"]},"requires_user_check_when_unknown":true}', '2026-11-27', '2026-11-27T00:00:00Z'),
  ('00000000-0000-4000-8000-000000000207', 'fi.packaging.hazardous-residue', 'fi-rinki-hazard-2026-11-27.1', '00000000-0000-4000-8000-000000000104',
   '{"when_any":{"hazardous_residue":"yes","pressurized":"yes"},"blocks_ordinary_collection":true}', '2026-11-27', '2026-11-27T00:00:00Z')
ON CONFLICT (sorting_rule_id, version) DO NOTHING;

COMMIT;
