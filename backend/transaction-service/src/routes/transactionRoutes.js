
const express = require("express");
const router = express.Router();

const transactionController = require("../controllers/transactionController");
const saleController = require("../controllers/saleController");

// Purchase API
router.post(
    "/purchase",
    transactionController.createPurchase
);

// Sale API (FIFO)
router.post(
    "/sale",
    saleController.createSale
);

// Transaction History API
router.get(
    "/history",
    transactionController.getTransactionHistory
);
module.exports = router;
