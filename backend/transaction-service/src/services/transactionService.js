
const { Pool } = require("pg");

const pool = new Pool(
    process.env.DATABASE_URL
        ? {
            connectionString: process.env.DATABASE_URL
        }
        : {
            host: process.env.DB_HOST || "localhost",
            port: process.env.DB_PORT || 5432,
            user: process.env.DB_USER || "inventory_user",
            password: process.env.DB_PASSWORD || "inventory_pass_123",
            database: process.env.DB_NAME || "transaction_db"
        }
);

// Create Purchase Transaction
const createPurchase = async (purchaseData) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const {
            product_id,
            quantity,
            unit_cost,
            reference_number,
            notes
        } = purchaseData;

        // Check whether product exists
        const productResult = await client.query(
            `SELECT id FROM products
             WHERE id = $1 AND is_active = TRUE`,
            [product_id]
        );

        if (productResult.rows.length === 0) {
            throw new Error("Product not found or inactive");
        }

        // Create purchase transaction
        const transactionResult = await client.query(
            `INSERT INTO inventory_transactions
             (transaction_type, reference_number, notes)
             VALUES ('PURCHASE', $1, $2)
             RETURNING *`,
            [reference_number || null, notes || null]
        );

        const transaction = transactionResult.rows[0];

        // Create purchase batch
        const batchResult = await client.query(
            `INSERT INTO purchase_batches
             (transaction_id, product_id, quantity_received,
              remaining_quantity, unit_cost)
             VALUES ($1, $2, $3, $3, $4)
             RETURNING *`,
            [transaction.id, product_id, quantity, unit_cost]
        );

        await client.query("COMMIT");

        return {
            transaction,
            batch: batchResult.rows[0]
        };

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
};



// Get All Transaction History

const getTransactionHistory = async () => {
    const result = await pool.query(
        `SELECT
            t.id AS transaction_id,
            t.transaction_type,
            t.reference_number,
            t.transaction_date,
            t.notes,

            CASE
                WHEN t.transaction_type = 'PURCHASE' THEN
                    COALESCE((
                        SELECT SUM(pb.quantity_received)
                        FROM purchase_batches pb
                        WHERE pb.transaction_id = t.id
                    ), 0)

                WHEN t.transaction_type = 'SALE' THEN
                    COALESCE((
                        SELECT SUM(ti.quantity)
                        FROM transaction_items ti
                        WHERE ti.transaction_id = t.id
                    ), 0)
            END AS total_quantity,

            CASE
                WHEN t.transaction_type = 'PURCHASE' THEN
                    COALESCE((
                        SELECT SUM(pb.quantity_received * pb.unit_cost)
                        FROM purchase_batches pb
                        WHERE pb.transaction_id = t.id
                    ), 0)

                WHEN t.transaction_type = 'SALE' THEN
                    COALESCE((
                        SELECT SUM(ti.line_total)
                        FROM transaction_items ti
                        WHERE ti.transaction_id = t.id
                    ), 0)
            END AS total_cost

         FROM inventory_transactions t
         ORDER BY t.transaction_date DESC, t.id DESC`
    );

    return result.rows;
};





module.exports = {
    createPurchase,
    getTransactionHistory
};
