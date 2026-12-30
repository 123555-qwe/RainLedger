// Converts local records from the legacy web and Android ledger.
window.readLegacyLedger = function () {
  const savedRecords = localStorage.getItem("finance_records_v3");
  const savedCategories = localStorage.getItem("finance_categories_v3");
  if (savedRecords === null && savedCategories === null) return null;

  const records = savedRecords === null ? [] : JSON.parse(savedRecords);
  if (!Array.isArray(records)) throw new Error("Invalid legacy ledger");
  return {
    records: records.map(record => {
      if (!record || typeof record !== "object") throw new Error("Invalid legacy record");
      return { ...record, amount: Math.round(Number(record.amount) * 100) };
    }),
    categories: savedCategories === null ? null : JSON.parse(savedCategories),
  };
};
