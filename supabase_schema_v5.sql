-- ============================================================
-- MIGRACIÓ v5 — executar al SQL Editor de Supabase
-- ============================================================

CREATE TABLE IF NOT EXISTS ajuntament_items (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  description text NOT NULL,
  amount      numeric(12, 2) NOT NULL CHECK (amount > 0),
  event       text NOT NULL CHECK (event IN ('nit_pa_tomaquet', 'sant_joan', 'ambdues')),
  paid        boolean NOT NULL DEFAULT false,
  date        date NOT NULL DEFAULT CURRENT_DATE,
  notes       text,
  created_at  timestamptz DEFAULT now()
);

ALTER TABLE ajuntament_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public access ajuntament_items"
  ON ajuntament_items FOR ALL USING (true) WITH CHECK (true);
