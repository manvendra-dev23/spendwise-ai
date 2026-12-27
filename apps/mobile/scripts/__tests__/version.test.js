const fs = require('node:fs');
const {
  readVersions,
  nextVersion,
  writeVersions,
  compareVersions,
  FILES,
} = require('../version');

const sources = ({ name = '1.0', code = 1, ios = '1.0', iosBuild = 1, app = '1.0', appBuild = 1 } = {}) => ({
  gradle: `android {\n    defaultConfig {\n        versionCode ${code}\n        versionName "${name}"\n    }\n}\n`,
  pbxproj: [
    `\t\t\t\tCURRENT_PROJECT_VERSION = ${iosBuild};`,
    `\t\t\t\tMARKETING_VERSION = ${ios};`,
    `\t\t\t\tCURRENT_PROJECT_VERSION = ${iosBuild};`,
    `\t\t\t\tMARKETING_VERSION = ${ios};`,
  ].join('\n'),
  config: `export const config = {\n  appVersion: '${app}',\n  appBuild: ${appBuild},\n} as const;\n`,
});

describe('readVersions', () => {
  it('reads the shared version and build', () => {
    expect(readVersions(sources())).toEqual({ version: '1.0', build: 1 });
  });

  it('fails when a file disagrees, listing every field', () => {
    expect(() => readVersions(sources({ ios: '1.1' }))).toThrow(/MARKETING_VERSION: 1\.1, 1\.1/);
    expect(() => readVersions(sources({ appBuild: 2 }))).toThrow(/Versions disagree/);
  });

  it('fails when a field is missing', () => {
    const s = sources();
    s.config = s.config.replace(/\s*appBuild: 1,/, '');
    expect(() => readVersions(s)).toThrow('appBuild not found in config');
  });
});

describe('nextVersion', () => {
  const current = { version: '1.0', build: 7 };

  it.each([
    ['build', '1.0'],
    ['patch', '1.0.1'],
    ['minor', '1.1.0'],
    ['major', '2.0.0'],
    ['1.4', '1.4'],
    ['1.0.5', '1.0.5'],
  ])('%s → %s, build always goes up', (kind, version) => {
    expect(nextVersion(current, kind)).toEqual({ version, build: 8 });
  });

  it('refuses versions that are not newer or not numeric', () => {
    expect(() => nextVersion(current, '1.0.0')).toThrow('not newer');
    expect(() => nextVersion(current, '0.9')).toThrow('not newer');
    expect(() => nextVersion(current, '1.0-beta')).toThrow('Unknown bump');
    expect(() => nextVersion(current, '1.2.3.4')).toThrow('Unknown bump');
  });

  it("stops at Play's versionCode limit", () => {
    expect(() => nextVersion({ version: '1.0', build: 2100000000 }, 'build')).toThrow('limit');
  });
});

describe('writeVersions', () => {
  it('sets every field and nothing else', () => {
    const out = writeVersions(sources(), { version: '1.2.0', build: 12 });
    expect(readVersions(out)).toEqual({ version: '1.2.0', build: 12 });
    expect(out.gradle).toBe(sources({ name: '1.2.0', code: 12 }).gradle);
    expect(out.config).toBe(sources({ app: '1.2.0', appBuild: 12 }).config);
  });
});

it('compares versions numerically, missing parts as zero', () => {
  expect(compareVersions('1.10', '1.9')).toBe(1);
  expect(compareVersions('1.0', '1.0.0')).toBe(0);
  expect(compareVersions('1.0.1', '1.1')).toBe(-1);
});

// The real files must agree, so a hand edit to one of them fails `pnpm test`.
it('the app, Android and iOS versions are in step', () => {
  const real = Object.fromEntries(
    Object.entries(FILES).map(([key, file]) => [key, fs.readFileSync(file, 'utf8')]),
  );
  expect(() => readVersions(real)).not.toThrow();
});
