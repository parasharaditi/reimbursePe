/**
 * Returns the Indian financial year string for a given date.
 * FY runs April 1 – March 31.
 * e.g. date in May 2024 → "2024-25"
 *      date in Feb 2025 → "2024-25"
 */
const getFinancialYear = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getFullYear();
  const month = d.getMonth(); // 0-indexed; 3 = April

  if (month >= 3) {
    // April (3) through December (11)
    return `${year}-${String(year + 1).slice(-2)}`;
  }
  // January (0) through March (2)
  return `${year - 1}-${String(year).slice(-2)}`;
};

/**
 * Returns the start and end dates of the given FY string.
 * e.g. "2024-25" → { start: 2024-04-01, end: 2025-03-31 }
 */
const getFYBounds = (fyString) => {
  const [startYearStr] = fyString.split('-');
  const startYear = parseInt(startYearStr, 10);
  return {
    start: new Date(`${startYear}-04-01T00:00:00.000Z`),
    end: new Date(`${startYear + 1}-03-31T23:59:59.999Z`),
  };
};

module.exports = { getFinancialYear, getFYBounds };
