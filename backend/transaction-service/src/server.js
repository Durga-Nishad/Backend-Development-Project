
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const { Pool } = require("pg");

dotenv.config();

const app = express();

// 1. Middleware
app.use(cors());
app.use(express.json());

// 2. Import transaction routes
const transactionRoutes = require("./routes/transactionRoutes");

// 3. Connect transaction routes
app.use("/api/transactions", transactionRoutes);

// 4. PostgreSQL connection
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

// 5. Check PostgreSQL connection
pool.connect()
    .then(client => {
        console.log("PostgreSQL connected successfully!");
        client.release();
    })
    .catch(error => {
        console.error("PostgreSQL connection failed:", error.message);
    });

// 6. Home route
app.get("/", (req, res) => {
    res.send("Transaction Service Running!");
});

// 7. Health check
app.get("/health", (req, res) => {
    res.json({
        status: "UP",
        service: "Transaction Service"
    });
});

// 8. Database health check
app.get("/api/transactions/db-health", async (req, res) => {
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

// 9. Start server
const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
    console.log(`Transaction Service running on port ${PORT}`);
});

// 10. Graceful shutdown
process.on("SIGTERM", async () => {
    await pool.end();
    process.exit(0);
});
