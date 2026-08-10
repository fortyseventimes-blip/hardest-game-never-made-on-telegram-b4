#!/usr/bin/env bash
# pack.sh — собирает два дистрибутива для раздачи:
#   dist/ut3-host.zip   — для машины хоста  (host/*  + common/*)
#   dist/ut3-client.zip — для второго игрока (client/* + common/*)
#
# В каждом zip common/ лежит рядом с .bat, поэтому deploy-*.bat находит config.ps1.
set -euo pipefail
cd "$(dirname "$0")"

rm -rf dist build
mkdir -p dist build/host build/client

# --- host ---
cp host/deploy-host.bat host/host-game.ps1 host/notes.md build/host/
cp -r common build/host/common
( cd build/host && zip -qr ../../dist/ut3-host.zip . )

# --- client ---
cp client/deploy-client.bat client/join-game.ps1 build/client/
cp -r common build/client/common
( cd build/client && zip -qr ../../dist/ut3-client.zip . )

rm -rf build
echo "Готово:"
ls -lh dist/*.zip
