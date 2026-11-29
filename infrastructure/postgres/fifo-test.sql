
BEGIN;

-- Lock all available batches for this product
SELECT id
FROM purchase_batches
WHERE product_id = 1
  AND remaining_quantity > 0
ORDER BY received_at, id
FOR UPDATE;

-- Calculate and deduct stock using FIFO
WITH fifo_batches AS (
    SELECT
        id,
        product_id,
        unit_cost,
        remaining_quantity,
        LEAST(
            remaining_quantity,
            GREATEST(
                150 - COALESCE(
                    SUM(remaining_quantity) OVER (
                        ORDER BY received_at, id
                        ROWS BETWEEN UNBOUNDED PRECEDING
                        AND 1 PRECEDING
                    ),
                    0
                ),
                0
            )
        ) AS qty_to_deduct
    FROM purchase_batches
    WHERE product_id = 1
      AND remaining_quantity > 0
),
deducted_batches AS (
    UPDATE purchase_batches pb
    SET remaining_quantity =
        pb.remaining_quantity - fb.qty_to_deduct
    FROM fifo_batches fb
    WHERE pb.id = fb.id
      AND fb.qty_to_deduct > 0
    RETURNING
        pb.id,
        pb.product_id,
        fb.qty_to_deduct,
        pb.unit_cost
)
INSERT INTO transaction_items (
    transaction_id,
    product_id,
    batch_id,
    quantity,
    unit_cost,
    line_total
)
SELECT
    4,
    product_id,
    id,
    qty_to_deduct,
    unit_cost,
    ROUND(qty_to_deduct * unit_cost, 2)
FROM deducted_batches;

COMMIT;
