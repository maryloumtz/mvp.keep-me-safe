#!/usr/bin/env bash
set -euo pipefail

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mobile_ip="${1:?Usage: bash scripts/setup-mobile-https.sh ADRESSE_IP_DU_MAC}"
if [[ ! "$mobile_ip" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo 'Fournir une adresse IPv4, par exemple 192.168.1.20.' >&2
  exit 1
fi

cert_dir="$project_root/.local/https"
umask 077
mkdir -p "$cert_dir"

# Une autorité locale stable : les renouvellements ne demandent pas de réinstaller sa confiance.
if [[ ! -f "$cert_dir/ca.key" || ! -f "$cert_dir/ca.crt" ]]; then
  cat > "$cert_dir/ca.cnf" <<'CONFIG'
[req]
prompt = no
distinguished_name = dn
x509_extensions = ca
[dn]
CN = KeepMeSafe Local Development CA
[ca]
basicConstraints = critical,CA:TRUE,pathlen:0
keyUsage = critical,keyCertSign,cRLSign
subjectKeyIdentifier = hash
CONFIG
  openssl req -x509 -newkey rsa:3072 -nodes -sha256 -days 365 \
    -config "$cert_dir/ca.cnf" -keyout "$cert_dir/ca.key" -out "$cert_dir/ca.crt"
fi

cat > "$cert_dir/server.cnf" <<CONFIG
[req]
prompt = no
distinguished_name = dn
req_extensions = server
[dn]
CN = KeepMeSafe Local Development
[server]
basicConstraints = critical,CA:FALSE
keyUsage = critical,digitalSignature,keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = DNS:localhost,IP:127.0.0.1,IP:$mobile_ip
CONFIG

openssl req -new -newkey rsa:2048 -nodes -sha256 \
  -config "$cert_dir/server.cnf" -keyout "$cert_dir/server.key" -out "$cert_dir/server.csr"
openssl x509 -req -sha256 -days 90 -in "$cert_dir/server.csr" \
  -CA "$cert_dir/ca.crt" -CAkey "$cert_dir/ca.key" -CAcreateserial \
  -extfile "$cert_dir/server.cnf" -extensions server -out "$cert_dir/server.crt"

# Seul le certificat PUBLIC de l'autorité est proposé au téléphone, jamais les clés privées.
openssl x509 -in "$cert_dir/ca.crt" -outform DER -out "$cert_dir/ca.cer"
chmod 644 "$cert_dir/ca.cer"

echo "Certificat téléphone : http://$mobile_ip:8081/keepmesafe-local-ca.cer"
echo "Application HTTPS : https://$mobile_ip:8443"
echo 'Démarrer : docker compose -p keepmesafe-mobile -f docker-compose.mobile.yml up -d --force-recreate'
