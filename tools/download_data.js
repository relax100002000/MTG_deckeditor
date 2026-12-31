/*
	下載 Scryfall 的整包卡片資料 (all_cards：全部版本、全部語言) 到 tools/_data/
	用法: node tools/download_data.js      (update.bat 會自動執行)
	已經是最新的就不會重新下載
*/
const https = require("https"), fs = require("fs"), path = require("path");
const DIR = path.join(__dirname, "_data");
const HEADERS = { "User-Agent": "MTG_deckeditor/1.0", "Accept": "application/json;q=0.9,*/*;q=0.8" };
fs.mkdirSync(DIR, { recursive: true });

function get(url, depth) {
	return new Promise((ok, ng) => {
		https.get(url, { headers: HEADERS }, r => {
			if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && (depth || 0) < 5) { r.resume(); ok(get(new URL(r.headers.location, url).href, (depth || 0) + 1)); return; }
			if (r.statusCode != 200) { r.resume(); ng(new Error("HTTP " + r.statusCode + " " + url)); return; }
			ok(r);
		}).on("error", ng);
	});
}
async function getJson(url) {
	const r = await get(url), b = [];
	for await (const c of r) b.push(c);
	return JSON.parse(Buffer.concat(b).toString("utf8"));
}
async function save(url, file, size) {
	const r = await get(url), tmp = file + ".part", out = fs.createWriteStream(tmp);
	let n = 0, last = 0;
	const total = +r.headers["content-length"] || size || 0;
	for await (const c of r) {
		n += c.length;
		if (!out.write(c)) await new Promise(f => out.once("drain", f));
		if (Date.now() - last > 500) { last = Date.now(); process.stdout.write("\r  " + (n / 1048576).toFixed(1) + " / " + (total / 1048576).toFixed(1) + " MB   "); }
	}
	await new Promise((f, g) => out.end(e => e ? g(e) : f()));
	if (size && n != size) throw new Error("size mismatch: " + n + " / " + size);
	fs.renameSync(tmp, file);
	console.log("\n  OK " + path.basename(file));
}

(async () => {
	const bulk = (await getJson("https://api.scryfall.com/bulk-data")).data.find(x => x.type == "all_cards");
	const meta = path.join(DIR, "meta.json"), file = path.join(DIR, "all-cards.jsonl.gz");
	let old = {};
	try { old = JSON.parse(fs.readFileSync(meta, "utf8")); } catch (e) {}
	if (old.updated_at == bulk.updated_at && fs.existsSync(file)) { console.log("Already up to date: " + bulk.updated_at); return; }
	console.log("Downloading Scryfall all_cards " + bulk.updated_at);
	await save(bulk.jsonl_download_uri, file, bulk.compressed_size);
	fs.writeFileSync(path.join(DIR, "sets.json"), JSON.stringify((await getJson("https://api.scryfall.com/sets")).data));
	fs.writeFileSync(meta, JSON.stringify({ updated_at: bulk.updated_at }));
	console.log("Done.");
})().catch(e => { console.error("\n[ERROR] " + e.message); process.exit(1); });
