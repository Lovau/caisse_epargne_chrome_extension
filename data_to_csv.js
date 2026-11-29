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

// Shows a dismissible warning box just below the export button.
function showExportWarning(message) {
    clearExportWarning();
    console.warn(message);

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
        return normalizeAmount(headerAmount.textContent) === signature.amount;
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
    var failure = { ok: false, detail: "" };
    var button = item.querySelector("button.label-wrapper");
    if (!button) {
        console.warn("Detail button not found");
        return failure;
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
                console.warn("Detail panel did not close for", signature);
                return failure;
            }
        }
        button.click();
        if (!(await waitUntil(isThisItemOpen))) {
            console.warn("Detail panel timeout for", signature);
            return failure;
        }
    }
    await wait(DETAIL_SETTLE_MS);

    if (!document.querySelector("compte-transaction-layer-level-1 dt")) {
        // The panel opened but has no "name / value" fields at all (there is
        // always at least "Ajouter un tag / commentaire"): its structure is
        // not the expected one any more.
        console.warn("Detail panel has no readable fields for", signature);
        return failure;
    }
    var fields = readDetailFields();
    return {
        ok: true,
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
        console.warn("Could not close detail panel", err);
    }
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

async function runCSVDownload() {
    console.log("START caisse epargne comptes retrieval");
    // type of HTML tag for a given line container
    // var items = $("compte-transaction-item");
    var items = $("compte-historic-advanced-transactions-list-by-contract compte-ui-transaction-item");
    console.log("items", items);
    clearExportWarning();
    if (items.length === 0) {
        showExportWarning(
            "Aucune opération trouvée dans l'historique : la page de la Caisse d'Épargne a peut-être changé. Aucun fichier n'a été téléchargé.",
        );
        return;
    }
    var detailsEnabled = true;
    var consecutiveDetailFailures = 0;
    var detailFailures = 0;
    var detailSkipped = 0;
    var label, labelDetail, date, montant, date2, month, dateParts, fullDate;
    var data = [];
    const months = [
        "jan",
        "fév",
        "mar",
        "avr",
        "mai",
        "juin",
        "juil",
        "août",
        "sept",
        "oct",
        "nov",
        "déc",
    ];
    for (var i = 0; i < items.length; i++) {
        // label = $(items[i]).find("compte-highlight").first().text().trim();
        setExportProgress(i + 1, items.length);
        label = $(items[i]).find("compte-ui-highlight").first().text().trim();
        date = $(items[i]).find(".date-location").text().split("-")[0].trim();

        labelDetail = "";
        if (detailsEnabled) {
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

        console.log("label", label, "date", date);

        function convertirDate(dateStr) {

            // 1. Mapping des abréviations de mois français vers leur index (01-12)
            const moisMap = {
                "janv.": "01",
                "févr.": "02",
                mars: "03",
                "avr.": "04",
                mai: "05",
                juin: "06",
                "juil.": "07",
                août: "08",
                "sept.": "09",
                "oct.": "10",
                "nov.": "11",
                "déc.": "12",
            };

            // 2. Nettoyage et découpage de la chaîne (ex: ["jeu.", "5", "févr."])
            const parties = dateStr.toLowerCase().split(" ");

            // 3. Extraction du jour et du mois
            let jour = parties[1];
            const moisAbrege = parties[2];

            // Ajout d'un zéro initial pour le jour si nécessaire (ex: "5" -> "05")
            jour = jour.padStart(2, "0");

            // Récupération du mois numérique
            const mois = moisMap[moisAbrege];

            if (!mois) {
                return "Format de mois non reconnu";
            }

            // 4. Déduction de l'année (la page n'affiche que le jour et le mois)
            const annee = inferTransactionYear(parseInt(mois, 10), parseInt(jour, 10));

            // 5. Assemblage au format ISO 8601
            return `${annee}-${mois}-${jour}`;
        }
        fullDate = convertirDate(date);

        montant = $(items[i])
            // .find("compte-balance")
            .find('compte-ui-balance[data-e2e="transaction-item-balance"]')
            .text()
            .replace("€", "")
            .replace(/\s/g, "")
            .trim();

        // items[i].click();
        // items[i].addEventListener("click", (e) => {
        //     console.log("Événement cliqué:", e);
        // });

        // if (items[i]) {
        //     const pointerDownEvent = new PointerEvent("pointerdown", {
        //         bubbles: true,
        //         cancelable: true,
        //         pointerId: 1,
        //         pointerType: "mouse", // Peut être "mouse", "pen", ou "touch"
        //         isPrimary: true,
        //     });

        //     const pointerUpEvent = new PointerEvent("pointerup", {
        //         bubbles: true,
        //         cancelable: true,
        //         pointerId: 1,
        //         pointerType: "mouse",
        //         isPrimary: true,
        //     });

        //     items[i].dispatchEvent(pointerDownEvent);
        //     items[i].dispatchEvent(pointerUpEvent);

        //     // Facultatif : Émettre un événement "click" si nécessaire
        //     const clickEvent = new MouseEvent("click", {
        //         bubbles: true,
        //         cancelable: true,
        //         view: window,
        //     });
        //     items[i].dispatchEvent(clickEvent);

        //     labelDetail = $("compte-layer-item:first div.value")
        //         .text()
        //         .replace(/\s\s+/g, " ")
        //         .trim();
        //     label += " / " + labelDetail;
        // }
        console.log("DEBUG", {
            date1: date,
            date2: fullDate,
            montant: montant,
            label: label,
            labelDetail: labelDetail,
        });
        // break;

        data.push({
            date: fullDate,
            montant: montant,
            label: label,
        });
    }

    closeDetailPanel();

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
    }

    var headers = ["date", "montant", "libelle"];

    var today = new Date();
    var filename = "releves_compte_";
    filename += today.toISOString().substring(0, 10);

    // e.stopPropagation();
    exportCSVFile(headers, data, filename);
}
