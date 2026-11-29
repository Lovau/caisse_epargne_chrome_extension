function dynamicSortByDate(property) {
    return function (a, b) {
        // return b[property].localeCompare(a[property]);
        return a[property].localeCompare(b[property]);
    };
}

function formatLabel(label) {
    var result = $(label.trim()).text().trim().replace(/\s+/g, " ");
    return result.replace(/(<([^>]+)>)/gi, "");
}

function formatMontant(montant) {
    montant = montant.replace("+", "");
    montant = montant.replace(/&nbsp;/g, "");
    montant = montant.replace(/€/g, "");
    montant = montant.replace(/ /g, "");
    return montant;
}

function openPopup(JS) {
    var yourCustomJavaScriptCode = "...";
    var script = document.createElement("script");
    var code = document.createTextNode("(function() {" + JS + "})();");
    script.appendChild(code);
    (document.body || document.head).appendChild(script);
}

async function closePopup() {
    $(".detail.bottom").hide();
}

async function wait(ms) {
    await new Promise(function (res, reject) {
        setTimeout(res, ms);
    });
}

function waitForElementToExist(selector, callback) {
    if (jQuery(selector).length) {
        callback();
    } else {
        setTimeout(function () {
            waitForElementToExist(selector, callback);
        }, 50);
    }
}

async function getLabelDetails(rows) {
    var date;
    var credit;
    var debit;
    var montant;
    var label;
    var labelJS;
    var data = [];

    for (var i = 0; i < rows.length; i++) {
        date = "";
        label = "";
        labelJS = "";
        debit = 0;
        credit = 0;
        montant = 0;
        row = [];

        date =
            rows[i][0].substr(6, 4) + "-" + rows[i][0].substr(3, 2) + "-" + rows[i][0].substr(0, 2);
        label = $("<div>").html(rows[i][1]).text();
        labelJS = $(rows[i][1]).attr("href").replace("javascript:", "");
        debit = $.trim(rows[i][2]);
        credit = $.trim(rows[i][3]);

        debit = formatMontant(debit);
        credit = formatMontant(credit);

        montant = debit;
        if (credit) {
            montant = credit;
        }

        openPopup(labelJS);
        console.log("Opening popup " + i);
        await wait(1200);

        await new Promise(function (resolve, reject) {
            waitForElementToExist("div.scrollPane table:visible", function () {
                var detailLabel = "";
                var detailLabelElement,
                    detailLabelElement2,
                    detailLabelElement3 = null;

                // each TR contains 2 TD
                if ($("div.scrollPane table tbody tr:first-child td").length == 2) {
                    detailLabelElement = $(
                        "div.scrollPane td:contains(Référence du donneur d'ordre) ~ td:first",
                    );
                    detailLabelElement2 = $(
                        "div.scrollPane td:contains(Information associée à l'opération) ~ td:first",
                    );
                    detailLabelElement3 = $(
                        "div.scrollPane td:contains(Libellé de l'opération) ~ td:first",
                    );

                    if (
                        detailLabelElement.length > 0 &&
                        detailLabelElement.text().length > 0 &&
                        detailLabelElement.text() !== "NOTPROVIDED"
                    ) {
                        detailLabel = detailLabelElement.text();
                    } else if (detailLabelElement2.length > 0) {
                        detailLabel = detailLabelElement2.text();
                    } else if (detailLabelElement3.length > 0) {
                        detailLabel = detailLabelElement3.text();
                    }
                }
                // each TR contains 1 TD
                else if ($("div.scrollPane table tbody tr:first-child td").length == 1) {
                    detailLabelElement = $(
                        "div.scrollPane td:contains(Référence du donneur d'ordre)",
                    )
                        .text()
                        .replace("Référence du donneur d'ordre", "");
                    detailLabelElement2 = $(
                        "div.scrollPane td:contains(Information associée à l'opération)",
                    )
                        .text()
                        .replace("Information associée à l'opération", "");
                    detailLabelElement3 = $("div.scrollPane td:contains(Libellé de l'opération)")
                        .text()
                        .replace("Libellé de l'opération", "");

                    console.log(
                        "DEBUG--",
                        detailLabelElement,
                        detailLabelElement2,
                        detailLabelElement3,
                    );

                    if (detailLabelElement.length > 0 && detailLabelElement !== "NOTPROVIDED") {
                        detailLabel = detailLabelElement;
                    } else if (detailLabelElement2.length > 0) {
                        detailLabel = detailLabelElement2;
                    } else if (detailLabelElement3.length > 0) {
                        detailLabel = detailLabelElement3;
                    } else {
                    }
                    console.log("detailLabel " + i, detailLabel);

                    detailLabel = detailLabel.replace(" : ", "");
                } else {
                    console.log("EERROOORRRR");
                }

                console.log("detailLabel " + i, detailLabel);

                resolve(detailLabel);
            });
        })
            .then(function (additionalLabel) {
                if (additionalLabel.length > 0) {
                    label += " / " + additionalLabel;
                }
            })
            .then(function () {
                console.log("RESULT", date, montant, label);
                data.push([date, montant, label]);
                closePopup();

                // return new Promise((resolve, reject) => {
                //     setTimeout(() => resolve(), 1000);
                // });
            });
    }

    data.sort(dynamicSortByDate("0"));
    console.log(data);
    return data;
}

/**
 * Convert an HTML table into javascript array
 *
 * @param  table DOM
 * @param  isLivret Are we on account page or livret ?
 * @return array
 */
async function getTableInJSON(table) {
    var delay = (function () {
        var timer = 0;
        return function (callback, ms) {
            clearTimeout(timer);
            timer = setTimeout(callback, ms);
        };
    })();

    var trs = table
        .find("tr")
        .get()
        .map(function (row) {
            return $(row)
                .find("td,th")
                .get()
                .map(function (cell) {
                    return $(cell).html();
                });
        });

    trs.shift();
    console.log(trs);

    data = await getLabelDetails(trs);

    return data;
}

/**
 * Convert a javascript array into CSV string
 *
 * @param  JSON
 * @return a CSV string
 */
function convertToCSV(objArray, separator = ";") {
    var array = typeof objArray != "object" ? JSON.parse(objArray) : objArray;
    var str = "";

    for (var i = 0; i < array.length; i++) {
        var line = "";
        for (var index in array[i]) {
            if (line != "") {
                line += separator;
            }

            line += '"' + array[i][index] + '"';
        }

        str += line + "\r\n";
    }

    return str;
}

/**
 * Create a CSV file based on headers and Array of data.
 * Then download the file from browser.
 *
 * @param  headers      Array
 * @param  items        Array
 * @param  fileTitle    String
 */
function exportCSVFile(headers, items, fileTitle) {
    if (headers) {
        items.unshift(headers);
    }

    // Convert Object to JSON
    var jsonObject = JSON.stringify(items);

    var csv = this.convertToCSV(jsonObject);

    var exportedFileName = fileTitle + ".csv" || "export.csv";

    var blob = new Blob(
        [
            new Uint8Array([0xef, 0xbb, 0xbf]), // UTF-8 BOM
            csv,
        ],
        { type: "text/csv;charset=utf-8;" },
    );
    if (navigator.msSaveBlob) {
        // IE 10+
        navigator.msSaveBlob(blob, exportedFileName);
    } else {
        var link = document.createElement("a");
        if (link.download !== undefined) {
            // feature detection
            // Browsers that support HTML5 download attribute
            var url = URL.createObjectURL(blob);
            link.setAttribute("href", url);
            link.setAttribute("download", exportedFileName);
            link.style.visibility = "hidden";
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        }
    }
}

var DETAIL_TIMEOUT_MS = 4000;
var DETAIL_SETTLE_MS = 250;
var EXPORT_BUTTON_ID = "ce-export-csv-button";
var EXPORT_BUTTON_LABEL = "Exporter CSV";
var EXPORT_WARNING_ID = "ce-export-csv-warning";
// After this many consecutive detail failures, the page markup is assumed to
// have changed and the export goes on without extended labels.
var MAX_CONSECUTIVE_DETAIL_FAILURES = 3;

// The bank only shows day and month: a transaction cannot be in the future,
// so a date later than tomorrow belongs to the previous year (e.g. a
// December transaction exported in January).
function inferTransactionYear(month, day, today) {
    today = today || new Date();
    var year = today.getFullYear();
    var tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    if (new Date(year, month - 1, day) > tomorrow) {
        year -= 1;
    }
    return year;
}

function clearExportWarning() {
    var existing = document.getElementById(EXPORT_WARNING_ID);
    if (existing) existing.remove();
}

// Shows a dismissible warning box just below the export button. level
// "info" is for hints that are not a problem (logged with console.info).
function showExportWarning(message, level) {
    clearExportWarning();
    if (level === "info") console.info(message);
    else console.warn(message);

    var box = document.createElement("div");
    box.id = EXPORT_WARNING_ID;
    box.setAttribute("role", "alert");
    box.style.cssText = [
        "display: flex",
        "align-items: flex-start",
        "gap: 8px",
        "max-width: 640px",
        "margin: 8px 0",
        "padding: 8px 12px",
        "border-left: 4px solid #d97706",
        "border-radius: 6px",
        "background: #fff7e6",
        "color: #5c3b00",
        "font-size: 13px",
        "line-height: 1.4",
    ].join(";");

    var text = document.createElement("span");
    text.textContent = "⚠ " + message;
    text.style.flex = "1";

    var close = document.createElement("button");
    close.type = "button";
    close.textContent = "×";
    close.title = "Fermer";
    close.style.cssText =
        "border: none; background: transparent; color: inherit; font-size: 16px; line-height: 1; cursor: pointer; padding: 0 4px";
    close.addEventListener("click", clearExportWarning);

    box.appendChild(text);
    box.appendChild(close);

    var title = document.querySelector('h1[data-e2e="hero-header-title"]');
    if (title) {
        title.insertAdjacentElement("afterend", box);
    } else {
        box.style.position = "fixed";
        box.style.top = "16px";
        box.style.right = "16px";
        box.style.zIndex = "2147483647";
        document.body.appendChild(box);
    }
}

function normalizeText(text) {
    return (text || "").replace(/\s+/g, " ").trim();
}


// Updates the in-page button: label "Export… done/total" and a colored bar
// whose width is the progress.
function setExportProgress(done, total) {
    var button = document.getElementById(EXPORT_BUTTON_ID);
    if (!button) return;
    var text = "Export… " + done + "/" + total;
    var label = button.querySelector('[data-role="label"]');
    var bar = button.querySelector('[data-role="progress-bar"]');
    if (label) label.textContent = text;
    else button.textContent = text;
    if (bar) {
        bar.style.width = (total > 0 ? Math.round((done * 100) / total) : 0) + "%";
    }
    button.setAttribute("aria-busy", "true");
    button.style.cursor = "progress";
}

function resetExportButton() {
    var button = document.getElementById(EXPORT_BUTTON_ID);
    if (!button) return;
    var label = button.querySelector('[data-role="label"]');
    var bar = button.querySelector('[data-role="progress-bar"]');
    if (label) label.textContent = EXPORT_BUTTON_LABEL;
    else button.textContent = EXPORT_BUTTON_LABEL;
    if (bar) {
        bar.style.width = "0";
    }
    button.removeAttribute("aria-busy");
    button.style.cursor = "pointer";
}

function normalizeAmount(text) {
    return (text || "").replace(/[^\d,.+-]/g, "");
}

// Builds what identifies a transaction both in the list and in its detail panel.
function getTransactionSignature(item) {
    return {
        label: normalizeText($(item).find("compte-ui-highlight").first().text()).toLowerCase(),
        date: normalizeText($(item).find('[data-e2e="transaction-item-date"]').text()),
        amount: normalizeAmount(
            $(item).find('compte-ui-balance[data-e2e="transaction-item-balance"]').first().text(),
        ),
    };
}

// Returns true when the detail panel shows a transaction with this signature.
function detailPanelMatches(signature) {
    var title = document.querySelector('[data-e2e="transaction-layer-level-1-header-title"]');
    var headerDate = document.querySelector('[data-e2e="transaction-layer-level-1-header-date"]');
    if (!title || !headerDate) return false;
    if (normalizeText(title.textContent).toLowerCase() !== signature.label) return false;
    if (normalizeText(headerDate.textContent) !== signature.date) return false;

    var headerAmount = document.querySelector("compte-transaction-layer-level-1-header compte-ui-balance");
    if (headerAmount && signature.amount) {
        // Compared as numbers: the list shows credits without "+", the panel
        // header may show it.
        var panelAmount = parseDisplayedAmount(headerAmount.textContent);
        var rowAmount = parseDisplayedAmount(signature.amount);
        if (panelAmount === null || rowAmount === null) {
            return normalizeAmount(headerAmount.textContent) === signature.amount;
        }
        return Math.abs(panelAmount - rowAmount) < 0.005;
    }
    return true;
}

function isDetailPanelOpen() {
    return document.querySelector('[data-e2e="transaction-layer-level-1-header-title"]') !== null;
}

// Polls until condition() is true; returns false on timeout.
async function waitUntil(condition) {
    var start = Date.now();
    while (!condition()) {
        if (Date.now() - start > DETAIL_TIMEOUT_MS) return false;
        await wait(100);
    }
    return true;
}

// Reads every "name = value" pair (dt/dd) of the detail panel.
function readDetailFields() {
    var fields = {};
    var panel = document.querySelector("compte-transaction-layer-level-1");
    if (!panel) return fields;
    panel.querySelectorAll("dt").forEach(function (dt) {
        var dd = dt.nextElementSibling;
        if (dd && dd.tagName === "DD") {
            fields[normalizeText(dt.textContent)] = normalizeText(dd.textContent);
        }
    });
    return fields;
}

// Opens the detail panel of exactly this transaction and returns
// { ok, detail }. detail is the extra information to append to its label:
// - card payment: original label ("Libellé d'origine")
// - transfer: reason ("Motif") and transfer reference ("Référence du virement")
// ok is false when the panel could not be opened or read, which usually
// means the bank changed its page.
async function getTransactionDetail(item) {
    var failure = function (reason) {
        return { ok: false, detail: "", reason: reason };
    };
    var button = item.querySelector("button.label-wrapper");
    if (!button) {
        console.info("Detail button not found");
        return failure("no detail button");
    }

    var signature = getTransactionSignature(item);
    var isThisItemOpen = function () {
        return button.getAttribute("aria-expanded") === "true" && detailPanelMatches(signature);
    };

    if (!isThisItemOpen()) {
        // The open panel may belong to an identical transaction (same label,
        // date and amount): close it first so the panel read below is
        // guaranteed to be this item's one.
        if (isDetailPanelOpen() && detailPanelMatches(signature)) {
            closeDetailPanel();
            if (!(await waitUntil(function () { return !isDetailPanelOpen(); }))) {
                console.info("Detail panel did not close for", signature);
                return failure("previous panel did not close");
            }
        }
        button.click();
        if (!(await waitUntil(isThisItemOpen))) {
            console.info("Detail panel timeout for", signature);
            if (!isDetailPanelOpen()) return failure("panel did not open");
            if (button.getAttribute("aria-expanded") !== "true") return failure("row not marked open");
            return failure("panel title/date/amount differ from the row");
        }
    }
    await wait(DETAIL_SETTLE_MS);

    if (!document.querySelector("compte-transaction-layer-level-1 dt")) {
        // The panel opened but has no "name / value" fields at all (there is
        // always at least "Ajouter un tag / commentaire"): its structure is
        // not the expected one any more.
        console.info("Detail panel has no readable fields for", signature);
        return failure("panel has no fields");
    }
    var fields = readDetailFields();
    return {
        ok: true,
        fields: fields,
        detail: [fields["Libellé d'origine"] || fields["Motif"], fields["Référence du virement"]]
            .filter(Boolean)
            .join(" - "),
    };
}

function closeDetailPanel() {
    try {
        var back = document.querySelector('[data-e2e="transaction-layer-level-1-header-back-button"]');
        if (back) back.click();
    } catch (err) {
        console.info("Could not close detail panel", err);
    }
}

// ---------------------------------------------------------------------------
// Transactions captured from the bank API by capture_api.js (page context).
// ---------------------------------------------------------------------------

var CAPTURE_REQUEST_TYPE = "ce-export:get-transactions";
var CAPTURE_RESPONSE_TYPE = "ce-export:transactions";
var CAPTURE_COMPARE_TYPE = "ce-export:compare-details";
var CAPTURE_TIMEOUT_MS = 500;
// Transfers (sent: 07, received: 08): the detail panel shows "Motif" and
// "Référence du virement"; other types show "Libellé d'origine".
var TRANSFER_TYPE_CODES = ["07", "08"];
// Direct debits: the detail panel shows "Motif" (API field otherLabel).
var DIRECT_DEBIT_TYPE_CODES = ["02"];

var MONTHS_BY_ABBREVIATION = {
    "janv.": 1,
    "févr.": 2,
    mars: 3,
    "avr.": 4,
    mai: 5,
    juin: 6,
    "juil.": 7,
    août: 8,
    "sept.": 9,
    "oct.": 10,
    "nov.": 11,
    "déc.": 12,
};

// Parses the date shown in the list ("sam. 28 nov.") into { day, month }.
function parseDisplayedDate(dateStr) {
    var parts = normalizeText(dateStr).toLowerCase().split(" ");
    var day = parseInt(parts[1], 10);
    var month = MONTHS_BY_ABBREVIATION[parts[2]];
    if (!month || !day) return null;
    return { day: day, month: month };
}

function pad2(n) {
    return String(n).padStart(2, "0");
}

// "-1 000,00 €" -> -1000
function parseDisplayedAmount(text) {
    var cleaned = String(text || "").replace(/[^\d,+-]/g, "").replace(",", ".");
    var n = parseFloat(cleaned);
    return isNaN(n) ? null : n;
}

function matchKey(text) {
    return normalizeText(text).toLowerCase();
}

// Asks capture_api.js for the transactions it captured. Resolves with an
// empty list when the capture script is not there (page loaded before the
// extension was installed or updated).
function requestCapturedTransactions() {
    return new Promise(function (resolve) {
        var requestId = Math.random().toString(36).slice(2);
        var timer = setTimeout(function () {
            finish([]);
        }, CAPTURE_TIMEOUT_MS);
        function finish(list) {
            clearTimeout(timer);
            window.removeEventListener("message", onMessage);
            resolve(list);
        }
        function onMessage(event) {
            var data = event.data;
            if (event.source !== window || !data || data.type !== CAPTURE_RESPONSE_TYPE) return;
            if (data.requestId !== requestId) return;
            finish(Array.isArray(data.transactions) ? data.transactions : []);
        }
        window.addEventListener("message", onMessage);
        window.postMessage({ type: CAPTURE_REQUEST_TYPE, requestId: requestId }, "/");
    });
}

function isoDateMatches(iso, shownDate) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return false;
    return (
        parseInt(iso.slice(5, 7), 10) === shownDate.month &&
        parseInt(iso.slice(8, 10), 10) === shownDate.day
    );
}

// Returns a function that finds the captured transaction of a list row:
// same label, same amount, same day and month (operation date or accounting
// date: they differ for card payments). Each captured transaction is used
// once, so identical rows get identical transactions in list order.
function createTransactionMatcher(transactions) {
    var used = new Set();
    return function (row) {
        if (!row.shownDate || row.amount === null) return null;
        for (var i = 0; i < transactions.length; i++) {
            var t = transactions[i];
            if (used.has(t.id)) continue;
            if (matchKey(t.text) !== row.labelKey) continue;
            if (typeof t.amount !== "number" || Math.abs(t.amount - row.amount) > 0.005) continue;
            var iso = isoDateMatches(t.date, row.shownDate)
                ? t.date
                : isoDateMatches(t.accountingDate, row.shownDate)
                  ? t.accountingDate
                  : null;
            if (!iso) continue;
            used.add(t.id);
            return { transaction: t, year: parseInt(iso.slice(0, 4), 10) };
        }
        return null;
    };
}

// Same content as the detail panel, built from the API fields. Returns null
// when the panel must be read instead.
function getApiDetail(t) {
    if (DIRECT_DEBIT_TYPE_CODES.indexOf(t.typeCode) !== -1) {
        // No otherLabel: let the panel decide.
        return normalizeText(t.otherLabel) || null;
    }
    if (TRANSFER_TYPE_CODES.indexOf(t.typeCode) !== -1) {
        return [t.label2, t.label3].map(normalizeText).filter(Boolean).join(" - ");
    }
    return normalizeText(t.originalText);
}

// Reads what the export needs from a list row.
function readRow(item) {
    var label = $(item).find("compte-ui-highlight").first().text().trim();
    var date = $(item).find(".date-location").text().split("-")[0].trim();
    var montant = $(item)
        .find('compte-ui-balance[data-e2e="transaction-item-balance"]')
        .text()
        .replace("€", "")
        .replace(/\s/g, "")
        .trim();
    return {
        label: label,
        labelKey: matchKey(label),
        date: date,
        shownDate: parseDisplayedDate(date),
        montant: montant,
        amount: parseDisplayedAmount(montant),
    };
}

async function startCSVDownload(e) {
    if (window.__ceExportRunning) {
        console.log("Export already running");
        return;
    }
    window.__ceExportRunning = true;
    try {
        await runCSVDownload();
    } finally {
        window.__ceExportRunning = false;
        resetExportButton();
    }
}

function getHistoryItems() {
    return $("compte-historic-advanced-transactions-list-by-contract compte-ui-transaction-item");
}

async function runCSVDownload() {
    console.log("START caisse epargne comptes retrieval");
    var items = getHistoryItems();
    clearExportWarning();
    if (items.length === 0) {
        showExportWarning(
            "Aucune opération trouvée dans l'historique : la page de la Caisse d'Épargne a peut-être changé. Aucun fichier n'a été téléchargé.",
        );
        return;
    }

    var captured = await requestCapturedTransactions();
    var findCaptured = createTransactionMatcher(captured);

    var detailsEnabled = true;
    var consecutiveDetailFailures = 0;
    var detailFailures = 0;
    var detailSkipped = 0;
    var fromApi = 0;
    var fromPanel = 0;
    var data = [];

    for (var i = 0; i < items.length; i++) {
        setExportProgress(i + 1, items.length);
        var row = readRow(items[i]);
        var label = row.label;
        var labelDetail = "";
        var year = null;

        var match = findCaptured(row);
        var apiDetail = match ? getApiDetail(match.transaction) : null;
        if (match) year = match.year;
        if (apiDetail !== null) {
            fromApi++;
            labelDetail = apiDetail;
        } else if (detailsEnabled) {
            // Not captured: read the detail panel (slower).
            fromPanel++;
            var detailResult;
            try {
                detailResult = await getTransactionDetail(items[i]);
            } catch (err) {
                console.error("Detail retrieval failed", err);
                detailResult = { ok: false, detail: "" };
            }
            if (detailResult.ok) {
                consecutiveDetailFailures = 0;
                labelDetail = detailResult.detail;
            } else {
                detailFailures++;
                consecutiveDetailFailures++;
                if (consecutiveDetailFailures >= MAX_CONSECUTIVE_DETAIL_FAILURES) {
                    detailsEnabled = false;
                    console.warn("Extended labels disabled after repeated failures");
                }
            }
        } else {
            detailSkipped++;
        }
        if (labelDetail && labelDetail.toLowerCase() !== label.toLowerCase()) {
            label += " - " + labelDetail;
        }

        var fullDate = "Format de mois non reconnu";
        if (row.shownDate) {
            if (!year) year = inferTransactionYear(row.shownDate.month, row.shownDate.day);
            fullDate = year + "-" + pad2(row.shownDate.month) + "-" + pad2(row.shownDate.day);
        }

        data.push({
            date: fullDate,
            montant: row.montant,
            label: label,
        });
    }

    if (fromPanel > 0) closeDetailPanel();
    console.log(
        "Export: " + items.length + " rows, " + fromApi + " detailed from the API (" +
            captured.length + " captured), " + fromPanel + " through the detail panel",
    );

    var withoutDetail = detailFailures + detailSkipped;
    if (!detailsEnabled) {
        showExportWarning(
            "Export réduit : les libellés étendus n'ont pas pu être récupérés (" +
                withoutDetail + "/" + items.length +
                " opérations sans libellé étendu). La page de la Caisse d'Épargne a probablement changé ; le CSV contient les libellés simples.",
        );
    } else if (withoutDetail > 0) {
        showExportWarning(
            withoutDetail + "/" + items.length +
                " opération(s) exportée(s) sans libellé étendu (détail illisible). Le reste de l'export est complet.",
        );
    } else if (captured.length === 0) {
        showExportWarning(
            "Export complet, mais lent : les opérations n'ont pas pu être lues directement. Rechargez la page (F5) avant d'exporter pour un export instantané.",
            "info",
        );
    }

    var headers = ["date", "montant", "libelle"];

    var today = new Date();
    var filename = "releves_compte_";
    filename += today.toISOString().substring(0, 10);

    exportCSVFile(headers, data, filename);
}

// ---------------------------------------------------------------------------
// Console check: ceCompareDetails() (defined by capture_api.js) compares, for
// each row, the detail built from the API with the one read from the detail
// panel. Only counts and field names are printed, never values.
// ---------------------------------------------------------------------------

var COMPARED_PANEL_FIELDS = ["Libellé d'origine", "Motif", "Référence du virement"];
var COMPARED_API_FIELDS = [
    "text",
    "originalText",
    "label2",
    "label3",
    "otherLabel",
];

async function compareDetails() {
    if (window.__ceExportRunning) {
        console.info("[CE compare] an export is running, try again later");
        return;
    }
    window.__ceExportRunning = true;
    try {
        var items = getHistoryItems();
        var captured = await requestCapturedTransactions();
        var findCaptured = createTransactionMatcher(captured);
        var byType = {};
        var sources = {};
        var failures = {};

        for (var i = 0; i < items.length; i++) {
            setExportProgress(i + 1, items.length);
            var row = readRow(items[i]);
            var match = findCaptured(row);
            var typeKey = match ? "type " + (match.transaction.typeCode || "?") : "not captured";
            var stats = (byType[typeKey] = byType[typeKey] || {
                rows: 0,
                identical: 0,
                different: 0,
                panelUnreadable: 0,
            });
            stats.rows++;

            var panel;
            try {
                panel = await getTransactionDetail(items[i]);
            } catch (err) {
                panel = { ok: false, reason: "error" };
            }
            if (!panel.ok) {
                stats.panelUnreadable++;
                var failureKey = typeKey + " : " + (panel.reason || "unknown");
                failures[failureKey] = (failures[failureKey] || 0) + 1;
                continue;
            }
            if (!match) continue;

            var t = match.transaction;
            var apiDetail = getApiDetail(t);
            if (apiDetail === null) stats.panelOnly = (stats.panelOnly || 0) + 1;
            else if (matchKey(panel.detail) === matchKey(apiDetail)) stats.identical++;
            else stats.different++;

            // Which API field holds each panel field?
            COMPARED_PANEL_FIELDS.forEach(function (name) {
                if (!panel.fields[name]) return;
                var found = COMPARED_API_FIELDS.filter(function (f) {
                    return matchKey(t[f]) === matchKey(panel.fields[name]);
                });
                var key = typeKey + " « " + name + " » = " + (found.join(" / ") || "no API field");
                sources[key] = (sources[key] || 0) + 1;
            });
        }
        closeDetailPanel();
        console.log("[CE compare] " + items.length + " rows, " + captured.length + " captured transactions");
        console.table(byType);
        console.table(sources);
        console.table(failures);
    } finally {
        window.__ceExportRunning = false;
        resetExportButton();
    }
}

if (!window.__ceCompareListenerInstalled) {
    window.__ceCompareListenerInstalled = true;
    window.addEventListener("message", function (event) {
        if (event.source === window && event.data && event.data.type === CAPTURE_COMPARE_TYPE) {
            compareDetails();
        }
    });
}
