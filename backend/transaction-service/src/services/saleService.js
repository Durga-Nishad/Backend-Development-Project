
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

// Create Sale Transaction using FIFO
const createSale = async (saleData) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const {
            product_id,
            quantity,
            reference_number,
            notes
        } = saleData;

        // 1. Check whether product exists
        const productResult = await client.query(
            `SELECT id FROM products
             WHERE id = $1 AND is_active = TRUE`,
            [product_id]
        );

        if (productResult.rows.length === 0) {
            throw new Error("Product not found or inactive");
        }

        // 2. Fetch available batches in FIFO order and lock them
        const batchesResult = await client.query(
            `SELECT id, remaining_quantity, unit_cost
             FROM purchase_batches
             WHERE product_id = $1
             AND remaining_quantity > 0
             ORDER BY received_at ASC, id ASC
             FOR UPDATE`,
            [product_id]
        );

        const batches = batchesResult.rows;

        // 3. Calculate total available stock
        const availableStock = batches.reduce(
            (total, batch) =>
                total + Number(batch.remaining_quantity),
            0
        );

        // 4. Check sufficient stock
        if (availableStock < quantity) {
            throw new Error(
                `Insufficient stock. Available: ${availableStock}`
            );
        }

        // 5. Create SALE transaction
        const transactionResult = await client.query(
            `INSERT INTO inventory_transactions
             (transaction_type, reference_number, notes)
             VALUES ('SALE', $1, $2)
             RETURNING *`,
            [reference_number || null, notes || null]
        );

        const transaction = transactionResult.rows[0];

        let remainingToSell = quantity;
        let totalCost = 0;
        const saleItems = [];

        // 6. Deduct stock batch by batch using FIFO
        for (const batch of batches) {

            if (remainingToSell <= 0) {
                break;
            }

            const batchAvailable = Number(batch.remaining_quantity);

            const deductQuantity = Math.min(
                remainingToSell,
                batchAvailable
            );

            const unitCost = Number(batch.unit_cost);
            const lineTotal = deductQuantity * unitCost;

            // Update remaining quantity in purchase batch
            await client.query(
                `UPDATE purchase_batches
                 SET remaining_quantity = remaining_quantity - $1
                 WHERE id = $2`,
                [deductQuantity, batch.id]
            );

            // Save which batch was consumed by this sale
            const itemResult = await client.query(
                `INSERT INTO transaction_items
                 (transaction_id, product_id, batch_id,
                  quantity, unit_cost, line_total)
                 VALUES ($1, $2, $3, $4, $5, $6)
                 RETURNING *`,
                [
                    transaction.id,
                    product_id,
                    batch.id,
                    deductQuantity,
                    unitCost,
                    lineTotal
                ]
            );

            saleItems.push(itemResult.rows[0]);

            totalCost += lineTotal;
            remainingToSell -= deductQuantity;
        }

        // 7. Commit transaction
        await client.query("COMMIT");

        return {
            transaction,
            items: saleItems,
            total_quantity_sold: quantity,
            total_cost: totalCost
        };

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
};

module.exports = {
    createSale
};
