#!/bin/bash
# Xcode phase "Bundle React Native code and images", run through React Native's
# with-environment.sh. Bundles the JS exactly like react-native-xcode.sh, and for
# Release builds also writes the source map and uploads it to Sentry (see
# sentry-env.sh for when the upload is skipped).
set -e
source "$(dirname "$0")/sentry-env.sh"
exec /bin/bash "$SENTRY_RN_PATH/scripts/sentry-xcode.sh" "$REACT_NATIVE_PATH/scripts/react-native-xcode.sh"
