-- ==============================================================================
-- WALLETS, WALLET TRANSFERS & TRANSACTION TAGS UPGRADE FOR SUPABASE
-- Jalankan skrip ini di Supabase Dashboard -> SQL Editor -> Run!
-- Aman dijalankan ulang (idempotent).
-- ==============================================================================

-- 1. Tambah kolom tag & wallet_id pada cashflow_transactions, serta status pada wishlists
ALTER TABLE public.cashflow_transactions
  ADD COLUMN IF NOT EXISTS tag TEXT,
  ADD COLUMN IF NOT EXISTS wallet_id TEXT;

ALTER TABLE public.wishlists
  ADD COLUMN IF NOT EXISTS status TEXT;

-- 2. Tabel master wallets (Multi-bank, e-wallet, cash)
CREATE TABLE IF NOT EXISTS public.wallets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  wallet_group TEXT NOT NULL DEFAULT 'BANK', -- 'BANK' | 'EWALLET' | 'CASH'
  balance NUMERIC(15, 2) NOT NULL DEFAULT 0,
  is_operational BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Tabel riwayat transfer antar wallet (Top-up e-wallet / tarik tunai cash)
CREATE TABLE IF NOT EXISTS public.wallet_transfers (
  id TEXT PRIMARY KEY,
  from_wallet_id TEXT NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  to_wallet_id TEXT NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  transfer_date DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Permissions & RLS
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE public.wallets TO anon, authenticated;
GRANT ALL ON TABLE public.wallet_transfers TO anon, authenticated;

ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "allow_all_wallets" ON public.wallets;
CREATE POLICY "allow_all_wallets" ON public.wallets FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

ALTER TABLE public.wallet_transfers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "allow_all_wallet_transfers" ON public.wallet_transfers;
CREATE POLICY "allow_all_wallet_transfers" ON public.wallet_transfers FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 5. Seed default wallets (aman dijalankan ulang)
INSERT INTO public.wallets (id, name, wallet_group, balance, is_operational, is_active, sort_order)
VALUES
  ('w-bca', 'BCA Utama', 'BANK', 0, true, true, 1),
  ('w-jago-main', 'Jago Main', 'BANK', 0, true, true, 2),
  ('w-jago-jajan', 'Jago Jajan', 'BANK', 0, true, true, 3),
  ('w-jago-nabung', 'Jago Nabung', 'BANK', 0, false, true, 4),
  ('w-gopay', 'GoPay', 'EWALLET', 0, true, true, 5),
  ('w-shopeepay', 'ShopeePay', 'EWALLET', 0, true, true, 6),
  ('w-cash', 'Cash / Dompet', 'CASH', 0, true, true, 7)
ON CONFLICT (id) DO NOTHING;

-- 6. Realtime publication
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.wallets;
  ALTER PUBLICATION supabase_realtime ADD TABLE public.wallet_transfers;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN others THEN NULL;
END $$;
