// Shared by the api/ functions (the leading underscore keeps Vercel from
// deploying this file as its own endpoint).

// Keep in sync with SHEET_CSV_URL in js/products.js.
const SHEET_CSV_URL =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vSSz-oWF0jOFFWhMFm5TFmxGdXarww3evJeYjz6oz2ojDRxLCLggivu-bU4xYa5q4YBNEbef1S_png0/pub?gid=1474441439&single=true&output=csv";

function parseCSV(csv) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i];
    if (quoted) {
      if (ch === "\"" && csv[i + 1] === "\"") {
        cell += "\"";
        i++;
      } else if (ch === "\"") {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === "\"") {
      quoted = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && csv[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }

  const headers = (rows.shift() || []).map((h) => h.trim().toLowerCase());
  return rows.map((cols) => {
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = (cols[i] || "").trim();
    });
    return obj;
  });
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"
  })[ch]);
}

function parsePrice(value) {
  const digits = String(value || "").replace(/,/g, "").match(/[\d.]+/g);
  return digits ? Number(digits.join("")) || 0 : 0;
}

async function fetchRows() {
  const response = await fetch(SHEET_CSV_URL);
  if (!response.ok) throw new Error(`Sheet request failed: ${response.status}`);
  return parseCSV(await response.text());
}

// Rows sharing a group are one product; its first row is the canonical page.
function canonicalRowId(rows, row) {
  if (!row.group) return row.id;
  const key = row.group.toLowerCase();
  const first = rows.find((item) => (item.group || "").toLowerCase() === key);
  return first ? first.id : row.id;
}

module.exports = { SHEET_CSV_URL, parseCSV, escapeHtml, parsePrice, fetchRows, canonicalRowId };
