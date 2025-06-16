const express = require("express");
const cors = require("cors");
require("dotenv").config();

const trendsRoute = require("./routes/trending");
const pool = require("./config/db");

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/trends", trendsRoute);

app.post("/api/subscribe", async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: "Email required" });

  try {
    await pool.query(
      "INSERT INTO subscribers (email, subscribed_at) VALUES ($1, NOW())",
      [email]
    );
    res.sendStatus(200);
  } catch (err) {
    console.error(err);
    res.sendStatus({ error: err.message });
  }
});

module.exports = app;
