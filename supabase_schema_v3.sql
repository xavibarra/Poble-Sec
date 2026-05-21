-- ============================================================
-- MIGRACIÓ v3 — executar al SQL Editor de Supabase
-- ============================================================

-- 1. Afegir camp mètode de pagament a transactions
ALTER TABLE transactions
  ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'efectiu'
  CHECK (payment_method IN ('efectiu', 'targeta'));

-- 2. Taula de saldo inicial (una sola fila)
CREATE TABLE IF NOT EXISTS saldo_inicial (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  efectiu    numeric(12, 2) NOT NULL DEFAULT 0,
  bancari    numeric(12, 2) NOT NULL DEFAULT 0,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE saldo_inicial ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public access saldo_inicial"
  ON saldo_inicial FOR ALL USING (true) WITH CHECK (true);

-- 3. Inserir els saldos inicials (efectiu: 4537.50 €, banc: 2933.04 €)
INSERT INTO saldo_inicial (efectiu, bancari)
VALUES (4537.50, 2933.04);
