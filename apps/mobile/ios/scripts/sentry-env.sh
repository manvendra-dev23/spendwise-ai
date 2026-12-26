# Sourced by the Sentry steps of the Xcode build (bundle-react-native.sh and the
# "Upload Debug Symbols to Sentry" phase).
#
# Uploads (JS source map, dSYMs) need a Sentry auth token on this Mac, in
# ~/.sentryclirc or SENTRY_AUTH_TOKEN; never in the repo. Without one, builds
# still work and simply skip the upload. Debug builds never upload (the SDK's
# scripts skip them). Org and project come from ios/sentry.properties.

SENTRY_RN_PATH="$PROJECT_DIR/../../../node_modules/@sentry/react-native" # pnpm hoists to the repo root
export SENTRY_COPY_OPTIONS_FILE=false # options are set in code (src/services/crashReporting.ts)

if [ -z "$SENTRY_AUTH_TOKEN" ] && [ ! -f "$HOME/.sentryclirc" ]; then
  echo "note: no Sentry auth token (~/.sentryclirc or SENTRY_AUTH_TOKEN), skipping Sentry uploads"
  export SENTRY_DISABLE_AUTO_UPLOAD=true
fi
