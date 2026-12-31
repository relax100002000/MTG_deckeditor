/*
	tools/_data/ 的 Scryfall 整包資料 → js/card_info.js、js/card_prints.js、js/card_zh.js、js/data_ver.js
	用法: node tools/build_card_info.js      (update.bat 會自動執行)
*/
const fs = require("fs"), path = require("path"), zlib = require("zlib"), readline = require("readline");
const OpenCC = require("./vendor/opencc_cn2t.js");
const cn2tw = OpenCC.Converter({ from: "cn", to: "tw" });
// OpenCC 在牌張文字上的誤轉 (拿 21157 個同時有繁簡兩版的印刷比對出來的)
const CHAR_FIX = { "閤": "合", "夥": "伙", "蹟": "跡", "巖": "岩", "隻": "只", "鍾": "鐘", "臺": "台", "箇": "個", "汙": "污", "•": "‧", "溼": "濕", "盃": "杯", "譁": "嘩" };
const toTW = x => cn2tw(x).replace(/[閤夥蹟巖隻鍾臺箇汙•溼盃譁]/g, m => CHAR_FIX[m]);
// 簡中版與繁中版的官方用語差異；卡名本身不改
const TERMS = [[/牌手/g, "玩家"], [/抓/g, "抽"], [/法術(?!力)/g, "巫術"], [/靈俑/g, "殭屍"], [/精怪/g, "精靈"]];
const terms = x => TERMS.reduce((t, [a, b]) => t.replace(a, b), x);
const textTW = (x, names) => {
	names = names.filter(n => n.length > 1).sort((a, b) => b.length - a.length);
	names.forEach((n, i) => { x = x.split(n).join("\u0001" + i + "\u0002"); });
	return terms(x).replace(/\u0001(\d+)\u0002/g, (m, i) => names[i]);
};
const DATA = path.join(__dirname, "_data"), JS = path.join(__dirname, "..", "js");
const VER = JSON.parse(fs.readFileSync(path.join(DATA, "meta.json"), "utf8")).updated_at.slice(0, 10);

const EXTRA_LAYOUT = new Set(["token", "emblem", "art_series", "double_faced_token", "front_card", "planar", "scheme", "vanguard"]);
const EXTRA_SET = new Set(["memorabilia", "minigame", "token"]);
const RARITY = { common: "C", uncommon: "U", rare: "R", mythic: "M", special: "S", bonus: "B" };
const WUBRG = a => "WUBRG".split("").filter(x => (a || []).includes(x)).join("");
const b64 = id => Buffer.from(id.replace(/-/g, ""), "hex").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const j = x => JSON.stringify(x);

const cards = new Map();	// oracle_id → {best, prints, zh}
const enKey = new Set();	// 有英文版的 set/number
const foreign = [];			// 非英文版 (可能是只有外文的異圖)
const keyOf = c => (c.set + "-" + c.collector_number).toUpperCase().replace(/[\s,;]/g, "");

function slim(c) {
	const f = c.card_faces || [];
	const o = c.oracle_id || (f[0] && f[0].oracle_id);
	const imgOk = c.image_status != "missing" && c.image_status != "placeholder";
	return { o, key: keyOf(c), id: c.id, rar: RARITY[c.rarity] || "S", set: c.set.toUpperCase(), date: c.released_at, img: imgOk,
		back: !c.image_uris && f.length > 1 && !!f[1].image_uris, mv: (c.multiverse_ids || [])[0] || 0,
		plain: !c.promo && !c.full_art && !c.textless && !c.variation && c.border_color == "black" && !(c.frame_effects || []).some(x => /showcase|extendedart|inverted|etched/.test(x)) && !(c.promo_types || []).length
			&& ["expansion", "core", "masters", "draft_innovation", "commander", "eternal"].includes(c.set_type) && c.set != "plst" ? 1 : 0,
		frame: c.frame, hi: c.highres_image ? 1 : 0, flav: c.flavor_name || (f[0] && f[0].flavor_name) || "" };
}
function wanted(c) { return c.games.includes("paper") && !EXTRA_LAYOUT.has(c.layout) && !EXTRA_SET.has(c.set_type) && !c.oversized; }
function rec(o) { if (!cards.has(o)) cards.set(o, { obj: null, prints: [], zht: null, zhs: null }); return cards.get(o); }

function zhOf(c) {
	const f = c.card_faces || [c];
	const pick = k => f.map(x => x[k] || "");
	let n = pick("printed_name");
	if (!n[0] && c.printed_name) n = c.printed_name.split(" // ");
	if (!n[0]) return null;
	// 有些資料的「印刷卡名」其實是英文，降低優先度
	const cjk = n.filter(Boolean).every(x => /[\u4e00-\u9fff]/.test(x)) ? 2 : 0;
	return { date: c.released_at, n, t: pick("printed_type_line"), x: pick("printed_text"), full: cjk + (pick("printed_text").some(Boolean) ? 1 : 0) };
}
const better = (a, b) => !a || b.full > a.full || (b.full == a.full && b.date > a.date);

async function read() {
	const rl = readline.createInterface({ input: fs.createReadStream(path.join(DATA, "all-cards.jsonl.gz")).pipe(zlib.createGunzip()), crlfDelay: Infinity });
	let n = 0;
	for await (let line of rl) {
		if (line.length < 3) continue;
		if (++n % 50000 == 0) process.stdout.write("\r  reading " + n + "   ");
		if (line.endsWith(",")) line = line.slice(0, -1);
		const c = JSON.parse(line);
		if (!wanted(c)) continue;
		const s = slim(c), r = rec(s.o);
		if (c.lang == "en") {
			enKey.add(s.key); r.prints.push(s);
			// 規則文字取自任何一張英文版 (oracle 欄位都相同)；雙面同名的 reversible 版最後才用
			if (!r.obj || (r.obj.layout == "reversible_card" && c.layout != "reversible_card")) r.obj = c;
		} else {
			foreign.push([s, c.lang, r.obj ? null : c]);
			if (c.lang == "zht" || c.lang == "zhs") { const z = zhOf(c); if (z && better(r[c.lang], z)) r[c.lang] = z; }
		}
	}
	console.log("\r  read " + n + " printings      ");
}

// 副類別譯名：英文與中文類別欄的副類別數相同時逐一對應，取最多次的
const subVote = {};
function subTypes(t) { const p = t.split(" — ")[1]; return p ? p.replace("Time Lord", "Time_Lord").split(" ").map(x => x.replace("_", " ")) : []; }
function learnSub(en, zh) {
	const a = subTypes(en), b = (zh.split(" — ")[1] || "").split(/[／\/]/).map(x => x.trim()).filter(Boolean);
	if (!a.length || a.length != b.length) return;
	a.forEach((x, i) => { if (/[\u4e00-\u9fff]/.test(b[i])) { const v = subVote[x] = subVote[x] || {}; v[b[i]] = (v[b[i]] || 0) + 1; } });
}

const LIMIT_WORD = { seven: 7, nine: 9, one: 1 };
function limitOf(name, type, text) {
	if (/\bBasic\b/.test(type)) return "*";
	if (/A deck can have any number of cards named/.test(text)) return "*";
	const m = text.match(/A deck can have (?:up to|only) (\w+) cards? named/);
	return m ? String(LIMIT_WORD[m[1]] || "") : "";
}

(async () => {
	await read();
	// 只有外文版的卡號 (日版異圖等) 也收，每個卡號取一種語言
	const pri = ["ja", "zht", "zhs"], fk = new Map();
	for (const [s, lang, c] of foreign) {
		const r = cards.get(s.o);
		if (!r.obj && c) r.obj = c;
		if (enKey.has(s.key)) continue;
		const p = pri.indexOf(lang) == -1 ? 9 : pri.indexOf(lang), old = fk.get(s.key);
		if (!old || p < old[1]) fk.set(s.key, [s, p]);
	}
	for (const [s] of fk.values()) { s.plain = 0; cards.get(s.o).prints.push(s); }

	const sets = {}, rows = [], prints = [], zh = [], alias = {};
	const setName = {};
	JSON.parse(fs.readFileSync(path.join(DATA, "sets.json"), "utf8")).forEach(s => setName[s.code.toUpperCase()] = s);
	const list = [];
	let noImg = 0;
	for (const [o, r] of cards) {
		if (!r.obj) continue;
		let ps = r.prints.filter(p => p.img);
		if (!ps.length) { ps = r.prints; noImg++; }
		ps.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.key < b.key ? -1 : 1);
		list.push([ps[0].date, ps[0].key, o, r, ps]);
	}
	list.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1].localeCompare(b[1], "en", { numeric: true }));
	const usedKey = new Set();
	for (const [, , o, r, ps0] of list) {
		const c = r.obj, rev = c.layout == "reversible_card";
		const faces = rev ? [Object.assign({}, c.card_faces[0])] : (c.card_faces || [c]);
		if (/^(Stickers|Card|Token)\b/.test(faces[0].type_line || c.type_line || "")) continue;
		const ps = ps0.filter(p => !usedKey.has(p.key));
		if (!ps.length) { console.log("  skip duplicate key", c.name); continue; }
		ps.forEach(p => { usedKey.add(p.key); (sets[p.set] = sets[p.set] || 0); sets[p.set]++; });
		// 預設卡圖：最新的一般版本 (現行卡框、高解析度優先)
		const score = p => p.plain * 8 + (p.frame == "2015" || p.frame == "2003" ? 4 : 0) + (p.date <= VER ? 100 : 0) + p.hi;
		let def = 0;
		ps.forEach((p, i) => { const d = score(p) - score(ps[def]); if (d > 0 || (d == 0 && p.date > ps[def].date)) def = i; });
		const id = ps[0].key;
		ps.forEach(p => { if (p.flav && p.flav != c.name) alias[p.flav] = id; });
		const F = faces.map(f => {
			const pt = f.power != null ? f.power + "/" + f.toughness : f.loyalty != null ? "L" + f.loyalty : f.defense != null ? "D" + f.defense : "";
			return [f.name, f.mana_cost || "", f.type_line || c.type_line || "", pt, f.oracle_text || "", WUBRG(f.colors || c.colors)];
		});
		const text = F.map(f => f[4]).join("\n"), type = F[0][2];
		const meld = (c.all_parts || []).some(p => p.component == "meld_result" && p.name == c.name);
		const colors = WUBRG([].concat(c.colors || [], ...(c.colors ? [] : [F[0][5].split("")])));
		const lg = k => ({ legal: "L", banned: "B", restricted: "L" })[c.legalities[k]] || "N";
		const flag = (meld ? "m" : "") + (c.game_changer ? "g" : "") + (c.reserved ? "r" : "");
		const mv = (ps[def].mv || (ps.slice().reverse().find(p => p.mv) || {}).mv) || 0;
		rows.push([id, rev ? F[0][0] : c.name, c.cmc != null ? c.cmc : (c.card_faces[0].cmc || 0), colors, WUBRG(c.color_identity), (c.keywords || []).join("|"), lg("standard") + lg("commander"), flag, limitOf(c.name, type, text), c.edhrec_rank || 0, mv, F.map(f => f.slice())]);
		prints.push([id, def, ps.map(p => p.key + "," + p.rar + (p.back ? "b" : "") + "," + b64(p.id) + (p.date > VER ? "," + p.date : "")).join(";")]);
		// 中文：繁中印刷優先，沒有規則文字才用簡中 (轉繁體)
		let z = r.zht, src = "t";
		if (r.zhs && (!z || z.full < r.zhs.full)) { z = r.zhs; src = "s"; }
		if (z) {
			const cv = src == "s" ? toTW : x => x, n = rev ? 1 : F.length;
			const fix = x => cv(x).replace(/\r/g, "").trim();
			const S = src == "s", nm = z.n.map(fix);
			const zt = z.t.slice(0, n).map(x => (S ? terms(fix(x)) : fix(x)).replace(/\s*[～—―─–-]+\s*/, " — "));
			const zn = z.n.slice(0, n).map((x, i) => /[\u4e00-\u9fff]/.test(x) ? fix(x) : "");
			const zx = z.x.slice(0, n).map(x => { x = S ? textTW(fix(x), nm) : fix(x); return /[\u4e00-\u9fff]/.test(x) ? x : ""; });
			zt.forEach((x, i) => learnSub(F[i][2], x));
			if (zn.some(Boolean) || zx.some(Boolean)) zh.push([id, src, zn, zt, zx]);
		}
	}
	// 系列：依發售日新→舊
	const TYPE_ZH = [["擴充系列", ["expansion"]], ["核心系列", ["core"]], ["指揮官", ["commander"]], ["重印・補充系列", ["masters", "draft_innovation", "eternal"]], ["套牌・禮盒", ["starter", "duel_deck", "box", "planechase", "archenemy", "premium_deck", "from_the_vault", "spellbook", "arsenal", "masterpiece"]], ["特典", ["promo"]], ["趣味系列", ["funny"]]];
	const grp = t => { const i = TYPE_ZH.findIndex(x => x[1].includes(t)); return i < 0 ? 4 : i; };
	const setRows = Object.keys(sets).map(k => [k, setName[k] ? setName[k].name : k, setName[k] ? setName[k].released_at : "", grp(setName[k] ? setName[k].set_type : "")]);
	setRows.sort((a, b) => a[3] - b[3] || (a[2] < b[2] ? 1 : a[2] > b[2] ? -1 : 0) || (a[0] < b[0] ? -1 : 1));

	const head = s => "/*\n\t" + s + "\n\tsource: https://scryfall.com/docs/api/bulk-data (" + VER + ")\n\tregenerate: update.bat\n\tCard text and images (c) Wizards of the Coast LLC\n*/\n";
	const w = (f, s) => { fs.writeFileSync(path.join(JS, f), s); console.log("  " + f + "  " + (s.length / 1048576).toFixed(1) + " MB"); };
	w("card_info.js", head("Magic: The Gathering card data (" + rows.length + " cards)") + `
const ID = 0;	// 最早版本的「系列-編號」，不會隨再版改變
const NAME = 1;	// 多面卡為 "A // B"
const CMC = 2;
const COLORS = 3;	// WUBRG 順序；空白 = 無色
const CI = 4;	// 代表色 color identity
const KW = 5;	// 關鍵字，"|" 分隔
const LEGAL = 6;	// [Standard, Commander]: L 可用 / B 禁止 / N 不可用
const FLAG = 7;	// m = 融合後的卡 (不能放進牌組) / g = Game Changer / r = Reserved List
const LIMIT = 8;	// "" = 依賽制 / "*" = 不限 / 數字 = 卡片文字規定的上限
const RANK = 9;	// EDHREC 排名，0 = 無
const MVID = 10;	// Gatherer multiverse id，0 = 無
const FACES = 11;	// [[卡名, 法術力費用, 類別, 力量/防禦力 (L=忠誠 D=防衛), Oracle 文字, 顏色], ...]

const DATA_DATE = "${VER}";
const SET_GROUPS = ${j(TYPE_ZH.map(x => x[0]))};
// [代碼, 系列名, 發售日, SET_GROUPS 索引]
const SET_LIST = [\n` + setRows.map(j).join(",\n") + `\n];
// 別名版本的卡名 → ID
const NAME_ALIAS = ` + j(alias) + ";\n\nconst cardData = [\n" + rows.map(j).join(",\n") + "\n];\n");
	w("card_prints.js", head("Printings (" + prints.reduce((n, p) => n + p[2].split(";").length, 0) + ")") + "// ID: [預設版本的索引, \"系列-編號,稀有度(b=有背面圖),Scryfall id (base64url)[,發售日 (產生資料時尚未發售的才有)];...\"]\nconst PRINTS = {\n" + prints.map(p => j(p[0]) + ":" + j([p[1], p[2]])).join(",\n") + "\n};\n");
	w("card_zh.js", head("Chinese printed text (" + zh.length + " cards)") + "// ID: [來源 t=繁中印刷 s=簡中印刷轉繁體, [卡名], [類別], [文字]]\nconst CARD_ZH = {\n" + zh.map(z => j(z[0]) + ":" + j(z.slice(1))).join(",\n") + "\n};\n// 副類別譯名 (由上面的類別欄對出來)\nconst ZH_SUB = " + j(Object.fromEntries(Object.entries(subVote).sort().map(([k, v]) => [k, Object.entries(v).sort((a, b) => b[1] - a[1])[0][0]]))) + ";\n");
	w("data_ver.js", "var DATA_VER = \"" + VER + "." + Date.now().toString(36) + "\";\n");	// 重建一次就換一個，讓瀏覽器重新下載
	const cnt = (i, l) => rows.filter(r => r[6][i] == l).length;
	console.log("  cards " + rows.length + " / standard " + cnt(0, "L") + " (ban " + cnt(0, "B") + ") / commander " + cnt(1, "L") + " (ban " + cnt(1, "B") + ") / zh " + zh.length + " / no image " + noImg + " / alias " + Object.keys(alias).length);
	console.log("Done.");
})().catch(e => { console.error("\n[ERROR]", e); process.exit(1); });
