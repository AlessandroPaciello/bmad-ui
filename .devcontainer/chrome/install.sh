#!/usr/bin/env bash
set -euo pipefail

# chrome-devtools-mcp supporta ufficialmente solo Google Chrome (o Chrome for Testing),
# che per Linux esiste solo amd64: su arm64 la skill browser-testing resta senza browser.
if [ "$(dpkg --print-architecture)" != "amd64" ]; then
  echo "Google Chrome non esiste per $(dpkg --print-architecture): salto l'installazione"
  exit 0
fi

# Il .deb ufficiale porta con sé le dipendenze e il sandbox setuid di Chrome,
# che serve perché Chrome parta come utente normale dentro Docker.
apt-get update
curl -fsSL -o /tmp/google-chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
apt-get install -y --no-install-recommends /tmp/google-chrome.deb
rm -f /tmp/google-chrome.deb
rm -rf /var/lib/apt/lists/*

# Nel container non c'è un display: chrome-devtools-mcp legge le opzioni globali da
# ~/.config/cd4a/config.json, così .mcp.json e opencode.json restano uguali all'host
# (dove Chrome si apre con la finestra).
# ~/.config va creata dall'utente, altrimenti sarebbe di root e le altre feature non ci scrivono.
su "$_REMOTE_USER" -c 'mkdir -p ~/.config'
CONFIG_DIR="$_REMOTE_USER_HOME/.config/cd4a"
mkdir -p "$CONFIG_DIR"
# --no-sandbox: il sandbox di Chrome deve creare namespace, che il profilo seccomp di default
# di Docker vieta ("setuid sandbox: failed to move to new namespaces"). L'isolamento lo dà
# il container (utente senza sudo, niente socket Docker), come nelle immagini di Puppeteer.
cat > "$CONFIG_DIR/config.json" <<'EOF'
{
  "headless": true,
  "chromeArg": ["--no-sandbox"]
}
EOF
# Di root e in sola lettura: la documentazione di chrome-devtools-mcp chiede che l'agente
# non possa modificare questo file (può impostare executablePath e chromeArg).
chown -R root:root "$CONFIG_DIR"
chmod 755 "$CONFIG_DIR"
chmod 644 "$CONFIG_DIR/config.json"
