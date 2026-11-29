// Runs in the page's own JavaScript context ("world": "MAIN") as soon as the
// page starts loading, before the bank's application.
//
// The bank page loads its transactions from its "pfm" API
// (/pfm/user/v1.1/transactions). This script listens to those responses as
// they arrive and keeps, in memory only, the few fields needed to enrich the
// exported labels. Nothing is stored or sent anywhere: the extension's
// export script asks for the captured transactions with window.postMessage.
// IBAN, BIC, addresses and other fields are never kept.

(function () {
    if (window.__ceCaptureInstalled) return;
    window.__ceCaptureInstalled = true;

    var TRANSACTIONS_URL = /\/pfm\/user\/v[\d.]+\/transactions(?:[?#]|$)/;
    var REQUEST_TYPE = "ce-export:get-transactions";
    var RESPONSE_TYPE = "ce-export:transactions";
    var COMPARE_TYPE = "ce-export:compare-details";

    var transactionsById = new Map();

    function str(value) {
        return typeof value === "string" ? value : "";
    }

    function keep(t) {
        if (!t || typeof t !== "object" || t.id === undefined) return;
        var p = t.parsedData && typeof t.parsedData === "object" ? t.parsedData : {};
        transactionsById.set(String(t.id), {
            id: String(t.id),
            amount: typeof t.amount === "number" ? t.amount : Number(t.amount),
            text: str(t.text),
            date: str(t.date).slice(0, 10),
            accountingDate: str(p.accountingDate).slice(0, 10),
            typeCode: str(p.transactionTypeCode),
            originalText: str(p.originalText),
            label2: str(p.label2),
            label3: str(p.label3),
            // Direct debits (02): the panel's "Motif".
            otherLabel: str(p.otherLabel),
        });
    }

    function ingest(body) {
        try {
            var json = body;
            if (typeof body === "string") {
                json = JSON.parse(body.replace(/^\)\]\}',?\s*/, ""));
            }
            if (json && Array.isArray(json.data)) json.data.forEach(keep);
        } catch (err) {
            console.warn("[CE export] transactions response not readable", err && err.message);
        }
    }

    function isTransactionsUrl(url) {
        try {
            return TRANSACTIONS_URL.test(new URL(String(url), location.href).pathname);
        } catch (err) {
            return false;
        }
    }

    // XMLHttpRequest (used by Angular's HttpClient).
    var originalOpen = XMLHttpRequest.prototype.open;
    var originalSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (method, url) {
        this.__ceCapture = isTransactionsUrl(url);
        return originalOpen.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function () {
        if (this.__ceCapture) {
            this.addEventListener("load", function () {
                if (this.status < 200 || this.status >= 300) return;
                if (this.responseType === "" || this.responseType === "text") ingest(this.responseText);
                else if (this.responseType === "json") ingest(this.response);
            });
        }
        return originalSend.apply(this, arguments);
    };

    // fetch, in case the application switches to it.
    if (typeof window.fetch === "function") {
        var originalFetch = window.fetch;
        window.fetch = function (input) {
            var url = input && typeof input === "object" && "url" in input ? input.url : input;
            var promise = originalFetch.apply(this, arguments);
            if (isTransactionsUrl(url)) {
                promise.then(function (response) {
                    if (response && response.ok) response.clone().text().then(ingest, function () {});
                }, function () {});
            }
            return promise;
        };
    }

    // The export script (isolated content script) asks for the captured data.
    window.addEventListener("message", function (event) {
        if (event.source !== window || !event.data || event.data.type !== REQUEST_TYPE) return;
        window.postMessage(
            {
                type: RESPONSE_TYPE,
                requestId: event.data.requestId,
                transactions: Array.from(transactionsById.values()),
            },
            "/",
        );
    });

    // Console helper: compares the details read from the API with the ones
    // read from the detail panel (counts only, no values).
    window.ceCompareDetails = function () {
        window.postMessage({ type: COMPARE_TYPE }, "/");
        return "Comparison started, results will be printed in this console.";
    };
})();
