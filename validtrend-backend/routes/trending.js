const express = require("express");
const router = express.Router();
const {
  createTrend,
  getTrends
} = require("../controllers/trendingController");

router.post("/", createTrend);   // submit
router.get("/", getTrends);      // list (optionally filter by ?type=sound)

module.exports = router;
