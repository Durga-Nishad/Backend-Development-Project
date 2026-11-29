
const transactionService = require("../services/transactionService");

// Handle Purchase Request
const createPurchase = async (req, res) => {
    try {
        const {
            product_id,
            quantity,
            unit_cost,
            reference_number,
            notes
        } = req.body;

        // Validate required fields
        if (
            !Number.isInteger(Number(product_id)) ||
            Number(product_id) <= 0 ||
            !Number.isFinite(Number(quantity)) ||
            Number(quantity) <= 0 ||
            !Number.isFinite(Number(unit_cost)) ||
            Number(unit_cost) < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid product_id, quantity and unit_cost are required"
            });
        }

        // Call service layer
        const result = await transactionService.createPurchase({
            product_id: Number(product_id),
            quantity: Number(quantity),
            unit_cost: Number(unit_cost),
            reference_number,
            notes
        });

        res.status(201).json({
            success: true,
            message: "Purchase transaction created successfully",
            data: result
        });

    } catch (error) {
        console.error("Purchase Error:", error.message);

        res.status(500).json({
            success: false,
            message: error.message || "Unable to create purchase transaction"
        });
    }
};






 
// Handle Transaction History Request
const getTransactionHistory = async (req, res) => {
    try {
        const history = await transactionService.getTransactionHistory();

        res.status(200).json({
            success: true,
            count: history.length,
            data: history
        });

    } catch (error) {
        console.error("Transaction History Error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to fetch transaction history"
        });
    }
};


module.exports = {
    createPurchase,
    getTransactionHistory
};
