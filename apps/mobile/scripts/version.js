#!/usr/bin/env node
/**
 * One version for both stores, kept in three files:
 *   android/app/build.gradle                versionName / versionCode
 *   ios/SpendWiseAI.xcodeproj/project.pbxproj  MARKETING_VERSION / CURRENT_PROJECT_VERSION
 *   src/config.ts                            appVersion / appBuild (shown in Settings → About)
 *
 *   pnpm bump               show the current version
 *   pnpm bump check         fail if the files disagree
 *   pnpm bump json          the same check, printed as {"version","build"} (Fastlane reads it)
 *   pnpm bump build         same version, next build number (a re-upload)
 *   pnpm bump patch|minor|major
 *   pnpm bump 1.4.0
 *
 * The build number is shared by both platforms and goes up on every bump: Play
 * rejects a versionCode it has seen before, App Store Connect a build number it
 * has seen for that version.
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const FILES = {
  gradle: path.join(ROOT, 'android/app/build.gradle'),
  pbxproj: path.join(ROOT, 'ios/SpendWiseAI.xcodeproj/project.pbxproj'),
  config: path.join(ROOT, 'src/config.ts'),
};

// Apple allows up to three period-separated integers; Play's versionName is free-form.
const VERSION_RE = /^\d+(\.\d+){0,2}$/;
// Play's ceiling for versionCode.
const MAX_BUILD = 2100000000;

const FIELDS = [
  { file: 'gradle', name: 'versionName', re: /^(\s*versionName ")([^"]*)(")/gm, kind: 'version' },
  { file: 'gradle', name: 'versionCode', re: /^(\s*versionCode )(\d+)()/gm, kind: 'build' },
  { file: 'pbxproj', name: 'MARKETING_VERSION', re: /(MARKETING_VERSION = )([^;]*)(;)/g, kind: 'version' },
  { file: 'pbxproj', name: 'CURRENT_PROJECT_VERSION', re: /(CURRENT_PROJECT_VERSION = )([^;]*)(;)/g, kind: 'build' },
  { file: 'config', name: 'appVersion', re: /^(\s*appVersion: ')([^']*)(')/gm, kind: 'version' },
  { file: 'config', name: 'appBuild', re: /^(\s*appBuild: )(\d+)(,)/gm, kind: 'build' },
];

/** Reads every field and checks they agree. Throws with the full list if not. */
function readVersions(sources) {
  const found = FIELDS.map(field => {
    const values = [...sources[field.file].matchAll(field.re)].map(m => m[2]);
    if (values.length === 0) {
      throw new Error(`${field.name} not found in ${field.file}`);
    }
    return { ...field, values };
  });
  const distinct = kind => [...new Set(found.filter(f => f.kind === kind).flatMap(f => f.values))];
  const versions = distinct('version');
  const builds = distinct('build');
  if (versions.length !== 1 || builds.length !== 1) {
    const list = found.map(f => `  ${f.file} ${f.name}: ${f.values.join(', ')}`).join('\n');
    throw new Error(`Versions disagree:\n${list}\nFix them by hand or run: pnpm bump <x.y.z>`);
  }
  return { version: versions[0], build: Number(builds[0]) };
}

function compareVersions(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) {
      return Math.sign(d);
    }
  }
  return 0;
}

/** The version after `kind` (patch | minor | major | build | an explicit x.y.z). */
function nextVersion(current, kind) {
  const build = current.build + 1;
  if (build > MAX_BUILD) {
    throw new Error(`Build number ${build} is over Play's limit (${MAX_BUILD})`);
  }
  if (kind === 'build') {
    return { version: current.version, build };
  }
  const [major = 0, minor = 0, patch = 0] = current.version.split('.').map(Number);
  if (kind === 'patch') {
    return { version: `${major}.${minor}.${patch + 1}`, build };
  }
  if (kind === 'minor') {
    return { version: `${major}.${minor + 1}.0`, build };
  }
  if (kind === 'major') {
    return { version: `${major + 1}.0.0`, build };
  }
  if (!VERSION_RE.test(kind)) {
    throw new Error(`Unknown bump "${kind}": use patch, minor, major, build or a version like 1.4.0`);
  }
  if (compareVersions(kind, current.version) <= 0) {
    throw new Error(`${kind} is not newer than ${current.version}`);
  }
  return { version: kind, build };
}

/** Returns the sources with every field set to `next`. */
function writeVersions(sources, next) {
  const out = { ...sources };
  for (const field of FIELDS) {
    const value = field.kind === 'version' ? next.version : String(next.build);
    out[field.file] = out[field.file].replace(field.re, (_m, pre, _old, post) => pre + value + post);
  }
  return out;
}

function loadSources() {
  return Object.fromEntries(
    Object.entries(FILES).map(([key, file]) => [key, fs.readFileSync(file, 'utf8')]),
  );
}

function main(args) {
  const sources = loadSources();
  const current = readVersions(sources);
  const label = v => `${v.version} (${v.build})`;
  const [kind] = args;
  if (kind === 'json') {
    console.log(JSON.stringify(current));
    return;
  }
  if (!kind || kind === 'check') {
    console.log(`SpendWise AI ${label(current)}`);
    return;
  }
  const next = nextVersion(current, kind);
  const updated = writeVersions(sources, next);
  readVersions(updated); // never write files that would disagree
  for (const [key, file] of Object.entries(FILES)) {
    if (updated[key] !== sources[key]) {
      fs.writeFileSync(file, updated[key]);
    }
  }
  console.log(`SpendWise AI ${label(current)} → ${label(next)}`);
  console.log(
    next.version === current.version
      ? 'Commit the three files.'
      : `Commit the three files, then tag the release: git tag v${next.version}`,
  );
}

module.exports = { readVersions, nextVersion, writeVersions, compareVersions, FILES };

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
