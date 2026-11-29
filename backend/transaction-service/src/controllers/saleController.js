
const saleService = require("../services/saleService");

// Handle Sale Request
const createSale = async (req, res) => {
    try {
        const {
            product_id,
            quantity,
            reference_number,
            notes
        } = req.body;

        // Validate required fields
        if (
            !Number.isInteger(Number(product_id)) ||
            Number(product_id) <= 0 ||
            !Number.isFinite(Number(quantity)) ||
            Number(quantity) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid product_id and quantity are required"
            });
        }

        // Call FIFO sale service
        const result = await saleService.createSale({
            product_id: Number(product_id),
            quantity: Number(quantity),
            reference_number,
            notes
        });

        res.status(201).json({
            success: true,
            message: "Sale transaction created successfully",
            data: result
        });

    } catch (error) {
        console.error("Sale Error:", error.message);

        res.status(500).json({
            success: false,
            message: error.message || "Unable to create sale transaction"
        });
    }
};

module.exports = {
    createSale
};
