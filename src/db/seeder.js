const fs = require("node:fs");
const path = require("node:path");

const SEED_FILE = path.join(__dirname, "seedWords.json");

function seedFromCatalog(db) {
  const raw = fs.readFileSync(SEED_FILE, "utf8");
  const catalog = JSON.parse(raw);
  let totalAddedPl = 0;
  let totalAddedEn = 0;

  for (const [slug, langs] of Object.entries(catalog)) {
    const addedPl = db.insertWordsBatch(slug, "pl", langs.pl || []);
    const addedEn = db.insertWordsBatch(slug, "en", langs.en || []);
    totalAddedPl += addedPl;
    totalAddedEn += addedEn;
    console.info(`[seed] ${slug}: addedPl=${addedPl} addedEn=${addedEn}`);
  }

  console.info(`[seed] Done. Added ${totalAddedPl} PL and ${totalAddedEn} EN entries.`);
  const packs = db.getPacks("pl");
  for (const pack of packs) {
    console.info(`[seed] Pack ${pack.emoji} ${pack.slug}: ${pack.count} words (PL)`);
  }
  return { totalAddedPl, totalAddedEn };
}

module.exports = { seedFromCatalog };
