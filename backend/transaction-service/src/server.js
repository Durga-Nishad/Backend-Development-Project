const express = require("express");
const cors = require("cors");
const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
    res.send("Transaction Service Running!");
});

app.get("/health", (req, res) => {
    res.json({
        status: "UP",
        service: "Transaction Service"
    });
});

app.listen(3001, () => {
    console.log("Transaction Service running on port 3001");
});