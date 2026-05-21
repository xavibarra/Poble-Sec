-- ============================================================
-- MIGRACIÓ v2 — executar al SQL Editor de Supabase
-- ============================================================

-- 1. Permetre 'ambdues' al camp event de transactions
ALTER TABLE transactions DROP CONSTRAINT IF EXISTS transactions_event_check;
ALTER TABLE transactions ADD CONSTRAINT transactions_event_check
  CHECK (event IN ('nit_pa_tomaquet', 'sant_joan', 'ambdues'));

-- 2. Taula de patrocinadors
CREATE TABLE IF NOT EXISTS sponsors (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  amount      numeric(12, 2) NOT NULL CHECK (amount > 0),
  event       text NOT NULL CHECK (event IN ('nit_pa_tomaquet', 'sant_joan', 'ambdues')),
  collected   boolean NOT NULL DEFAULT false,
  notes       text,
  date        date NOT NULL DEFAULT CURRENT_DATE,
  created_at  timestamptz DEFAULT now()
);

ALTER TABLE sponsors ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public access sponsors"
  ON sponsors FOR ALL USING (true) WITH CHECK (true);

-- 3. Taula de pressupost
CREATE TABLE IF NOT EXISTS budget_items (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type        text NOT NULL CHECK (type IN ('cobro', 'gasto')),
  description text NOT NULL,
  amount      numeric(12, 2) NOT NULL CHECK (amount > 0),
  category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  event       text NOT NULL CHECK (event IN ('nit_pa_tomaquet', 'sant_joan', 'ambdues')),
  created_at  timestamptz DEFAULT now()
);

ALTER TABLE budget_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public access budget_items"
  ON budget_items FOR ALL USING (true) WITH CHECK (true);
