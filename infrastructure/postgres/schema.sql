
-- =========================================
-- INVENTORY MANAGEMENT DATABASE SCHEMA
-- =========================================

-- 1. PRODUCTS TABLE
CREATE TABLE IF NOT EXISTS products (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sku VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    unit VARCHAR(30) NOT NULL DEFAULT 'unit',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. INVENTORY TRANSACTIONS TABLE
CREATE TABLE IF NOT EXISTS inventory_transactions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    transaction_type VARCHAR(20) NOT NULL
        CHECK (transaction_type IN ('PURCHASE', 'SALE')),
    reference_number VARCHAR(100) UNIQUE,
    transaction_date TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. PURCHASE BATCHES TABLE
CREATE TABLE IF NOT EXISTS purchase_batches (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    transaction_id BIGINT NOT NULL
        REFERENCES inventory_transactions(id),
    product_id BIGINT NOT NULL
        REFERENCES products(id),
    quantity_received NUMERIC(14,3) NOT NULL
        CHECK (quantity_received > 0),
    remaining_quantity NUMERIC(14,3) NOT NULL
        CHECK (remaining_quantity >= 0
               AND remaining_quantity <= quantity_received),
    unit_cost NUMERIC(14,2) NOT NULL
        CHECK (unit_cost >= 0),
    received_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. TRANSACTION ITEMS TABLE
CREATE TABLE IF NOT EXISTS transaction_items (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    transaction_id BIGINT NOT NULL
        REFERENCES inventory_transactions(id),
    product_id BIGINT NOT NULL
        REFERENCES products(id),
    batch_id BIGINT NOT NULL
        REFERENCES purchase_batches(id),
    quantity NUMERIC(14,3) NOT NULL
        CHECK (quantity > 0),
    unit_cost NUMERIC(14,2) NOT NULL
        CHECK (unit_cost >= 0),
    line_total NUMERIC(14,2) NOT NULL
        CHECK (line_total >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- INDEXES FOR FIFO AND REPORTING
CREATE INDEX IF NOT EXISTS idx_batches_fifo
ON purchase_batches (product_id, received_at, id)
WHERE remaining_quantity > 0;

CREATE INDEX IF NOT EXISTS idx_transaction_items_transaction
ON transaction_items (transaction_id);

CREATE INDEX IF NOT EXISTS idx_transactions_date
ON inventory_transactions (transaction_date);
