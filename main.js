// Service Worker (main.js)

// Injecte les scripts nécessaires dans l'onglet actif, puis exécute startCSVDownload
function injectAndStart(tabId) {
  chrome.scripting.executeScript(
    {
      target: { tabId: tabId },
      files: ["jquery-2.min.js"],
    },
    () => {
      chrome.scripting.executeScript(
        {
          target: { tabId: tabId },
          files: ["data_to_csv.js"],
        },
        () => {
          chrome.scripting.executeScript({
            target: { tabId: tabId },
            func: () => {
              if (typeof startCSVDownload === "function") {
                startCSVDownload();
              } else {
                console.error("La fonction startCSVDownload n'est pas définie !");
              }
            },
          });
        },
      );
    },
  );
}

// Gestion des clics sur l'icône de l'extension
chrome.action.onClicked.addListener((tab) => {
  if (tab && tab.id) {
    console.log("Clic sur l'icône détecté. ID de l'onglet :", tab.id);
    injectAndStart(tab.id);
  } else {
    console.error("Impossible d'identifier l'onglet actif.");
  }
});

// // Événement déclenché quand l'extension est installée ou mise à jour
chrome.runtime.onInstalled.addListener(() => {
  console.log("Extension installée ou mise à jour");
});

// // Gérer dynamiquement l'affichage de l'icône de l'extension
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  // Vérifie si l'URL correspond à un site supporté
  if (tab.url && tab.url.includes("www.caisse-epargne.fr")) {
    // Active l'icône pour cet onglet
    chrome.action.enable(tabId);
  } else {
    // Désactive l'icône pour les autres onglets
    chrome.action.disable(tabId);
  }
});

// ---------------------------------------------------------------------------
// "Envoyer vers Comptes": the page asks the service worker to post the
// operations to the spreadsheet's Apps Script web app. The web app address
// and password stay here (chrome.storage.local) and never reach the page.
// ---------------------------------------------------------------------------

const SHEET_URL_PATTERN = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;

async function postToSheet(body) {
  const { sheetUrl, sheetSecret } = await chrome.storage.local.get(["sheetUrl", "sheetSecret"]);
  if (!sheetUrl || !sheetSecret) return { ok: false, error: "not-configured" };
  if (!SHEET_URL_PATTERN.test(sheetUrl)) return { ok: false, error: "bad-url" };
  let response;
  try {
    response = await fetch(sheetUrl, {
      method: "POST",
      // text/plain: what Apps Script web apps accept without extra setup.
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...body, secret: sheetSecret }),
      redirect: "follow",
    });
  } catch (err) {
    return { ok: false, error: "network", detail: String(err && err.message) };
  }
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch (err) {
    // Usually an HTML page: wrong deployment access or address.
    return { ok: false, error: "bad-response", status: response.status };
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message.type !== "string") return false;
  if (message.type === "ce-export:send-to-sheet") {
    postToSheet(message.payload || {}).then(sendResponse);
    return true; // async response
  }
  if (message.type === "ce-export:open-options") {
    chrome.runtime.openOptionsPage();
    return false;
  }
  return false;
});
