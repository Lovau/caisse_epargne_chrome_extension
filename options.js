// Options page: web app address and password used by "Envoyer vers Comptes".

const urlInput = document.getElementById("url");
const secretInput = document.getElementById("secret");
const status = document.getElementById("status");

const ERRORS = {
  "not-configured": "Renseignez l'adresse et le mot de passe.",
  "bad-url": "L'adresse doit être de la forme https://script.google.com/macros/s/…/exec.",
  unauthorized: "Mot de passe refusé par le script.",
  network: "Le script n'a pas pu être joint (connexion ?).",
  "bad-response": "Réponse inattendue : vérifiez l'adresse et que l'application Web est accessible à « Tout le monde ».",
};

function setStatus(text, kind) {
  status.textContent = text;
  status.className = kind || "";
}

chrome.storage.local.get(["sheetUrl", "sheetSecret"]).then(({ sheetUrl, sheetSecret }) => {
  urlInput.value = sheetUrl || "";
  secretInput.value = sheetSecret || "";
});

document.getElementById("save").addEventListener("click", async () => {
  await chrome.storage.local.set({
    sheetUrl: urlInput.value.trim(),
    sheetSecret: secretInput.value.trim(),
  });
  setStatus("Enregistré. Test de la connexion…");
  const result = await chrome.runtime.sendMessage({
    type: "ce-export:send-to-sheet",
    payload: { action: "ping" },
  });
  if (result && result.ok) {
    setStatus("Connexion réussie (script version " + result.version + ").", "ok");
  } else {
    const error = result && result.error;
    setStatus(ERRORS[error] || "Erreur : " + (error || "inconnue"), "error");
  }
});
