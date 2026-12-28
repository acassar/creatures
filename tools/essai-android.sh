#!/usr/bin/env bash
# Installe l'APK sur l'émulateur, le lance et vérifie qu'il reste en vie.
set -euo pipefail
id=fr.cassar.creatures
adb install "$1"
adb logcat -c
adb shell monkey -p "$id" -c android.intent.category.LAUNCHER 1 > /dev/null
sleep 30
adb exec-out screencap -p > apk/ecran.png
# En cas d'arrêt, la cause est dans le journal des plantages : on la remonte.
crashed() {
  adb logcat -d -b crash | tail -n 60
  cause=$(adb logcat -d -b crash | grep -m 6 -E 'Exception|Error|signal|panic' | cut -c 34- | tr '\n' ' ')
  echo "::error title=Essai Android::$1 $cause"
  exit 1
}
adb shell pidof "$id" > /dev/null || crashed "l'application s'est arrêtée."
# Le widget est bien déclaré, et un soin demandé depuis lui ne casse rien.
adb shell dumpsys appwidget | grep -q PocketWidget || { echo "::error title=Essai Android::widget absent"; exit 1; }
adb shell am start -n "$id/.MainActivity" --es care hunger > /dev/null
sleep 10
adb shell pidof "$id" > /dev/null || crashed "arrêt après le soin."
echo "::notice title=Essai Android::installation et lancement réussis"
