-- ============================================================
-- MIGRACIÓ v4 — executar al SQL Editor de Supabase
-- ============================================================

-- Taula de sessions de barres
CREATE TABLE IF NOT EXISTS barres (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  description text,
  event       text NOT NULL CHECK (event IN ('nit_pa_tomaquet', 'sant_joan', 'ambdues')),
  canvi       numeric(12, 2) NOT NULL DEFAULT 0 CHECK (canvi >= 0),
  efectiu     numeric(12, 2) NOT NULL DEFAULT 0 CHECK (efectiu >= 0),
  targeta     numeric(12, 2) NOT NULL DEFAULT 0 CHECK (targeta >= 0),
  date        date NOT NULL DEFAULT CURRENT_DATE,
  notes       text,
  created_at  timestamptz DEFAULT now()
);

ALTER TABLE barres ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public access barres"
  ON barres FOR ALL USING (true) WITH CHECK (true);
