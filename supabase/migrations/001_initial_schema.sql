-- ============================================================
-- 001_initial_schema.sql
-- Multi-service Membership & QR Payment System
-- Supabase / PostgreSQL Migration
-- ============================================================

-- Enable UUID extension if not enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. USERS TABLE
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    phone VARCHAR(20) UNIQUE,
    email VARCHAR(255) UNIQUE,
    full_name VARCHAR(255),
    avatar_url TEXT,
    preferred_locale VARCHAR(10) DEFAULT 'vi', -- 'vi', 'en', 'zh'
    status VARCHAR(20) DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED', 'BLOCKED')),
    pin_hash VARCHAR(255),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 2. CATEGORIES (Restaurant, KTV, Massage)
CREATE TABLE IF NOT EXISTS categories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(50) UNIQUE NOT NULL, -- 'RESTAURANT', 'KTV', 'MASSAGE'
    name VARCHAR(255) NOT NULL,
    translations JSONB NOT NULL DEFAULT '{"vi": "", "en": "", "zh": ""}',
    icon VARCHAR(100),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 3. MERCHANTS
CREATE TABLE IF NOT EXISTS merchants (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
    translations JSONB NOT NULL DEFAULT '{"vi": "", "en": "", "zh": ""}',
    status VARCHAR(20) DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE', 'PENDING')),
    address TEXT,
    address_translations JSONB,
    cover_image TEXT,
    phone VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 4. BRANCHES
CREATE TABLE IF NOT EXISTS branches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    merchant_id UUID NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    translations JSONB,
    address TEXT,
    address_translations JSONB,
    phone VARCHAR(50),
    counter_qr_token VARCHAR(255) UNIQUE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 5. ROLE ASSIGNMENTS
CREATE TABLE IF NOT EXISTS role_assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL CHECK (role IN ('MEMBER', 'MERCHANT_OWNER', 'MERCHANT_MANAGER', 'CASHIER', 'ADMIN')),
    merchant_id UUID REFERENCES merchants(id) ON DELETE CASCADE,
    branch_id UUID REFERENCES branches(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 6. MEMBER WALLETS
CREATE TABLE IF NOT EXISTS member_wallets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    balance NUMERIC(15, 2) DEFAULT 0.00 CHECK (balance >= 0),
    promotional_balance NUMERIC(15, 2) DEFAULT 0.00 CHECK (promotional_balance >= 0),
    status VARCHAR(20) DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'FROZEN', 'LOCKED')),
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 7. WALLET LEDGER ENTRIES (IMMUTABLE AUDIT LEDGER)
CREATE TABLE IF NOT EXISTS wallet_ledger_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    wallet_id UUID NOT NULL REFERENCES member_wallets(id) ON DELETE RESTRICT,
    entry_type VARCHAR(10) NOT NULL CHECK (entry_type IN ('CREDIT', 'DEBIT')),
    amount NUMERIC(15, 2) NOT NULL,
    promotional_amount NUMERIC(15, 2) DEFAULT 0.00,
    balance_after NUMERIC(15, 2) NOT NULL,
    promotional_after NUMERIC(15, 2) NOT NULL,
    reference_type VARCHAR(50) NOT NULL CHECK (reference_type IN ('TOPUP', 'PAYMENT', 'ADJUSTMENT', 'REFUND')),
    reference_id VARCHAR(255),
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 8. TOPUP PACKAGES
CREATE TABLE IF NOT EXISTS topup_packages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    translations JSONB NOT NULL DEFAULT '{"vi": "", "en": "", "zh": ""}',
    amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
    bonus_amount NUMERIC(15, 2) DEFAULT 0.00 CHECK (bonus_amount >= 0),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 9. TOPUP ORDERS
CREATE TABLE IF NOT EXISTS topup_orders (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    order_code VARCHAR(50) UNIQUE NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    package_id UUID REFERENCES topup_packages(id) ON DELETE SET NULL,
    amount NUMERIC(15, 2) NOT NULL,
    bonus_amount NUMERIC(15, 2) DEFAULT 0.00,
    status VARCHAR(20) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'COMPLETED', 'EXPIRED', 'FAILED')),
    payment_method VARCHAR(50) DEFAULT 'SEPAY_VIETQR',
    sepay_reference VARCHAR(255),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ
);

-- 10. PAYMENT INTENTS (Cashier -> Member or Counter QR Intent)
CREATE TABLE IF NOT EXISTS payment_intents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    intent_code VARCHAR(50) UNIQUE NOT NULL,
    qr_token_hash VARCHAR(255),
    payer_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    merchant_id UUID NOT NULL REFERENCES merchants(id) ON DELETE CASCADE,
    branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
    gross_amount NUMERIC(15, 2) NOT NULL,
    member_discount NUMERIC(15, 2) DEFAULT 0.00,
    payable_amount NUMERIC(15, 2) NOT NULL,
    platform_fee NUMERIC(15, 2) DEFAULT 0.00,
    merchant_net_amount NUMERIC(15, 2) NOT NULL,
    status VARCHAR(20) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONFIRMED', 'REJECTED', 'EXPIRED', 'CANCELLED')),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 11. PAYMENT TRANSACTIONS
CREATE TABLE IF NOT EXISTS payment_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    transaction_code VARCHAR(50) UNIQUE NOT NULL,
    intent_id UUID REFERENCES payment_intents(id) ON DELETE SET NULL,
    payer_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    merchant_id UUID NOT NULL REFERENCES merchants(id) ON DELETE RESTRICT,
    branch_id UUID NOT NULL REFERENCES branches(id) ON DELETE RESTRICT,
    gross_amount NUMERIC(15, 2) NOT NULL,
    member_discount NUMERIC(15, 2) DEFAULT 0.00,
    payable_amount NUMERIC(15, 2) NOT NULL,
    platform_fee NUMERIC(15, 2) DEFAULT 0.00,
    merchant_net_amount NUMERIC(15, 2) NOT NULL,
    status VARCHAR(20) DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'REVERSED', 'FAILED')),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 12. COMMISSION RULES
CREATE TABLE IF NOT EXISTS commission_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    rule_type VARCHAR(50) NOT NULL CHECK (rule_type IN ('MEMBER_DISCOUNT', 'PLATFORM_COMMISSION', 'PARTNER_FEE')),
    category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
    merchant_id UUID REFERENCES merchants(id) ON DELETE SET NULL,
    percentage NUMERIC(5, 2) DEFAULT 0.00,
    fixed_amount NUMERIC(15, 2) DEFAULT 0.00,
    min_amount NUMERIC(15, 2) DEFAULT 0.00,
    max_amount NUMERIC(15, 2),
    is_active BOOLEAN DEFAULT TRUE,
    priority INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 13. SETTLEMENT BATCHES
CREATE TABLE IF NOT EXISTS settlement_batches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    batch_code VARCHAR(50) UNIQUE NOT NULL,
    merchant_id UUID NOT NULL REFERENCES merchants(id) ON DELETE RESTRICT,
    period_start TIMESTAMPTZ NOT NULL,
    period_end TIMESTAMPTZ NOT NULL,
    total_transactions INT DEFAULT 0,
    total_gross NUMERIC(15, 2) DEFAULT 0.00,
    total_net NUMERIC(15, 2) DEFAULT 0.00,
    status VARCHAR(20) DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED')),
    audit_note TEXT,
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 14. RECONCILIATION ITEMS
CREATE TABLE IF NOT EXISTS reconciliation_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    batch_id UUID NOT NULL REFERENCES settlement_batches(id) ON DELETE CASCADE,
    transaction_code VARCHAR(50) NOT NULL,
    internal_amount NUMERIC(15, 2) NOT NULL,
    bank_amount NUMERIC(15, 2) NOT NULL,
    status VARCHAR(20) DEFAULT 'MATCHED' CHECK (status IN ('MATCHED', 'MISMATCH', 'UNMATCHED')),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 15. AUDIT EVENTS
CREATE TABLE IF NOT EXISTS audit_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(100) NOT NULL,
    entity_id VARCHAR(255),
    before_state JSONB,
    after_state JSONB,
    ip_address VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 16. OTP CODES (For Gmail OTP Auth)
CREATE TABLE IF NOT EXISTS otp_codes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(20),
    otp VARCHAR(10) NOT NULL,
    purpose VARCHAR(50) DEFAULT 'LOGIN',
    attempts INT DEFAULT 0,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 17. MEMBER ONE-TIME QR TOKENS (For A -> B cashier scanning)
CREATE TABLE IF NOT EXISTS member_qr_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_code VARCHAR(100) UNIQUE NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    is_used BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- INDEXES FOR HIGH-PERFORMANCE QUERIES
CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_role_assignments_user ON role_assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_member_wallets_user ON member_wallets(user_id);
CREATE INDEX IF NOT EXISTS idx_wallet_ledger_wallet ON wallet_ledger_entries(wallet_id);
CREATE INDEX IF NOT EXISTS idx_topup_orders_code ON topup_orders(order_code);
CREATE INDEX IF NOT EXISTS idx_topup_orders_user ON topup_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_payment_intents_code ON payment_intents(intent_code);
CREATE INDEX IF NOT EXISTS idx_payment_intents_payer ON payment_intents(payer_user_id);
CREATE INDEX IF NOT EXISTS idx_payment_trans_payer ON payment_transactions(payer_user_id);
CREATE INDEX IF NOT EXISTS idx_payment_trans_merchant ON payment_transactions(merchant_id);
CREATE INDEX IF NOT EXISTS idx_branches_merchant ON branches(merchant_id);
