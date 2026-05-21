-- Run this in your Supabase SQL Editor to set up the database

-- 1. Categories
CREATE TABLE IF NOT EXISTS categories (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- 2. Transactions
CREATE TABLE IF NOT EXISTS transactions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type        text NOT NULL CHECK (type IN ('cobro', 'gasto')),
  amount      numeric(12, 2) NOT NULL CHECK (amount > 0),
  description text,
  category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  event       text NOT NULL CHECK (event IN ('nit_pa_tomaquet', 'sant_joan')),
  date        date NOT NULL DEFAULT CURRENT_DATE,
  created_at  timestamptz DEFAULT now()
);

-- 3. Enable Row Level Security (public read/write — no auth)
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public access categories"
  ON categories FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Public access transactions"
  ON transactions FOR ALL USING (true) WITH CHECK (true);

-- 4. Sample categories
INSERT INTO categories (name) VALUES
  ('Menjar i beguda'),
  ('Música i espectacles'),
  ('Decoració'),
  ('Publicitat'),
  ('Logística'),
  ('Personal'),
  ('Quotes membres'),
  ('Patrocinadors'),
  ('Venda entrades'),
  ('Altres')
ON CONFLICT DO NOTHING;
