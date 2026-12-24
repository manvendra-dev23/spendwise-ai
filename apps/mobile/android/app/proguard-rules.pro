# App-specific R8 keep rules.
#
# Currently none are needed: every native library ships its own consumer rules,
# and our SpendwiseSpeech Turbo Module is referenced from Codegen-generated code,
# so R8 sees it as used. Checked on a release build (2026-12-25): Home, charts,
# voice capture (speech module), CSV share sheet and deep links all worked.
#
# If a release build crashes with ClassNotFoundException / NoSuchMethodError,
# add a -keep rule for that class here and note why.
