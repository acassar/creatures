#!/usr/bin/env bash
# Installe l'APK sur l'émulateur, le lance et vérifie qu'il reste en vie.
set -euo pipefail
id=fr.cassar.creatures
adb install "$1"
adb logcat -c
adb shell monkey -p "$id" -c android.intent.category.LAUNCHER 1 > /dev/null
sleep 30
adb exec-out screencap -p > apk/ecran.png
if ! adb shell pidof "$id" > /dev/null; then
  adb logcat -d | grep -iE 'fatal|androidruntime|rust' | tail -n 30
  echo "::error title=Essai Android::l'application s'est arrêtée"
  exit 1
fi
echo "::notice title=Essai Android::installation et lancement réussis"
