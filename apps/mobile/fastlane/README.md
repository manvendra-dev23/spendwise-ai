fastlane documentation
----

# Installation

Make sure you have the latest version of the Xcode command line tools installed:

```sh
xcode-select --install
```

For _fastlane_ installation instructions, see [Installing _fastlane_](https://docs.fastlane.tools/#installing-fastlane)

# Available Actions

## Android

### android build

```sh
[bundle exec] fastlane android build
```

Signed release AAB (upload key from ~/.gradle/gradle.properties); nothing is uploaded

### android beta

```sh
[bundle exec] fastlane android beta
```

Build and upload to a Play testing track. Options: track:internal|alpha|beta, status:completed|draft, allow_dirty:true

### android promote

```sh
[bundle exec] fastlane android promote
```

Promote the newest build of a track. Options: from:internal, to:alpha|beta, status:completed|draft

----


## iOS

### ios build

```sh
[bundle exec] fastlane ios build
```

Signed App Store IPA (automatic signing; profiles fetched with the API key); nothing is uploaded

### ios beta

```sh
[bundle exec] fastlane ios beta
```

Build and upload to TestFlight. Options: allow_dirty:true

----

This README.md is auto-generated and will be re-generated every time [_fastlane_](https://fastlane.tools) is run.

More information about _fastlane_ can be found on [fastlane.tools](https://fastlane.tools).

The documentation of _fastlane_ can be found on [docs.fastlane.tools](https://docs.fastlane.tools).
