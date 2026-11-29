
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const { Pool } = require("pg");

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

// PostgreSQL connection
const pool = new Pool({
    host: process.env.DB_HOST || "localhost",
    port: process.env.DB_PORT || 5432,
    user: process.env.DB_USER || "inventory_user",
    password: process.env.DB_PASSWORD || "inventory_pass_123",
    database: process.env.DB_NAME || "inventory_db"
});

// Check PostgreSQL connection
pool.connect()
    .then(client => {
        console.log("PostgreSQL connected successfully!");
        client.release();
    })
    .catch(error => {
        console.error("PostgreSQL connection failed:", error.message);
    });

// Home route
app.get("/", (req, res) => {
    res.send("Inventory Service Running!");
});

// Health check
app.get("/health", (req, res) => {
    res.json({
        status: "UP",
        service: "Inventory Service"
    });
});

// Check database connection
app.get("/api/inventory/db-health", async (req, res) => {
    try {
        const result = await pool.query("SELECT NOW()");

        res.json({
            status: "Database Connected",
            time: result.rows[0].now
        });
    } catch (error) {
        res.status(500).json({
            status: "Database Connection Failed",
            message: error.message
        });
    }
});


// Get all inventory items with available stock
app.get("/api/inventory", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                p.id AS product_id,
                p.sku,
                p.name,
                p.description,
                p.unit,
                COALESCE(SUM(pb.remaining_quantity), 0) AS available_stock,
                COALESCE(
                    SUM(pb.remaining_quantity * pb.unit_cost),
                    0
                ) AS inventory_value
            FROM products p
            LEFT JOIN purchase_batches pb
                ON p.id = pb.product_id
            GROUP BY
                p.id,
                p.sku,
                p.name,
                p.description,
                p.unit
            ORDER BY p.id;
        `);

        res.json({
            success: true,
            count: result.rows.length,
            inventory: result.rows
        });

    } catch (error) {
        console.error("Inventory fetch error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to fetch inventory",
            error: error.message
        });
    }
});

// Start server
const PORT = process.env.PORT || 3002;

app.listen(PORT, () => {
    console.log(`Inventory Service running on port ${PORT}`);
});

// Graceful shutdown
process.on("SIGTERM", async () => {
    await pool.end();
    process.exit(0);
});
