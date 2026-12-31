/*
	index.html 與 search/index.html 共用：常數、卡片索引、卡圖、中文、構築規則、Deck Code 解析
	(先載入 card_info.js、card_prints.js、card_zh.js 再載入本檔)
*/

/* 賽制。索引 = LEGAL 欄的字元位置
 * deck = 主牌張數；exact = 必須剛好；copies = 同名上限；side = 備牌上限 (-1 = 不限，不計入牌組) */
const FORMAT_LIST = [
	{ key: "standard", name: "Standard", zh: "標準 Standard", deck: 60, exact: false, copies: 4, side: 15 },
	{ key: "commander", name: "Commander", zh: "指揮官 Commander（EDH）", deck: 100, exact: true, copies: 1, side: -1 }
];
const FORMAT_KEY = "mtg_format", LANG_KEY = "mtg_lang";
var FORMAT = 0;
function fmt() { return FORMAT_LIST[FORMAT]; }
function isCmdFormat() { return fmt().key == "commander"; }
function formatIndex(key) { for(var i = 0; i < FORMAT_LIST.length; i++) if(FORMAT_LIST[i].key == key) return i; return -1; }
function setFormat(i) { FORMAT = FORMAT_LIST[i] ? +i : 0; try { localStorage.setItem(FORMAT_KEY, fmt().key); } catch(e) {} }
var LANG = "zh";	// zh / en：卡名、類別、規則文字的顯示語言
function setLang(l) { LANG = l == "en" ? "en" : "zh"; try { localStorage.setItem(LANG_KEY, LANG); } catch(e) {} }
try { FORMAT = Math.max(0, formatIndex(localStorage.getItem(FORMAT_KEY))); LANG = localStorage.getItem(LANG_KEY) == "en" ? "en" : "zh"; } catch(e) {}

const DECK_ZONES = ["cmd", "main", "side"];
const ZONE_LABEL = { cmd: "指揮官 Commander", main: "牌組 Deck", side: "備牌 Sideboard" };
function zoneLabel(z) { return z == "side" && isCmdFormat() ? "備選 Maybeboard（不計入 100 張）" : ZONE_LABEL[z]; }

const TYPE_LIST = ["Creature", "Planeswalker", "Instant", "Sorcery", "Artifact", "Enchantment", "Battle", "Land", "Kindred", "Conspiracy", "Other"];
const SUPER_LIST = ["Legendary", "Basic", "Snow", "World"];
const ZH = {
	"Creature": "生物", "Planeswalker": "鵬洛客", "Instant": "瞬間", "Sorcery": "巫術", "Artifact": "神器", "Enchantment": "結界", "Battle": "戰役", "Land": "地", "Kindred": "親緣", "Conspiracy": "詭局", "Other": "其他",
	"Legendary": "傳奇", "Basic": "基本", "Snow": "雪境", "World": "普世",
	"Flying": "飛行", "Enchant": "結附", "Trample": "踐踏", "Vigilance": "警戒", "Haste": "敏捷", "Flash": "閃現", "Equip": "佩帶", "Mill": "磨牌", "Scry": "占卜", "Reach": "延勢", "Transform": "轉化", "Menace": "威懾", "Cycling": "循環", "First strike": "先攻",
	"Treasure": "珍寶", "Lifelink": "繫命", "Deathtouch": "死觸", "Defender": "守軍", "Surveil": "刺探", "Regenerate": "重生", "Kicker": "增幅", "Flashback": "返照", "Protection": "保護", "Landfall": "地落", "Ward": "守護", "Crew": "搭載", "Food": "食品",
	"Morph": "變身", "Investigate": "探查", "Partner": "拍檔", "Devoid": "虛色", "Double strike": "連擊", "Indestructible": "不滅", "Threshold": "門檻", "Convoke": "召集", "Proliferate": "增殖", "Hexproof": "辟邪", "Prowess": "靈技", "Goad": "煽惑",
	"Cumulative upkeep": "累積維持", "Affinity": "共鳴", "Delirium": "躁狂", "Suspend": "延緩", "Amass": "囤兵", "Changeling": "化形", "Madness": "瘋魔", "Manifest": "顯化", "Domain": "領土", "Unearth": "破墳", "Echo": "返響", "Foretell": "預示", "Infect": "侵染",
	"Heroic": "勇行", "Raid": "突擊", "Bestow": "神授", "Disguise": "偽裝", "Buyback": "購回", "Plot": "設謀", "Fear": "恐懼", "Shroud": "帷幕",
	"C": "普通", "U": "非普通", "R": "稀有", "M": "秘稀", "S": "特殊", "B": "Bonus"
};
const RARITY_LIST = ["C", "U", "R", "M", "S", "B"];
const RARITY_EN = { "C": "Common", "U": "Uncommon", "R": "Rare", "M": "Mythic", "S": "Special", "B": "Bonus" };
const COLOR_LIST = ["W", "U", "B", "R", "G", "C"];
const COLOR_ZH = { "W": "白", "U": "藍", "B": "黑", "R": "紅", "G": "綠", "C": "無色" };
const COLOR_HEX = { "W": "#f3e9c2", "U": "#2f7fc4", "B": "#4a4048", "R": "#d0402c", "G": "#2e8b57", "C": "#b5aeaa", "X": "#c9a227" };
const TYPE_HEX = { "Creature": "#5b8c5a", "Planeswalker": "#b8860b", "Instant": "#3a7ca5", "Sorcery": "#a4508b", "Artifact": "#7d8597", "Enchantment": "#e0a458", "Battle": "#b23a48", "Land": "#8d6e4f", "Kindred": "#777777", "Conspiracy": "#777777", "Other": "#777777" };
const BASIC_NAMES = ["Plains", "Island", "Swamp", "Mountain", "Forest", "Wastes"];
const DISCLAIMER = "MTG Deck Builder is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.";

const ART = 12;	// 牌組列才有：所選版本的代號

const TODAY = (function() { var d = new Date(), z = function(n) { return ("0" + n).slice(-2); }; return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate()); })();
// PRINTS 的一筆資料是否已發售
function printReleased(s) { var d = s.split(",")[3]; return !d || d <= TODAY; }
var allCards = cardData.slice();	// 含未發售

var cardById = {};
var setByCode = {};
(function() {
	SET_LIST.forEach(function(x) { setByCode[x[0]] = x; });
	cardData.forEach(function(c) { cardById[c[ID]] = c; });
	// 未發售的卡與系列不列出，到了發售日自動出現 (舊牌組裡已有的仍讀得到)
	var keep = function(arr, fn) { var r = arr.filter(fn); arr.length = 0; r.forEach(function(x) { arr.push(x); }); };
	keep(cardData, function(c) { return PRINTS[c[ID]][1].split(";").some(printReleased); });
	keep(SET_LIST, function(s) { return s[2] <= TODAY; });
})();

function escapeHtml(s)
{
	return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
// 比對用卡名：不分大小寫，去重音 (Nazgul 找得到 Nazgûl)
function nameKey(s)
{
	return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/æ/g, "ae").replace(/[‘’`]/g, "'").replace(/[“”]/g, "\"").replace(/\s*\/+\s*/g, " // ").replace(/\s+/g, " ").trim();
}
function barList(s) { return s ? s.split("|") : []; }
function zhLabel(s) { var z = ZH[s] || ZH_SUB[s]; return z && z != s ? z + " " + s : s; }
function isExtra(c) { return c[FLAG].indexOf("m") != -1; }
function isGameChanger(c) { return c[FLAG].indexOf("g") != -1; }

/* ========================================================= */
/*  類別・中文                                                 */
/* ========================================================= */

function frontType(c) { return c[FACES][0][2]; }
function hasWord(line, w) { return (" " + line.split(" — ")[0] + " ").indexOf(" " + w + " ") != -1; }
// 任何一面有的主類別
var typeCache = {};
function typesOf(c)
{
	if(typeCache[c[ID]]) return typeCache[c[ID]];
	var r = TYPE_LIST.filter(function(t) { return c[FACES].some(function(f) { return hasWord(f[2], t); }); });
	return typeCache[c[ID]] = r.length ? r : ["Other"];
}
function supersOf(c) { return SUPER_LIST.filter(function(t) { return c[FACES].some(function(f) { return hasWord(f[2], t); }); }); }
function mainType(c) { var l = frontType(c); return TYPE_LIST.filter(function(t) { return hasWord(l, t); })[0] || "Other"; }
function subsOfLine(l) { var p = l.split(" — ")[1]; return p ? p.replace("Time Lord", "Time_Lord").split(" ").map(function(x) { return x.replace("_", " "); }) : []; }
function subsOf(c) { var r = []; c[FACES].forEach(function(f) { subsOfLine(f[2]).forEach(function(s) { if(r.indexOf(s) == -1) r.push(s); }); }); return r; }
function isBasicLand(c) { return hasWord(frontType(c), "Basic") && hasWord(frontType(c), "Land"); }

// 中文資料: [來源, [卡名], [類別], [文字]]
function zhOf(c) { return CARD_ZH[c[ID]] || null; }
function zhName(c) { var z = zhOf(c); return z ? z[1].filter(function(x) { return x; }).join(" // ") : ""; }
// 目前語言的卡名；zh 沒有譯名時用英文
function dispName(c) { return (LANG == "zh" && zhName(c)) || c[NAME]; }
function fullName(c) { return dispName(c); }
// 類別欄：沒有中文印刷的卡也用官方譯名逐字組出來
function zhType(line)
{
	var p = line.split(" — "), main = p[0].split(" ").map(function(w) { return ZH[w] || w + " "; }).join("").trim();
	var sub = subsOfLine(line).map(function(s) { return ZH_SUB[s] || s; }).join("／");
	return main + (sub ? " — " + sub : "");
}
function faceView(c, i)
{
	var f = c[FACES][i], z = LANG == "zh" ? zhOf(c) : null;
	return { name: (z && z[1][i]) || f[0], en: f[0], mana: f[1], type: LANG == "zh" ? zhType(f[2]) : f[2], pt: f[3], text: (z && z[3][i]) || f[4], zhText: !!(z && z[3][i]), colors: f[5] };
}
// 規則文字下的註記 (只在中文模式)
function zhNote(c)
{
	if(LANG != "zh" || !c[FACES].some(function(f) { return f[4]; })) return "";
	var z = zhOf(c);
	if(!z || !z[3].some(function(x) { return x; })) return "這張卡沒有官方中文規則文字，顯示英文";
	return (z[0] == "t" ? "繁中印刷文字" : "簡中印刷文字（轉繁體）") + "，舊版用詞可能與現行規則不同，以英文 Oracle 為準";
}

function manaCost(c) { return c[FACES].map(function(f) { return f[1]; }).filter(function(x) { return x; }).join(" // "); }
function ptText(pt) { return !pt ? "" : pt.charAt(0) == "L" ? "忠誠 " + pt.slice(1) : pt.charAt(0) == "D" ? "防衛 " + pt.slice(1) : pt; }
function ptNum(c, i) { var p = c[FACES][0][3]; if(!p || p.indexOf("/") == -1) return null; var n = parseFloat(p.split("/")[i]); return isNaN(n) ? 0 : n; }

/* ========================================================= */
/*  版本                                                       */
/* ========================================================= */

// [{key, rar, set, back, uuid}]；printsOf 只有已發售的版本
var printCache = {}, releasedCache = {};
function printsOf(c)
{
	var id = c[ID];
	if(releasedCache[id]) return releasedCache[id];
	var r = allPrints(c).filter(function(p) { return p.out; });
	return releasedCache[id] = r.length ? r : allPrints(c);
}
function allPrints(c)
{
	var id = c[ID];
	if(printCache[id]) return printCache[id];
	return printCache[id] = PRINTS[id][1].split(";").map(function(s) {
		var p = s.split(",");
		return { key: p[0], rar: p[1].charAt(0), back: p[1].length > 1, set: p[0].split("-")[0], b64: p[2], out: printReleased(s) };
	});
}
function defaultPrint(c) { return allPrints(c)[PRINTS[c[ID]][0]]; }
function deckCardId(row) { return row[ART] || defaultPrint(row).key; }
function artRow(card)
{
	if(!card[ART]) return defaultPrint(card);
	return allPrints(card).filter(function(p) { return p.key == card[ART]; })[0] || defaultPrint(card);
}
function uuidOf(p)
{
	if(p.uuid) return p.uuid;
	var s = atob(p.b64.replace(/-/g, "+").replace(/_/g, "/")), h = "";
	for(var i = 0; i < 16; i++) h += ("0" + s.charCodeAt(i).toString(16)).slice(-2);
	return p.uuid = h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20);
}
// "2XM-114" → 114 / "PELD-115P" → 115p (原本的寫法)
function cardNo(key) { var i = key.indexOf("-"), n = key.slice(i + 1); return /^\d+[A-Z]$/.test(n) ? n.toLowerCase() : n; }
function printLabel(key) { return key.split("-")[0] + " #" + cardNo(key); }
function setLabel(code) { var s = setByCode[code]; return s ? s[1] + " [" + code + "]" : code; }

// 版本代號 → 卡 ID (第一次用到才建)
var artIndex = null;
function artToId(key)
{
	if(!artIndex)
	{
		artIndex = {};
		for(var id in PRINTS) PRINTS[id][1].split(";").forEach(function(s) { artIndex[s.slice(0, s.indexOf(","))] = id; });
	}
	return artIndex[String(key).toUpperCase()];
}
function withArt(card, key)
{
	if(!card || !key) return card;
	var base = cardById[card[ID]];
	if(!allPrints(base).some(function(p) { return p.key == key; })) return card;
	if(key == defaultPrint(base).key) return base;
	var c = base.slice();
	c[ART] = key;
	return c;
}

/* ========================================================= */
/*  Card image (text placeholder when the image cannot load)  */
/* ========================================================= */

const IMG_BASE = "https://cards.scryfall.io/";
var placeholderCache = {}, failedSrc = {}, srcCard = {};

// size: "small" (146x204) / "normal" (488x680) / "large" (672x936)
function artUrl(p, size, back) { var u = uuidOf(p); return IMG_BASE + size + "/" + (back ? "back" : "front") + "/" + u.charAt(0) + "/" + u.charAt(1) + "/" + u + ".jpg"; }
function isCardImg(src) { return src.indexOf(IMG_BASE) == 0; }
function hasBack(card) { return !!card && artRow(card).back; }
function cardImgSrc(card, size, back)
{
	if(!card) return "img/empty.jpg";
	var src = artUrl(artRow(card), size || "normal", back && hasBack(card));
	srcCard[src] = card;
	return failedSrc[src] ? makePlaceholder(card) : src;
}
document.addEventListener('error', function(e) {
	var img = e.target;
	if(!img || img.tagName !== 'IMG') return;
	var src = img.getAttribute('src') || "";
	if(!isCardImg(src)) return;
	failedSrc[src] = true;
	if(srcCard[src]) img.setAttribute('src', makePlaceholder(srcCard[src]));
}, true);

function wrapText(s, max)
{
	var lines = [""];
	String(s).split(" ").forEach(function(w) {
		var l = lines[lines.length - 1];
		if(l && (l + " " + w).length > max) lines.push(w);
		else lines[lines.length - 1] = l ? l + " " + w : w;
	});
	return lines;
}
function frameColor(c) { var x = c[COLORS]; return COLOR_HEX[x.length > 1 ? "X" : x || (mainType(c) == "Land" && c[CI].length == 1 ? c[CI] : "C")]; }
function makePlaceholder(card)
{
	if(placeholderCache[card[ID]]) return placeholderCache[card[ID]];
	var t = function(y, fs, s) { return "<text x='286' y='" + y + "' font-size='" + fs + "' font-family='sans-serif' font-weight='bold' text-anchor='middle' fill='#222'>" + escapeHtml(s) + "</text>"; };
	var svg = "<svg xmlns='http://www.w3.org/2000/svg' width='573' height='800' viewBox='0 0 573 800'>" +
		"<rect width='573' height='800' rx='30' fill='#111'/><rect x='18' y='18' width='537' height='764' rx='22' fill='" + frameColor(card) + "'/>" +
		"<rect x='40' y='60' width='493' height='680' rx='14' fill='#fff' opacity='0.88'/>" + t(130, 40, manaCost(card).replace(/[{}]/g, ""));
	var name = wrapText(card[NAME], 16);
	name.forEach(function(l, i) { svg += t(330 + (i - (name.length - 1) / 2) * 58, 48, l); });
	wrapText(frontType(card), 26).forEach(function(l, i) { svg += t(560 + i * 40, 32, l); });
	svg += t(710, 44, ptText(card[FACES][0][3])) + "</svg>";
	return placeholderCache[card[ID]] = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}

/* ========================================================= */
/*  指揮官 (CR 903.3 / 702.124)                                */
/* ========================================================= */

function frontText(c) { return c[FACES][0][4]; }
function isBackground(c) { return /\bBackground\b/.test(frontType(c)) && hasWord(frontType(c), "Legendary"); }
function canCommand(c)
{
	if(isExtra(c)) return false;
	var l = frontType(c), t = frontText(c);
	if(/can be your commander/.test(t) || isBackground(c)) return true;
	if(!hasWord(l, "Legendary")) return false;
	if(/isn't on the battlefield, it's a [^.]*creature/.test(t)) return true;	// Grist：在戰場以外是生物
	return hasWord(l, "Creature") || /\bVehicle\b/.test(l) || (/\bSpacecraft\b/.test(l) && !!c[FACES][0][3]);
}
function partnerOf(c)
{
	var t = frontText(c), m;
	if((m = t.match(/(?:^|\n)Partner with ([^\n(]+?)\s*(?:\(|\n|$)/))) return { kind: "with", name: m[1] };
	if((m = t.match(/(?:^|\n)Partner—([^\n(]+?)\s*(?:\(|\n|$)/))) return { kind: "group", name: m[1] };
	if(/(?:^|\n|, )[Pp]artner\s*(?:\(|\n|$)/.test(t)) return { kind: "partner" };
	if(/(?:^|\n)Choose a Background/i.test(t)) return { kind: "background" };
	if(/(?:^|\n)Doctor's companion/i.test(t)) return { kind: "doctor" };
	return null;
}
function isDoctor(c) { return hasWord(frontType(c), "Legendary") && hasWord(frontType(c), "Creature") && frontType(c).split(" — ")[1] == "Time Lord Doctor"; }
// 兩張能不能一起當指揮官
function canPair(a, b)
{
	if(a[NAME] == b[NAME]) return false;
	var p = partnerOf(a), q = partnerOf(b);
	if(p && q && p.kind == q.kind)
	{
		if(p.kind == "partner") return true;
		if(p.kind == "group") return p.name == q.name;
		if(p.kind == "with") return p.name == b[NAME] && q.name == a[NAME];
	}
	var one = function(x, px, y) { return !!px && ((px.kind == "background" && isBackground(y)) || (px.kind == "doctor" && isDoctor(y))); };
	return one(a, p, b) || one(b, q, a);
}
function identityOf(cmds) { return "WUBRG".split("").filter(function(x) { return cmds.some(function(c) { return c[CI].indexOf(x) != -1; }); }).join(""); }

// 指揮官自選顏色 (The Prismatic Piper / Faceless One / Clara Oswald)
function wildColors(cmds) { return cmds.filter(function(c) { return /is your commander, choose a color before the game begins/.test(frontText(c)); }).length; }
function rulebreaker(cmds) { return cmds.map(function(c) { var m = frontText(c).match(/Rulebreaker — ([^\n]+)/); return m ? m[1] : ""; }).filter(function(x) { return x; }); }
function noMaxDeck(cmds) { return rulebreaker(cmds).some(function(t) { return /no maximum deck size/.test(t); }); }
function isSpellIS(c) { var l = frontType(c); return hasWord(l, "Instant") || hasWord(l, "Sorcery"); }
// Rulebreaker (CR 903.5e)：指揮官允許放進來的代表色外卡片
function rulebreakAllows(c, cmds)
{
	var l = frontType(c), sub = (l.split(" — ")[1] || ""), ling = barList(c[KW]).indexOf("Changeling") != -1;
	return rulebreaker(cmds).some(function(t) {
		if(/any basic land cards/.test(t) && isBasicLand(c)) return true;
		if(/can have any land cards/.test(t)) return hasWord(l, "Land");
		if(/creature cards with mana value 7 or greater of any/.test(t)) return hasWord(l, "Creature") && c[CMC] >= 7;
		if(/artifact creature and Equipment cards of any/.test(t)) return (hasWord(l, "Artifact") && hasWord(l, "Creature")) || /\bEquipment\b/.test(sub);
		var m = t.match(/can have (\w+) cards of any color identity/);
		return !!m && (new RegExp("\\b" + m[1] + "\\b").test(sub) || (ling && m[1] != "Aura"));
	});
}
function rulebreakIS(cmds) { return rulebreaker(cmds).some(function(t) { return /color identity of instant and sorcery cards in your deck can include one color/.test(t); }) ? 1 : 0; }

function extraColors(c, id) { return c[CI].split("").filter(function(x) { return id.indexOf(x) == -1; }); }
// 代表色不符的理由；可以用回傳 ""
function identityReason(c, cmds)
{
	if(!isCmdFormat() || !cmds.length) return "";
	var id = identityOf(cmds), ex = extraColors(c, id);
	if(!ex.length || rulebreakAllows(c, cmds)) return "";
	if(ex.length <= wildColors(cmds) + (isSpellIS(c) ? rulebreakIS(cmds) : 0)) return "";
	return "代表色超出指揮官（多了" + ex.map(function(x) { return COLOR_ZH[x]; }).join("、") + "）";
}

/* ========================================================= */
/*  構築規則                                                   */
/* ========================================================= */

function legalFlag(c, f) { return c[LEGAL].charAt(f === undefined ? FORMAT : f); }
function isBanned(c) { return legalFlag(c) == "B"; }
const LEGAL_NOTE = { "B": "禁止卡", "N": "不能使用（不在卡池）" };
function formatReason(c) { var f = legalFlag(c); return f == "L" ? "" : fmt().name + " " + LEGAL_NOTE[f]; }
// 橘框的理由 (禁止卡另外標紅框)
function illegalReason(c, cmds)
{
	if(isExtra(c)) return "融合後的卡，不能放進牌組";
	if(legalFlag(c) == "N") return formatReason(c);
	return identityReason(c, cmds || []);
}

function copyLimit(c)
{
	if(c[LIMIT] == "*") return Infinity;
	if(c[LIMIT]) return +c[LIMIT];
	return fmt().copies;
}
function countIf(arr, fn) { return arr.filter(fn).length; }
// 計入同名上限的卡：Commander 的備選不算
function countedCards(z) { return isCmdFormat() ? z.cmd.concat(z.main) : z.main.concat(z.side); }

// 加不進去的理由 (只擋張數與指揮官區)；可以加回傳 ""
function limitReason(c, z, zone)
{
	if(isExtra(c)) return "融合後的卡不能放進牌組";
	if(zone == "cmd")
	{
		if(!isCmdFormat()) return fmt().name + " 沒有指揮官";
		if(!canCommand(c)) return "這張卡不能當指揮官";
		if(z.cmd.length >= 2) return "指揮官已有 2 張，請先移出";
		if(z.cmd.length == 1 && !canPair(z.cmd[0], c)) return "請先移出目前的指揮官（" + dispName(z.cmd[0]) + "），兩張不能組成拍檔";
	}
	if(zone == "side" && fmt().side >= 0 && z.side.length >= fmt().side) return "備牌最多 " + fmt().side + " 張";
	if(zone == "side" && isCmdFormat()) return "";
	if(isCmdFormat() && !(noMaxDeck(z.cmd) || (zone == "cmd" && noMaxDeck([c]))) && z.cmd.length + z.main.length >= fmt().deck) return "Commander 含指揮官共 " + fmt().deck + " 張，已滿";
	var n = copyLimit(c);
	if(countIf(countedCards(z), function(x) { return x[NAME] == c[NAME]; }) >= n)
		return c[LIMIT] ? "這張卡最多 " + n + " 張" : isCmdFormat() ? "Commander 除基本地外同名卡只能 1 張" : "Standard 同名卡最多 " + n + " 張（牌組＋備牌）";
	return "";
}

function deckWarnings(z)
{
	var w = [], f = fmt(), all = countedCards(z);
	if(!all.length && !z.side.length) return w;
	if(isCmdFormat())
	{
		if(!z.cmd.length) w.push("尚未選擇指揮官");
		else if(z.cmd.length == 1 && isBackground(z.cmd[0]) && !hasWord(frontType(z.cmd[0]), "Creature")) w.push("背景需要搭配有「Choose a Background」的指揮官");
		else if(z.cmd.length == 2 && !canPair(z.cmd[0], z.cmd[1])) w.push("這兩張不能一起當指揮官");
		z.cmd.forEach(function(c) { if(!canCommand(c)) w.push(dispName(c) + " 不能當指揮官"); });
	}
	var total = z.cmd.length + z.main.length;
	if(f.exact && total > f.deck && !noMaxDeck(z.cmd)) w.push("牌組 " + total + " 張，超過 " + f.deck);
	if(f.side >= 0 && z.side.length > f.side) w.push("備牌 " + z.side.length + " 張，超過上限 " + f.side);
	var ban = countIf(all, isBanned);
	if(ban) w.push(f.name + " 禁止卡 " + ban + " 張（紅色實線框）");
	var pool = countIf(all, function(c) { return !isBanned(c) && !!illegalReason(c, []); });
	if(pool) w.push("不在 " + f.name + " 卡池的卡 " + pool + " 張（橘色虛線框）");
	var bad = countIf(z.main, function(c) { return !!identityReason(c, z.cmd); });
	if(bad) w.push("代表色超出指揮官的卡 " + bad + " 張（橘色虛線框）");
	// 自選一色的指揮官：多出來的顏色合計不能超過可選數
	if(isCmdFormat() && z.cmd.length)
	{
		var id = identityOf(z.cmd), wild = wildColors(z.cmd), wis = rulebreakIS(z.cmd), ex = [];
		if(wild || wis)
		{
			z.main.forEach(function(c) { if(!rulebreakAllows(c, z.cmd) && !identityReason(c, z.cmd)) extraColors(c, id).forEach(function(x) { if(ex.indexOf(x) == -1) ex.push(x); }); });
			if(ex.length > wild + wis) w.push("指揮官可多選 " + (wild + wis) + " 色，但牌組用了 " + ex.length + " 色：" + ex.map(function(x) { return COLOR_ZH[x]; }).join("、"));
		}
	}
	var over = {};
	all.forEach(function(c) { (over[c[NAME]] = over[c[NAME]] || { c: c, n: 0 }).n++; });
	var names = Object.keys(over).filter(function(k) { return over[k].n > copyLimit(over[k].c); }).map(function(k) { return over[k].c; });
	if(names.length) w.push("超過同名上限：" + names.slice(0, 4).map(dispName).join("、") + (names.length > 4 ? " 等 " + names.length + " 種" : ""));
	return w;
}
// Commander Brackets 參考：Game Changer 張數
function gameChangers(z) { return countIf(z.cmd.concat(z.main), isGameChanger); }

/* ========================================================= */
/*  Sort helpers                                              */
/* ========================================================= */

const COLOR_ORDER = ["W", "U", "B", "R", "G"];
function colorIdx(c) { var x = c[COLORS]; return x.length == 1 ? COLOR_ORDER.indexOf(x) : x.length > 1 ? 3 + x.length : mainType(c) == "Land" ? 11 : 10; }
function typeIdx(c) { return TYPE_LIST.indexOf(mainType(c)); }
function cmpText(a, b) { return a < b ? -1 : (a > b ? 1 : 0); }
function cmpDeck(a, b) { return typeIdx(a) - typeIdx(b) || a[CMC] - b[CMC] || colorIdx(a) - colorIdx(b) || cmpText(a[NAME], b[NAME]) || cmpText(deckCardId(a), deckCardId(b)); }

/* ========================================================= */
/*  Text                                                      */
/* ========================================================= */

const SYM_NAME = { "½": "HALF", "∞": "INFINITY" };
function symImg(s)
{
	return "<img class='ms' src='https://svgs.scryfall.io/card-symbols/" + encodeURIComponent(SYM_NAME[s] || s.replace(/\//g, "")) + ".svg' alt='{" + escapeHtml(s) + "}'>";
}
function formatMana(t) { return escapeHtml(t).replace(/\{([^}]+)\}/g, function(m, s) { return symImg(s); }); }
function formatText(t)
{
	return formatMana(t).replace(/\([^()]*\)|（[^（）]*）/g, "<span class='rem'>$&</span>").replace(/\n/g, "<br>");
}
function identityHtml(ci) { return ci ? ci.split("").map(symImg).join("") : symImg("C") + " 無色"; }
// 官方卡片頁 (Gatherer，含裁定)
function officialUrl(c) { return c[MVID] ? "https://gatherer.wizards.com/Pages/Card/Details.aspx?multiverseid=" + c[MVID] : ""; }

/* 搜尋用文字：中英文卡名、類別、規則文字 */
function searchWords(c)
{
	var z = zhOf(c);
	return [c[FACES].map(function(f) { return f[0] + " " + f[2] + " " + zhType(f[2]) + " " + f[4]; }).join("\n"), c[KW].replace(/\|/g, " "), z ? z[1].join(" ") + " " + z[3].join("\n") : ""].join("\n").replace(/[{}]/g, "");
}

// 關鍵字剛好是卡名 (中英文) 的卡排最前面
function nameFirst(arr, query, cardOf)
{
	var q = nameKey(query);
	if(!q) return arr;
	var hit = function(x) { var c = cardOf(x), z = zhOf(c); return nameKey(c[NAME]) == q || c[FACES].some(function(f) { return nameKey(f[0]) == q; }) || (!!z && z[1].some(function(n) { return n == query.trim(); })); };
	var a = arr.filter(hit);
	return a.length ? a.concat(arr.filter(function(x) { return a.indexOf(x) == -1; })) : arr;
}

/* ========================================================= */
/*  Deck Code                                                 */
/* ========================================================= */

function buildCodeFrom(z)
{
	return ["format," + fmt().key].concat(DECK_ZONES.map(function(k) { return [k == "cmd" ? "commander" : k].concat(z[k].map(deckCardId)).join(","); })).join("\n");
}

var nameIndex = null;
function cardFromName(name)
{
	if(!nameIndex)
	{
		nameIndex = {};
		var put = function(k, c, w) { k = nameKey(k); if(!k) return; var o = nameIndex[k]; if(!o || w > o[1]) nameIndex[k] = [c, w]; };
		// 全名優先於單面名；同名時可用的卡優先於測試卡
		allCards.forEach(function(c) {
			var u = (c[LEGAL] == "NN" ? 0 : 1) - (isExtra(c) ? 0.5 : 0);
			put(c[NAME], c, 40 + u);
			if(c[FACES].length > 1) c[FACES].forEach(function(f, i) { put(f[0], c, 30 - i * 5 + u); });
			var z = zhOf(c);
			if(z) { put(zhName(c), c, 10 + u); z[1].forEach(function(n) { put(n, c, 5 + u); }); }
		});
		for(var k in NAME_ALIAS) put(k, cardById[NAME_ALIAS[k]], 20);
	}
	var r = nameIndex[nameKey(name)];
	return r ? r[0] : null;
}
// 版本代號 → 牌組列
function cardFromCode(code)
{
	var k = String(code).trim().toUpperCase(), id = artToId(k);
	return id ? withArt(cardById[id], k) : null;
}

/* 支援兩種格式:
 *   main,VOW-139,VOW-139,...                        (本站 Deck Code；第一行 format,standard)
 *   4 Abrade (VOW) 139                              (MTG Arena / Moxfield / Archidekt 等文字牌表) */
function parseCode(text)
{
	var r = { cmd: [], main: [], side: [], unknown: [], format: -1 }, zone = "main", headed = false, skip = false;
	var lines = String(text || "").replace(/\r/g, "").replace(/^\ufeff/, "").trim().split("\n");
	var HEAD = /^(?:\/\/\s*)?(commanders?|deck|main(?:deck|board)?|side(?:board)?|companion|maybe(?:board)?|about|tokens?|指揮官|牌組|備牌|同伴)\s*(?:\(\d+\))?\s*:?\s*$/i;
	lines.forEach(function(line) {
		line = line.trim();
		var m = line.match(/^format\s*[,:]\s*(.+)$/i);
		if(m) { r.format = /standard|標準/i.test(m[1]) ? 0 : /commander|edh|指揮官/i.test(m[1]) ? 1 : -1; headed = true; return; }
		m = line.match(/^(commander|main|side)(,.*)?$/i);
		if(m && (m[2] || !HEAD.test(line)))
		{
			headed = true;
			var z = m[1].toLowerCase() == "commander" ? "cmd" : m[1].toLowerCase();
			(m[2] || "").split(",").forEach(function(k) { if(!k.trim()) return; var c = cardFromCode(k) || cardFromName(k); if(c) r[z].push(c); else r.unknown.push(k.trim()); });
			return;
		}
		m = line.match(HEAD);
		if(m)
		{
			var h = m[1].toLowerCase(); headed = true; skip = /^(about|token)/.test(h);
			zone = /^commander|指揮官/.test(h) ? "cmd" : /^(side|companion|maybe)|備牌|同伴/.test(h) ? "side" : "main";
			return;
		}
		// 沒有標題的牌表：空行之後是備牌 (MTGO 格式)
		if(!line) { if(!headed && r.main.length >= 40) zone = "side"; return; }
		if(skip || /^(\/\/|#|name\b|https?:)/i.test(line)) return;
		var to = zone;
		if(/^SB:\s*/i.test(line)) { to = "side"; line = line.replace(/^SB:\s*/i, ""); }
		if(/\*CMDR\*/i.test(line) || /\[Commander[^\]]*\]/i.test(line)) to = "cmd";
		line = line.replace(/\*[A-Z]+\*/gi, "").replace(/\s\[[^\]]*\]/g, "").replace(/\s\^[^^]*\^/g, "").replace(/\s#.*$/, "").trim();
		m = line.match(/^(\d+)\s*x?\s+(.+)$/i);
		var n = m ? Math.min(+m[1], 250) : 1, name = m ? m[2] : line, key = "";
		var c = cardFromName(name);
		if(!c)
		{
			var p = name.match(/^(.+?)\s*[(\[]([A-Za-z0-9_]{2,6})[)\]]\s*(\S+)?$/);
			if(p) { c = cardFromName(p[1]); if(p[3]) { key = p[2] + "-" + p[3]; } if(!c && key) c = cardFromCode(key); }
		}
		if(!c) c = cardFromCode(name) || (m ? cardFromName(line) : null);
		if(!c || isExtra(c)) { r.unknown.push(name); return; }
		if(key) c = withArt(c, key.toUpperCase());
		for(; n > 0; n--) r[to].push(c);
	});
	if(r.format < 0 && r.cmd.length) r.format = 1;
	if(r.cmd.length > 2) r.main = r.cmd.splice(2).concat(r.main);
	return r;
}

function groupList(arr)
{
	var list = [], idx = {};
	arr.forEach(function(c) {
		var k = deckCardId(c);
		if(idx[k] === undefined) { idx[k] = list.length; list.push([c, 0]); }
		list[idx[k]][1]++;
	});
	return list;
}
// MTG Arena / Moxfield 可讀的文字牌表
function buildTextList(z)
{
	var part = function(t, arr) { return arr.length ? [t].concat(groupList(arr).map(function(g) { var k = deckCardId(g[0]); return g[1] + " " + g[0][NAME] + " (" + k.split("-")[0] + ") " + cardNo(k); })).join("\n") : ""; };
	return [part("Commander", z.cmd), part("Deck", z.main), part(isCmdFormat() ? "Maybeboard" : "Sideboard", z.side)].filter(function(s) { return s; }).join("\n\n");
}
