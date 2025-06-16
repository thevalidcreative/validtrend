const pool = require("../config/db");
const { sendTrendEmail } = require("../utils/mailer");

/* POST /api/trends */
exports.createTrend = async (req, res) => {
  const { type, title, url, tags, submitted_by, description } = req.body;

  if (!type || !title) {
    return res.status(400).json({ error: "type and title are required" });
  }

  try {
    const { rows } = await pool.query(
      `INSERT INTO trends (type, title, url, tags, submitted_by, description)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING *`,
      [
        type,
        title,
        url || null,
        tags || [],
        submitted_by || "anonymous",
        description,
      ]
    );

    // fire‑and‑forget e‑mail
    // sendTrendEmail(rows[0]).catch(console.error);

    res.status(201).json({ trend: rows[0] });
  } catch (err) {
    console.error("createTrend error:", err);
    res.status(500).json({ error: "internal server error" });
  }
};

/* GET /api/trends?type=sound  OR  /api/trends */
exports.getTrends = async (req, res) => {
  const { type } = req.query; // optional filter
  try {
    const { rows } = await pool.query(
      type
        ? `SELECT * FROM trends WHERE type = $1 ORDER BY created_at DESC LIMIT 100`
        : `SELECT * FROM trends ORDER BY created_at DESC LIMIT 100`,
      type ? [type] : []
    );
    res.json({ trends: rows });
  } catch (err) {
    console.error("getTrends error:", err);
    res.status(500).json({ error: "internal server error" });
  }
};
