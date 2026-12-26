#!/usr/bin/env bash
# Runs the Maestro E2E suite (apps/mobile/.maestro) against a release build on
# an Android emulator. Physical phones are refused on purpose: every flow wipes
# the app's data (clearState).
#
#   pnpm e2e                      build, install, run every flow
#   pnpm e2e .maestro/budgets.yaml   one flow (extra args go to `maestro test`)
#   E2E_SKIP_BUILD=1 pnpm e2e     reuse the last release APK
#   E2E_DEVICE=emulator-5556 pnpm e2e
set -euo pipefail
cd "$(dirname "$0")/.."

export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true

device="${E2E_DEVICE:-$(adb devices | awk '$1 ~ /^emulator-[0-9]+$/ && $2 == "device" { print $1; exit }')}"
if [ -z "$device" ]; then
  echo "No Android emulator is running. Start one, e.g.: emulator -avd Medium_Phone_API_37.0" >&2
  exit 1
fi
case "$device" in
  emulator-*) ;;
  *) echo "Refusing $device: the E2E flows wipe the app's data. Use an emulator." >&2; exit 1 ;;
esac

apk=android/app/build/outputs/apk/release/app-release.apk
if [ "${E2E_SKIP_BUILD:-}" != 1 ]; then
  (cd android && ./gradlew :app:assembleRelease -q)
fi
adb -s "$device" install -r "$apk" > /dev/null

if [ "$#" -eq 0 ]; then set -- .maestro; fi
maestro --device "$device" test "$@"
