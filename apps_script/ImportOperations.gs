/**
 * Receives the operations sent by the "Envoyer vers Comptes" button of the
 * Caisse d'Épargne Chrome extension and adds them to the Operations tab.
 *
 * Install: paste this file into the spreadsheet's Apps Script project
 * (Extensions > Apps Script > + > Script), run generateImportSecret() once,
 * then Deploy > New deployment > Web app (execute as: me, access: anyone).
 * See the extension README for the step-by-step procedure.
 *
 * What it writes: columns A:D (account, date, amount, description) and
 * FALSE in J ("Pas doublon"), in the first empty rows after the last filled
 * row. Computed columns are never touched. Rows already present (same
 * account, date and amount) are skipped, counted one by one: an export with
 * two identical operations where the sheet has one adds only the second.
 */

var IMPORT_SHEET_NAME = "Operations";
var IMPORT_ACCOUNTS = ["CE Loic", "CE commun", "CE locatif evry", "CE locatif Lagrange"];
var IMPORT_SECRET_PROPERTY = "IMPORT_SECRET";
var IMPORT_VERSION = 1;
var IMPORT_FIRST_DATA_ROW = 2;
var IMPORT_PAS_DOUBLON_COLUMN = 10; // J

/** Run once from the editor: creates the password and prints it in the log. */
function generateImportSecret() {
  var secret = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperty(IMPORT_SECRET_PROPERTY, secret);
  Logger.log("Mot de passe à coller dans les réglages de l'extension : " + secret);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  var locked = false;
  try {
    var request = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    var secret = PropertiesService.getScriptProperties().getProperty(IMPORT_SECRET_PROPERTY);
    if (!secret || request.secret !== secret) return importJson_({ ok: false, error: "unauthorized" });
    if (request.action === "ping") return importJson_({ ok: true, version: IMPORT_VERSION });
    if (request.action !== "import") return importJson_({ ok: false, error: "unknown-action" });
    if (IMPORT_ACCOUNTS.indexOf(request.account) === -1) {
      return importJson_({ ok: false, error: "unknown-account" });
    }
    if (!Array.isArray(request.rows)) return importJson_({ ok: false, error: "no-rows" });

    lock.waitLock(30000);
    locked = true;
    var spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = spreadsheet.getSheetByName(IMPORT_SHEET_NAME);
    if (!sheet) return importJson_({ ok: false, error: "no-operations-sheet" });
    var result = importRows_(sheet, spreadsheet.getSpreadsheetTimeZone(), request.account, request.rows);
    result.ok = true;
    return importJson_(result);
  } catch (err) {
    return importJson_({ ok: false, error: "exception", detail: String((err && err.message) || err) });
  } finally {
    if (locked) lock.releaseLock();
  }
}

function importJson_(object) {
  return ContentService.createTextOutput(JSON.stringify(object)).setMimeType(ContentService.MimeType.JSON);
}

/** "2026-11-28" (ISO) from a Date, "28/11/2026" or "2026-11-28". */
function importDateKey_(value, timeZone) {
  if (Object.prototype.toString.call(value) === "[object Date]") {
    return isNaN(value.getTime()) ? "" : Utilities.formatDate(value, timeZone, "yyyy-MM-dd");
  }
  var text = String(value || "").trim();
  var fr = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (fr) return fr[3] + "-" + ("0" + fr[2]).slice(-2) + "-" + ("0" + fr[1]).slice(-2);
  var iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return iso ? iso[1] + "-" + iso[2] + "-" + iso[3] : "";
}

/** Amount in cents, from a number or a French string ("-1 227,31"). */
function importAmountCents_(value) {
  var n = typeof value === "number" ? value : parseFloat(String(value || "").replace(/[\s  +]/g, "").replace(",", "."));
  return isNaN(n) ? null : Math.round(n * 100);
}

function importKey_(account, dateKey, cents) {
  return account + "|" + dateKey + "|" + cents;
}

/**
 * Pure part: decides which incoming rows to add.
 * existing: rows [account, date, amount] already in the sheet.
 * Returns { toAdd: [{date, amount, label}], skipped, invalid }.
 */
function planImport_(existing, timeZone, account, rows) {
  var present = {};
  existing.forEach(function (r) {
    if (r[0] !== account) return;
    var key = importKey_(r[0], importDateKey_(r[1], timeZone), importAmountCents_(r[2]));
    present[key] = (present[key] || 0) + 1;
  });
  var seen = {};
  var toAdd = [];
  var skipped = 0;
  var invalid = 0;
  rows.forEach(function (row) {
    var dateKey = importDateKey_(row && row.date, timeZone);
    var cents = importAmountCents_(row && row.amount);
    if (!dateKey || cents === null) {
      invalid++;
      return;
    }
    var key = importKey_(account, dateKey, cents);
    seen[key] = (seen[key] || 0) + 1;
    if (seen[key] <= (present[key] || 0)) {
      skipped++;
      return;
    }
    toAdd.push({ date: dateKey, amount: cents / 100, label: String(row.label || "") });
  });
  toAdd.sort(function (a, b) {
    return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
  });
  return { toAdd: toAdd, skipped: skipped, invalid: invalid };
}

/** Text that the sheet would read as a formula is kept as plain text. */
function importSafeText_(text) {
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function importRows_(sheet, timeZone, account, rows) {
  var lastRow = sheet.getLastRow();
  var existing = [];
  var lastFilled = IMPORT_FIRST_DATA_ROW - 1;
  if (lastRow >= IMPORT_FIRST_DATA_ROW) {
    existing = sheet.getRange(IMPORT_FIRST_DATA_ROW, 1, lastRow - IMPORT_FIRST_DATA_ROW + 1, 4).getValues();
    // The table holds empty formula-ready rows: the last filled row is the
    // last one with something in A:D.
    for (var i = existing.length - 1; i >= 0; i--) {
      if (existing[i].some(function (v) { return v !== "" && v !== null; })) {
        lastFilled = IMPORT_FIRST_DATA_ROW + i;
        break;
      }
    }
    existing = existing.slice(0, lastFilled - IMPORT_FIRST_DATA_ROW + 1);
  }

  var plan = planImport_(existing, timeZone, account, rows);
  var n = plan.toAdd.length;
  var firstRow = lastFilled + 1;
  if (n > 0) {
    var missing = firstRow + n - 1 - sheet.getMaxRows();
    if (missing > 0) sheet.insertRowsAfter(sheet.getMaxRows(), missing);
    sheet.getRange(firstRow, 1, n, 4).setValues(
      plan.toAdd.map(function (r) {
        return [account, Utilities.parseDate(r.date, timeZone, "yyyy-MM-dd"), r.amount, importSafeText_(r.label)];
      }),
    );
    sheet.getRange(firstRow, IMPORT_PAS_DOUBLON_COLUMN, n, 1).setValues(
      plan.toAdd.map(function () {
        return [false];
      }),
    );
  }
  return { added: n, skipped: plan.skipped, invalid: plan.invalid, firstRow: n > 0 ? firstRow : null };
}
