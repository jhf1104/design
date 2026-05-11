const { exportQuoteXlsx } = require("../services/quote/quoteXlsx.service.cjs");

function matchQuoteRoutes(req, res) {
  if (req.method === "POST" && req.url === "/api/export-quote-xlsx") {
    exportQuoteXlsx(req, res);
    return true;
  }
  return false;
}

module.exports = {
  matchQuoteRoutes,
};
