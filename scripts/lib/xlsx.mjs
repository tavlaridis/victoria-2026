import fs from 'node:fs';
import XLSX from 'xlsx';

/** Reads an .xls/.xlsx file from disk (the ESM build of SheetJS has no fs access). */
export const readWorkbook = (file) => XLSX.read(fs.readFileSync(file));
/** Sheet as array of objects keyed by header row. */
export const sheetObjects = (wb, name, opts = {}) => XLSX.utils.sheet_to_json(wb.Sheets[name ?? wb.SheetNames[0]], { defval: '', ...opts });
/** Sheet as array of arrays. */
export const sheetRows = (wb, name) => XLSX.utils.sheet_to_json(wb.Sheets[name ?? wb.SheetNames[0]], { header: 1, defval: '' });
export { XLSX };
