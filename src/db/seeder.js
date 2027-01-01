const fs = require("node:fs");
const path = require("node:path");

const SEED_FILE = path.join(__dirname, "seedWords.json");

function seedFromCatalog(db) {
  const raw = fs.readFileSync(SEED_FILE, "utf8");
  const catalog = JSON.parse(raw);
  let totalAddedPl = 0;
  let totalAddedEn = 0;

  db.db.exec("BEGIN");
  try {
    db.db.exec("DELETE FROM words");
    for (const [slug, langs] of Object.entries(catalog)) {
      const addedPl = db.insertWordsBatch(slug, "pl", langs.pl || []);
      const addedEn = db.insertWordsBatch(slug, "en", langs.en || []);
      totalAddedPl += addedPl;
      totalAddedEn += addedEn;
    }
    db.db.exec("COMMIT");
  } catch (err) {
    db.db.exec("ROLLBACK");
    throw err;
  }

  console.info(`[seed] Synced ${totalAddedPl} PL and ${totalAddedEn} EN words.`);
  return { totalAddedPl, totalAddedEn };
}

module.exports = { seedFromCatalog };
