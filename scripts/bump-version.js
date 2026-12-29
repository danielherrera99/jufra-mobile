const fs = require('fs');
const path = require('path');

const bumpArg = (process.argv[2] || process.env.BUMP_TYPE || 'patch').trim().toLowerCase();
const rootDir = path.resolve(__dirname, '..');
const appJsonPath = path.join(rootDir, 'app.json');
const pkgJsonPath = path.join(rootDir, 'package.json');
const lockJsonPath = path.join(rootDir, 'package-lock.json');

const appJson = JSON.parse(fs.readFileSync(appJsonPath, 'utf8'));
const pkgJson = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));

const current = String(appJson?.expo?.version || pkgJson?.version || '1.0.0').trim();
const match = current.match(/^(\d+)\.(\d+)\.(\d+)$/);
if (!match) {
  console.error(`Versión actual inválida en app.json: "${current}". Se esperaba X.Y.Z`);
  process.exit(1);
}

let [major, minor, patch] = match.slice(1).map((n) => Number.parseInt(n, 10));
let nextVersion = current;

if (bumpArg === 'patch') {
  nextVersion = `${major}.${minor}.${patch + 1}`;
} else if (bumpArg === 'minor') {
  nextVersion = `${major}.${minor + 1}.0`;
} else if (bumpArg === 'major') {
  nextVersion = `${major + 1}.0.0`;
} else if (bumpArg === 'none') {
  nextVersion = current;
} else if (/^\d+\.\d+\.\d+$/.test(bumpArg)) {
  nextVersion = bumpArg;
} else {
  console.error(`Tipo de incremento inválido: "${bumpArg}". Usa patch, minor, major o none.`);
  process.exit(1);
}

if (nextVersion !== current) {
  appJson.expo.version = nextVersion;
  pkgJson.version = nextVersion;

  fs.writeFileSync(appJsonPath, `${JSON.stringify(appJson, null, 2)}\n`, 'utf8');
  fs.writeFileSync(pkgJsonPath, `${JSON.stringify(pkgJson, null, 2)}\n`, 'utf8');

  if (fs.existsSync(lockJsonPath)) {
    const lockJson = JSON.parse(fs.readFileSync(lockJsonPath, 'utf8'));
    lockJson.version = nextVersion;
    if (lockJson.packages && lockJson.packages['']) {
      lockJson.packages[''].version = nextVersion;
    }
    fs.writeFileSync(lockJsonPath, `${JSON.stringify(lockJson, null, 2)}\n`, 'utf8');
  }
}

if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(
    process.env.GITHUB_OUTPUT,
    `version=${nextVersion}\nprevious=${current}\n`,
    'utf8'
  );
}

console.log(nextVersion);
