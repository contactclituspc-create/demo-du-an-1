import fs from 'fs';
import path from 'path';
import { DBClient } from './index.js';

export async function runMigrations(db: DBClient): Promise<void> {
  console.log(`[Migrations] Starting database schema migrations (isPostgres: ${db.isPostgres})...`);

  if (db.isPostgres) {
    const migrationPath = path.resolve(process.cwd(), '../supabase/migrations/001_initial_schema.sql');
    let sql = '';
    if (fs.existsSync(migrationPath)) {
      sql = fs.readFileSync(migrationPath, 'utf8');
    } else {
      const localPath = path.resolve(process.cwd(), 'supabase/migrations/001_initial_schema.sql');
      if (fs.existsSync(localPath)) {
        sql = fs.readFileSync(localPath, 'utf8');
      }
    }

    if (sql) {
      await db.execute(sql);
      const pgAlterStatements = [
        `ALTER TABLE merchants ADD COLUMN IF NOT EXISTS address_translations JSONB`,
        `ALTER TABLE branches ADD COLUMN IF NOT EXISTS translations JSONB`,
        `ALTER TABLE branches ADD COLUMN IF NOT EXISTS address_translations JSONB`,
      ];
      for (const stmt of pgAlterStatements) {
        try {
          await db.execute(stmt);
        } catch {
          // Column already exists or ignored safely
        }
      }
      console.log('[Migrations] Supabase PostgreSQL migrations applied successfully.');
      return;
    }
  }

  // SQLite Schema DDL
  const sqliteDDL = `
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      phone TEXT UNIQUE,
      email TEXT UNIQUE,
      full_name TEXT,
      avatar_url TEXT,
      preferred_locale TEXT DEFAULT 'vi',
      status TEXT DEFAULT 'ACTIVE',
      pin_hash TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      translations TEXT NOT NULL DEFAULT '{"vi": "", "en": "", "zh": ""}',
      icon TEXT,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS merchants (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
      translations TEXT NOT NULL DEFAULT '{"vi": "", "en": "", "zh": ""}',
      status TEXT DEFAULT 'ACTIVE',
      address TEXT,
      address_translations TEXT,
      cover_image TEXT,
      phone TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS branches (
      id TEXT PRIMARY KEY,
      merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      translations TEXT,
      address TEXT,
      address_translations TEXT,
      phone TEXT,
      counter_qr_token TEXT UNIQUE,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS role_assignments (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      merchant_id TEXT REFERENCES merchants(id) ON DELETE CASCADE,
      branch_id TEXT REFERENCES branches(id) ON DELETE CASCADE,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS member_wallets (
      id TEXT PRIMARY KEY,
      user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      balance REAL DEFAULT 0.00,
      promotional_balance REAL DEFAULT 0.00,
      status TEXT DEFAULT 'ACTIVE',
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS wallet_ledger_entries (
      id TEXT PRIMARY KEY,
      wallet_id TEXT NOT NULL REFERENCES member_wallets(id) ON DELETE RESTRICT,
      entry_type TEXT NOT NULL,
      amount REAL NOT NULL,
      promotional_amount REAL DEFAULT 0.00,
      balance_after REAL NOT NULL,
      promotional_after REAL NOT NULL,
      reference_type TEXT NOT NULL,
      reference_id TEXT,
      description TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS topup_packages (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      translations TEXT NOT NULL DEFAULT '{"vi": "", "en": "", "zh": ""}',
      amount REAL NOT NULL,
      bonus_amount REAL DEFAULT 0.00,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS topup_orders (
      id TEXT PRIMARY KEY,
      order_code TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      package_id TEXT REFERENCES topup_packages(id) ON DELETE SET NULL,
      amount REAL NOT NULL,
      bonus_amount REAL DEFAULT 0.00,
      status TEXT DEFAULT 'PENDING',
      payment_method TEXT DEFAULT 'SEPAY_VIETQR',
      sepay_reference TEXT,
      expires_at TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS payment_intents (
      id TEXT PRIMARY KEY,
      intent_code TEXT UNIQUE NOT NULL,
      qr_token_hash TEXT,
      payer_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
      branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
      gross_amount REAL NOT NULL,
      member_discount REAL DEFAULT 0.00,
      payable_amount REAL NOT NULL,
      platform_fee REAL DEFAULT 0.00,
      merchant_net_amount REAL NOT NULL,
      status TEXT DEFAULT 'PENDING',
      expires_at TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payment_transactions (
      id TEXT PRIMARY KEY,
      transaction_code TEXT UNIQUE NOT NULL,
      intent_id TEXT REFERENCES payment_intents(id) ON DELETE SET NULL,
      payer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE RESTRICT,
      branch_id TEXT NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
      gross_amount REAL NOT NULL,
      member_discount REAL DEFAULT 0.00,
      payable_amount REAL NOT NULL,
      platform_fee REAL DEFAULT 0.00,
      merchant_net_amount REAL NOT NULL,
      status TEXT DEFAULT 'CONFIRMED',
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS commission_rules (
      id TEXT PRIMARY KEY,
      rule_type TEXT NOT NULL,
      category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
      merchant_id TEXT REFERENCES merchants(id) ON DELETE SET NULL,
      percentage REAL DEFAULT 0.00,
      fixed_amount REAL DEFAULT 0.00,
      min_amount REAL DEFAULT 0.00,
      max_amount REAL,
      is_active INTEGER DEFAULT 1,
      priority INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settlement_batches (
      id TEXT PRIMARY KEY,
      batch_code TEXT UNIQUE NOT NULL,
      merchant_id TEXT NOT NULL REFERENCES merchants(id) ON DELETE RESTRICT,
      period_start TEXT NOT NULL,
      period_end TEXT NOT NULL,
      total_transactions INTEGER DEFAULT 0,
      total_gross REAL DEFAULT 0.00,
      total_net REAL DEFAULT 0.00,
      status TEXT DEFAULT 'DRAFT',
      audit_note TEXT,
      reviewed_by TEXT,
      reviewed_at TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reconciliation_items (
      id TEXT PRIMARY KEY,
      batch_id TEXT NOT NULL REFERENCES settlement_batches(id) ON DELETE CASCADE,
      transaction_code TEXT NOT NULL,
      internal_amount REAL NOT NULL,
      bank_amount REAL NOT NULL,
      status TEXT DEFAULT 'MATCHED',
      notes TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_events (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      before_state TEXT,
      after_state TEXT,
      ip_address TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS otp_codes (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      phone TEXT,
      otp TEXT NOT NULL,
      purpose TEXT DEFAULT 'LOGIN',
      attempts INTEGER DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS member_qr_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_code TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL,
      is_used INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);
    CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    CREATE INDEX IF NOT EXISTS idx_topup_orders_code ON topup_orders(order_code);
    CREATE INDEX IF NOT EXISTS idx_payment_intents_code ON payment_intents(intent_code);
  `;

  // Split and execute statement by statement
  const statements = sqliteDDL
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0);

  for (const stmt of statements) {
    await db.execute(stmt);
  }

  // Safe incremental column migrations for existing local SQLite databases
  const alterStatements = [
    `ALTER TABLE settlement_batches ADD COLUMN audit_note TEXT`,
    `ALTER TABLE settlement_batches ADD COLUMN reviewed_by TEXT`,
    `ALTER TABLE settlement_batches ADD COLUMN reviewed_at TEXT`,
    `ALTER TABLE branches ADD COLUMN translations TEXT`,
    `ALTER TABLE branches ADD COLUMN address_translations TEXT`,
    `ALTER TABLE merchants ADD COLUMN address_translations TEXT`,
    `CREATE TABLE IF NOT EXISTS withdraw_requests (
      id TEXT PRIMARY KEY,
      merchant_id TEXT NOT NULL,
      requested_by TEXT,
      amount REAL NOT NULL DEFAULT 0,
      bank_name TEXT,
      bank_account TEXT,
      status TEXT DEFAULT 'PENDING',
      note TEXT,
      reviewed_by TEXT,
      reviewed_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )`,
  ];
  for (const alterSql of alterStatements) {
    try {
      await db.execute(alterSql);
    } catch {
      // Column already exists
    }
  }

  console.log('[Migrations] SQLite tables and indexes initialized successfully.');
}
