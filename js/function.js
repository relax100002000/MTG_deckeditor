/*
	Magic: The Gathering Deck Builder
	based on WIXOSS_deckeditor (FAB_deckeditor と同じ構成)

	加卡時只擋張數上限與指揮官區，其他構築規則只提示、不阻擋：
	- 指揮官要先移出才能放入另一張 (拍檔等可以 2 張)
	- 同名上限：Standard 4 張 (牌組＋備牌)、Commander 1 張；基本地與卡片文字另有規定的除外
	規則依據：Comprehensive Rules 100.2・702.124・903
*/

const PAGE_SIZE = 10;

const DECK_LIST_KEY = "MTGDeckNameList";
const DECK_KEY_PREFIX = "MTG_deck_";
const COMMENT_SUFFIX = "_MTGcomment";
const DARK_KEY = "mtg_dark_mode";
const MV_LIST = ["0", "1", "2", "3", "4", "5", "6", "7+"];

var rdeckArr = [];
var page = 0;
var zones = { cmd: [], main: [], side: [] };
var deckNamelist = [];
var curveobj = null, colorobj = null, typeobj = null;

/* ========================================================= */
/*  Init                                                      */
/* ========================================================= */

// function.js is loaded before jQuery, so wait for DOMContentLoaded instead of $(document).ready
window.addEventListener('DOMContentLoaded', function() {
	buildFilterControls();
	buildDeckSlots();
	buildResultSlots();
	buildCharts();
	showInfotable(null);

	document.getElementById('fileinput').addEventListener('change', readSingleFile, false);
	document.getElementById('commentFileinput').addEventListener('change', readSingleCommentFile, false);

	$("#textsearch").keydown(function(event) {
		if(event.keyCode == 13) search();
	});
	$(".filter-select, #onlyLegal, #onlyCI, #onlyCmd, #onlyGC, #colorBase, #colorMode, #colorChecks input").change(search);
	$("#selectFormat").html(FORMAT_LIST.map(function(f, i) { return "<option value=\"" + i + "\">" + escapeHtml(f.zh) + "</option>"; }).join(""));
	$("#disclaimer").text(DISCLAIMER);
	$("#dataDate").text("資料日期 " + DATA_DATE);

	onloaddeck();
	updateLangButton();
	autoTarget();
	showAlldeck();
	search();
	updateDarkModeButton();
	applyDarkModeImages();
});

function hideInfo()
{
	$('#cardinformation').css('visibility', 'hidden');
}

function fillSelect(sel, all, list, labelFn)
{
	var str = "<option value=\"0\">" + all + "</option>";
	for(var i = 0; i < list.length; i++) str += "<option value=\"" + escapeHtml(list[i]) + "\">" + escapeHtml(labelFn ? labelFn(list[i]) : list[i]) + "</option>";
	$(sel).html(str);
}

function buildFilterControls()
{
	$("#typeChecks").html(TYPE_LIST.map(function(t, n) {
		return "<input type=\"checkbox\" id=\"t_" + n + "\" checked><span onclick=\"clickSpan(this)\">" + ZH[t] + " </span>&ensp;" + (n == 6 ? "<br>" : "");
	}).join(""));
	$("#colorChecks").html(COLOR_LIST.map(function(p) {
		return "<input type=\"checkbox\" id=\"c_" + p + "\"><span onclick=\"clickSpan(this)\" title=\"" + COLOR_ZH[p] + "\">" + symImg(p) + "</span>&ensp;";
	}).join(""));
	$("#mvChecks").append(MV_LIST.map(function(v, i) {
		return "<input type=\"checkbox\" id=\"mv_" + i + "\" class=\"mv-check\" checked><span onclick=\"clickSpan(this)\">" + v + " </span>&ensp;";
	}).join(""));
	fillSelect("#selectSuper", "--全部超類別--", SUPER_LIST, zhLabel);
	fillSelect("#selectRarity", "--全部稀有度--", RARITY_LIST, function(r) { return ZH[r] + " " + RARITY_EN[r]; });

	var subs = {}, kws = {};
	cardData.forEach(function(c) {
		if(c[LEGAL] == "NN") return;	// 趣味系列、測試卡的類別太雜，不列進選單 (關鍵字仍可搜尋)
		subsOf(c).forEach(function(t) { subs[t] = (subs[t] || 0) + 1; });
		barList(c[KW]).forEach(function(t) { kws[t] = (kws[t] || 0) + 1; });
	});
	fillSelect("#selectSub", "--全部副類別--", Object.keys(subs).filter(function(t) { return subs[t] >= 3; }).sort(), function(s) { return s + (ZH_SUB[s] ? " " + ZH_SUB[s] : ""); });
	fillSelect("#selectKw", "--全部關鍵字--", Object.keys(kws).filter(function(t) { return kws[t] >= 5; }).sort(), function(s) { return s + (ZH[s] ? " " + ZH[s] : ""); });

	// 系列 (分類 optgroup，新的在前)
	var str = "<option value=\"0\">--全部系列--</option>";
	SET_GROUPS.forEach(function(g, n) {
		str += "<optgroup label=\"" + g + "\">" + SET_LIST.filter(function(s) { return s[3] == n; }).map(function(s) {
			return "<option value=\"" + s[0] + "\">" + escapeHtml(s[1] + " [" + s[0] + "] " + s[2].slice(0, 4)) + "</option>";
		}).join("") + "</optgroup>";
	});
	$("#selectProduct").html(str);
}

/* ========================================================= */
/*  Slots                                                     */
/* ========================================================= */

function slotImg(zone, idx, w, h)
{
	return "<img id=\"" + zone + "_" + idx + "\" class=\"deck-slot\" width=\"" + w + "px\" height=\"" + h + "px\" src=\"img/empty.jpg\" alt=\"\"" +
		" onmouseover=\"onmouseShow(this, 'deck');\"" +
		" onclick=\"delDeck('" + zone + "', " + idx + ");\"" +
		" oncontextmenu=\"addCopy('" + zone + "', this); return false;\">";
}

function buildDeckSlots()
{
	buildCmdSlots(1);
	buildSlots("main", 60);
	buildSlots("side", 10);
	$("#basicBar").html("<b>基本地</b>&emsp;" + BASIC_NAMES.map(function(n, i) {
		return "<bdi class=\"bl\" title=\"" + n + "\">" + symImg("WUBRGC".charAt(i)) + "<button onclick=\"basicLand(" + i + ", -1);\">−</button><b id=\"bl_" + i + "\">0</b><button onclick=\"basicLand(" + i + ", 1);\">+</button></bdi>";
	}).join(""));
}
function buildCmdSlots(n)
{
	$("#cmdZone").html(n > 1 ? slotImg("cmd", 0, 120, 167) + slotImg("cmd", 1, 120, 167) : slotImg("cmd", 0, 147, 205));
}

// 以 10 張為單位增加欄位
function buildSlots(zone, n)
{
	var str = "";
	for(var i = 0; i < n; i++)
	{
		str += slotImg(zone, i, 86, 120);
		if(i % 10 == 9 && i != n - 1) str += "<br>";
	}
	$("#" + zone + "Zone").html(str);
}

function buildResultSlots()
{
	var i, s0 = "", s1 = "";
	for(i = 0; i < PAGE_SIZE; i++)
	{
		var tag = "<img id=\"rdeck_" + i + "\" class=\"deck-slot\" onmouseover=\"onmouseShow(this, 'search');\" onclick=\"addDeck(this)\" oncontextmenu=\"addDeck(this); return false;\" alt=\"\" height=\"172px\" width=\"123px\" src=\"img/empty.jpg\"> ";
		if(i < PAGE_SIZE / 2) s0 += tag; else s1 += tag;
	}
	$("#resultRow0").html(s0);
	$("#resultRow1").html(s1);
}

/* ========================================================= */
/*  Search                                                    */
/* ========================================================= */

var hayCache = {};
function haystack(c) { return hayCache[c[ID]] || (hayCache[c[ID]] = nameKey(searchWords(c))); }

// 顏色條件：sel = 勾選的顏色 (C = 無色)
function colorPass(x, sel, mode)
{
	if(!sel.length) return true;
	var cols = sel.filter(function(s) { return s != "C"; }), none = sel.indexOf("C") != -1;
	if(!x) return none || mode == "sub";
	if(!cols.length) return false;
	var has = cols.filter(function(s) { return x.indexOf(s) != -1; }).length;
	if(mode == "any") return has > 0;
	if(mode == "all") return has == cols.length;
	if(mode == "exact") return has == cols.length && x.length == cols.length;
	return has == x.length;
}

function search(keepPage)
{
	// "..." 內的空白視為同一個關鍵字
	var keywords = (nameKey($("#textsearch").val().replace(/　/g, " ")).match(/"[^"]+"|[^\s"]+/g) || []).map(function(s) { return s.replace(/"/g, "").replace(/[{}]/g, ""); }).filter(function(s) { return s && s != "//"; });
	var val = {}, on = function(id) { return $("#" + id).prop("checked"); };
	$(".filter-select").each(function() { val[this.id] = $(this).val(); });
	var types = TYPE_LIST.filter(function(t, n) { return on("t_" + n); }), allTypes = types.length == TYPE_LIST.length;
	var cols = COLOR_LIST.filter(function(p) { return on("c_" + p); }), col = $("#colorBase").val() == "i" ? CI : COLORS, mode = $("#colorMode").val();
	var mvs = MV_LIST.map(function(v, i) { return on("mv_" + i); }), allMv = mvs.every(Boolean);
	var legal = on("onlyLegal"), ciOnly = on("onlyCI") && zones.cmd.length, cmdOnly = on("onlyCmd"), gc = on("onlyGC");

	rdeckArr = cardData.filter(function(c) {
		if(legal && legalFlag(c) != "L") return false;
		if(!allMv && !mvs[Math.min(Math.floor(c[CMC]), 7)]) return false;
		if(!colorPass(c[col], cols, mode)) return false;
		if(gc && !isGameChanger(c)) return false;
		if(!allTypes && !typesOf(c).some(function(t) { return types.indexOf(t) != -1; })) return false;
		if(cmdOnly && !canCommand(c)) return false;
		if(ciOnly && identityReason(c, zones.cmd)) return false;
		if(val.selectSuper != "0" && supersOf(c).indexOf(val.selectSuper) == -1) return false;
		if(val.selectSub != "0" && subsOf(c).indexOf(val.selectSub) == -1) return false;
		if(val.selectKw != "0" && barList(c[KW]).indexOf(val.selectKw) == -1) return false;
		// 系列與稀有度：任一版本符合即可 (兩者都選時須為同一版本)
		if((val.selectProduct != "0" || val.selectRarity != "0") && !matchPrint(c, val.selectProduct, val.selectRarity)) return false;
		if(keywords.length)
		{
			var hay = haystack(c);
			if(!keywords.every(function(k) { return hay.indexOf(k) != -1; })) return false;
		}
		return true;
	});
	showSet = val.selectProduct; showRar = val.selectRarity;

	var num = function(c) { return ptNum(c, 0) === null ? -99 : ptNum(c, 0); };
	var sorters = {
		"rank": function(a, b) { return (a[RANK] || 1e9) - (b[RANK] || 1e9); },
		"mv": function(a, b) { return a[CMC] - b[CMC] || colorIdx(a) - colorIdx(b); },
		"color": function(a, b) { return colorIdx(a) - colorIdx(b) || a[CMC] - b[CMC]; },
		"type": function(a, b) { return typeIdx(a) - typeIdx(b) || a[CMC] - b[CMC]; },
		"name": function(a, b) { return cmpText(a[NAME], b[NAME]); },
		"pow": function(a, b) { return num(b) - num(a); }
	};
	// cardData 已照發售順 (舊→新)
	var s = $("#selectSort").val();
	if(s == "new") rdeckArr.reverse();
	else if(sorters[s]) rdeckArr.sort(sorters[s]);
	rdeckArr = nameFirst(rdeckArr, $("#textsearch").val(), function(c) { return c; });

	if(keepPage !== true) page = 0;
	page = Math.min(page, Math.max(0, Math.ceil(rdeckArr.length / PAGE_SIZE) - 1));
	showrdeck();
}

// 選了系列／稀有度時，搜尋結果直接顯示那個版本的卡圖
var showSet = "0", showRar = "0";
function matchPrint(c, set, rar) { return printsOf(c).filter(function(p) { return (set == "0" || p.set == set) && (rar == "0" || p.rar == rar); })[0]; }
function resultRow(c)
{
	if(showSet == "0" && showRar == "0") return c;
	var d = defaultPrint(c);
	if((showSet == "0" || d.set == showSet) && (showRar == "0" || d.rar == showRar)) return c;
	var p = matchPrint(c, showSet, showRar);
	return p ? withArt(c, p.key) : c;
}

function checkall()
{
	$("#typeChecks input, .mv-check").prop("checked", true);
}

function uncheckall()
{
	$("#filterBox input[type=checkbox]").prop("checked", false);
	$("#textsearch").val("");
	$(".filter-select, #colorBase, #colorMode").each(function() { this.selectedIndex = 0; });
}

function clickSpan(x)
{
	var cb = $(x).prev("input");
	cb.prop("checked", cb.attr("type") == "radio" ? true : !cb.prop("checked")).change();
}

function showrdeck()
{
	for(var i = 0; i < PAGE_SIZE; i++)
	{
		var c = rdeckArr[page * PAGE_SIZE + i];
		$("#rdeck_" + i).attr("src", c ? cardImgSrc(resultRow(c)) : "img/empty.jpg").attr("alt", c ? c[ID] : "").toggleClass("banned", !!c && isBanned(c)).toggleClass("restricted", !!c && !isBanned(c) && !!illegalReason(c, zones.cmd));
	}
	applyDarkModeImages();
	$("#totalCard").html(rdeckArr.length);
	$("#pageInput").val(rdeckArr.length ? page + 1 : 0);
	$("#pageMax").text(Math.ceil(rdeckArr.length / PAGE_SIZE));
}

function changePage(x)
{
	var maxPage = Math.max(0, Math.ceil(rdeckArr.length / PAGE_SIZE) - 1);
	if(x == "back") page = (page > 0) ? page - 1 : maxPage;
	else page = (page < maxPage) ? page + 1 : 0;
	showrdeck();
}

function gotoPage(v)
{
	var maxPage = Math.max(0, Math.ceil(rdeckArr.length / PAGE_SIZE) - 1);
	page = Math.max(0, Math.min(maxPage, (parseInt(v, 10) || 1) - 1));
	showrdeck();
}

/* ========================================================= */
/*  Add / Delete                                              */
/* ========================================================= */

var toastTimer = null;
function toast(msg)
{
	var el = document.getElementById("mtgToast");
	if(!el)
	{
		el = document.createElement("div");
		el.id = "mtgToast";
		el.style.cssText = "position:fixed;left:50%;top:18px;transform:translateX(-50%);background:rgba(40,40,40,0.92);color:#fff;padding:8px 16px;border-radius:8px;z-index:10001;font-size:14px;pointer-events:none;transition:opacity .2s;max-width:80vw;";
		document.body.appendChild(el);
	}
	el.textContent = msg;
	el.style.opacity = "1";
	clearTimeout(toastTimer);
	toastTimer = setTimeout(function(){ el.style.opacity = "0"; }, 2600);
}

function targetZone() { return $("#toCmd").prop("checked") && isCmdFormat() ? "cmd" : $("#toSide").prop("checked") ? "side" : "main"; }
// Commander 還沒有指揮官時，預設加入到指揮官區
function autoTarget()
{
	$("#toCmdBox").toggle(isCmdFormat());
	$("#toSideLabel").text(isCmdFormat() ? "備選 Maybeboard " : "備牌 Sideboard ");
	$(isCmdFormat() && !zones.cmd.length ? "#toCmd" : "#toMain").prop("checked", true);
}

function addDeck(x, zone)
{
	var c = cardById[x.alt];
	if(!c) return;
	addRow(pendingArtKey ? withArt(c, pendingArtKey) : resultRow(c), zone || targetZone());
}

function addCopy(zone, x)
{
	var row = zones[zone][+x.id.split("_")[1]];
	if(row && zone != "cmd") addRow(row, zone);
}

function addRow(row, zone)
{
	var why = limitReason(row, zones, zone);
	if(why) { toast(why); return; }
	zones[zone].push(row);
	if(zone != "cmd") zones[zone].sort(cmpDeck);
	deckChanged(zone == "cmd");
	if(zone == "cmd")
	{
		$("#toMain").prop("checked", true);
		if(zones.cmd.length == 1 && partnerOf(row)) toast("這張可以有第二張指揮官，要放的話請再選「加入到 指揮官」");
	}
	var bad = isBanned(row) ? formatReason(row) : illegalReason(row, zones.cmd);
	if(bad) toast("⚠ " + fullName(row) + "：" + bad);
}

function basicLand(i, d)
{
	var c = cardFromName(BASIC_NAMES[i]);
	if(d > 0) { addRow(zones.main.filter(function(x) { return x[ID] == c[ID]; })[0] || c, "main"); return; }
	for(var k = zones.main.length - 1; k >= 0; k--) if(zones.main[k][ID] == c[ID]) { zones.main.splice(k, 1); deckChanged(); return; }
}

function changeFormat(v)
{
	setFormat(v);
	if(!isCmdFormat() && zones.cmd.length)
	{
		zones.main = zones.main.concat(zones.cmd).sort(cmpDeck);
		zones.cmd = [];
		toast("Standard 沒有指揮官，已移到牌組");
	}
	autoTarget();
	showAlldeck();
	search();
}

function changeLang(l)
{
	setLang(l);
	updateLangButton();
	showAlldeck();
	if($("#cardinformation").css("visibility") == "visible") { var c = cardById[$("#big_pic").attr("alt")]; if(c) showInfotable(c); }
}
function updateLangButton() { $("#lang_zh").toggleClass("on", LANG == "zh"); $("#lang_en").toggleClass("on", LANG == "en"); }

function delDeck(zone, idx)
{
	var arr = zones[zone];
	if(idx >= arr.length) return;
	// ALT＋點牌組的卡：替換這一張的卡圖（不刪除）
	if(window.event && window.event.altKey)
	{
		openArtPicker(cardById[arr[idx][ID]], {zone: zone, index: idx});
		return;
	}
	arr.splice(idx, 1);
	if(zone == "cmd" && !arr.length) $("#toCmd").prop("checked", true);
	deckChanged(zone == "cmd");

	// keep preview in sync with what is now under the cursor
	var img = document.getElementById(zone + "_" + idx);
	if(img) onmouseShow(img, 'deck');
}

function deckChanged(cmdChanged)
{
	showAlldeck();
	if(cmdChanged && $("#onlyCI").prop("checked")) search(true);
	else if(cmdChanged) showrdeck();
}

function cleardeck()
{
	if(!confirm("It will clear current deck. Are you sure?")) return;
	dataInit();
}

function dataInit()
{
	DECK_ZONES.forEach(function(z) { zones[z] = []; });
	autoTarget();
	deckChanged(true);
}

/* ========================================================= */
/*  Render deck                                               */
/* ========================================================= */

function renderZone(zone)
{
	var arr = zones[zone];
	var slots = document.querySelectorAll("#" + zone + "Zone img");
	if(zone == "cmd")
	{
		// 有拍檔能力的指揮官才顯示第二格
		var n = arr.length > 1 || (arr.length && (partnerOf(arr[0]) || isBackground(arr[0]) || isDoctor(arr[0]))) ? 2 : 1;
		if(slots.length != n) buildCmdSlots(n);
	}
	else
	{
		var need = Math.max(zone == "main" ? 60 : 10, Math.ceil(arr.length / 10) * 10);
		if(slots.length != need) buildSlots(zone, need);
	}
	slots = document.querySelectorAll("#" + zone + "Zone img");
	for(var i = 0; i < slots.length; i++)
	{
		var c = arr[i], img = $(slots[i]), bad = c ? illegalReason(c, zones.cmd) || (zone == "cmd" && !canCommand(c)) : "";
		img.attr("src", c ? cardImgSrc(c) : "img/empty.jpg").attr("alt", c ? c[ID] : "");
		img.toggleClass("banned", !!c && isBanned(c)).toggleClass("illegal", !!bad && !isBanned(c));
	}
}

function breakdown(arr)
{
	return TYPE_LIST.map(function(t) {
		var n = countIf(arr, function(c) { return mainType(c) == t; });
		return n ? ZH[t] + " " + n : "";
	}).filter(function(s) { return s; }).join("　");
}

function showAlldeck()
{
	DECK_ZONES.forEach(renderZone);
	$("#selectFormat").val(FORMAT);
	$("#cmdCell").toggle(isCmdFormat());

	var f = fmt(), n = zones.cmd.length + zones.main.length;
	$("#mainCount").text((isCmdFormat() ? "含指揮官 " : "") + n + " / " + f.deck + (f.exact ? "" : "+")).toggleClass("ok", f.exact ? n == f.deck || (n > f.deck && noMaxDeck(zones.cmd)) : n >= f.deck);
	$("#sideTitle").text(zoneLabel("side"));
	$("#sideCount").text(zones.side.length + (f.side >= 0 ? " / " + f.side : ""));
	$("#mainDetail").text(breakdown(zones.main));
	$("#gcCount").text(isCmdFormat() && n ? "Game Changer " + gameChangers(zones) + " 張" : "");
	BASIC_NAMES.forEach(function(b, i) { $("#bl_" + i).text(countIf(zones.main, function(c) { return c[NAME] == b; })); });

	$("#cmdInfo").html(zones.cmd.length ? zones.cmd.map(function(c) { return "<b style='font-size:15px;'>" + escapeHtml(dispName(c)) + "</b>"; }).join("<br>") + "<br>代表色 " + identityHtml(identityOf(zones.cmd)) +
		rulebreaker(zones.cmd).map(function() { return "<br><small>Rulebreaker：放寬構築規則</small>"; }).join("") : "右邊「加入到」選指揮官，再點搜尋結果的傳奇生物等");

	$("#deckWarn").html(deckWarnings(zones).map(function(s) { return "⚠ " + escapeHtml(s); }).join("<br>"));

	applyDarkModeImages();
	updatechart();
}

/* ========================================================= */
/*  Charts                                                    */
/* ========================================================= */

const CHART_TYPES = ["Creature", "Planeswalker", "Instant", "Sorcery", "Artifact", "Enchantment", "Battle", "Land"];
const CHART_COLORS = ["W", "U", "B", "R", "G", "X", "C"];

function getLegendColor()
{
	return document.body.classList.contains('dark-mode') ? '#e6e6e6' : 'rgb(0, 0, 0)';
}

function makeDoughnut(id, labels, colors)
{
	if(typeof Chart === 'undefined') return null;	// 離線時圖表省略
	return new Chart(document.getElementById(id), {
		type: 'doughnut',
		data: { labels: labels, datasets: [{ data: labels.map(function(){ return 0; }), backgroundColor: colors, hoverOffset: 4 }] },
		options: { plugins: { legend: { display: true, labels: { color: getLegendColor(), font: { size: 11 }, boxWidth: 12 } } } }
	});
}

function buildCharts()
{
	if(typeof Chart === 'undefined') return;
	curveobj = new Chart(document.getElementById('curveChart'), {
		type: 'bar',
		data: { labels: MV_LIST, datasets: [{ data: MV_LIST.map(function() { return 0; }), backgroundColor: '#4a80c4', borderRadius: 3 }] },
		options: {
			maintainAspectRatio: false,
			plugins: { legend: { display: false }, title: { display: true, text: '法術力曲線', color: getLegendColor() } },
			scales: { x: { grid: { display: false }, ticks: { color: getLegendColor() } }, y: { beginAtZero: true, ticks: { precision: 0, color: getLegendColor() }, grid: { color: 'rgba(128,128,128,0.25)' } } }
		}
	});
	colorobj = makeDoughnut('colorChart', CHART_COLORS.map(function(p) { return p == "X" ? "多色" : COLOR_ZH[p]; }), CHART_COLORS.map(function(p) { return COLOR_HEX[p]; }));
	typeobj = makeDoughnut('typeChart', CHART_TYPES.map(function(t) { return ZH[t]; }), CHART_TYPES.map(function(t) { return TYPE_HEX[t]; }));
}

function updatechart()
{
	if(!curveobj) return;
	var mv = MV_LIST.map(function() { return 0; }), col = CHART_COLORS.map(function() { return 0; }), type = CHART_TYPES.map(function() { return 0; }), avg = 0, spells = 0;
	zones.cmd.concat(zones.main).forEach(function(c) {
		var t = CHART_TYPES.indexOf(mainType(c));
		if(t >= 0) type[t]++;
		if(mainType(c) == "Land") return;	// 曲線與顏色不計地牌
		mv[Math.min(Math.floor(c[CMC]), 7)]++; avg += c[CMC]; spells++;
		var x = c[COLORS];
		col[CHART_COLORS.indexOf(x.length > 1 ? "X" : x || "C")]++;
	});
	curveobj.options.plugins.title.text = '法術力曲線' + (spells ? '（平均 ' + (avg / spells).toFixed(2) + '）' : '');
	curveobj.data.datasets[0].data = mv; curveobj.update();
	colorobj.data.datasets[0].data = col; colorobj.update();
	typeobj.data.datasets[0].data = type; typeobj.update();
}

function updateChartsTheme()
{
	if(!curveobj) return;
	var color = getLegendColor(), o = curveobj.options;
	o.plugins.title.color = o.scales.x.ticks.color = o.scales.y.ticks.color = color;
	curveobj.update();
	[colorobj, typeobj].forEach(function(obj) { obj.options.plugins.legend.labels.color = color; obj.update(); });
}

/* ========================================================= */
/*  Card preview                                              */
/* ========================================================= */

var bigPicLocked = false;
(function setupBigPicAltLock(){
	function setLocked(v) {
		if(v === bigPicLocked) return;
		bigPicLocked = v;
		window.bigPicLocked = v;
		document.body.classList.toggle('bigpic-locked', v);
	}
	function sync(e) { setLocked(!!e.altKey); }
	window.addEventListener('keydown', function(e) {
		if((e.key === 'Alt' || e.keyCode === 18) && !e.ctrlKey && !e.shiftKey && !e.metaKey) e.preventDefault();
		sync(e);
	}, true);
	window.addEventListener('keyup', sync, true);
	window.addEventListener('mousemove', sync, true);
	window.addEventListener('mouseover', sync, true);
	window.addEventListener('mousedown', sync, true);
	window.addEventListener('blur', function() { setLocked(false); });
})();

var bigPicSeq = 0, bigPicCard = null, bigPicBack = false;
// 先放縮圖，高解析度圖載入後再換上
function setBigPic(card, back)
{
	bigPicCard = card; bigPicBack = !!back;
	var seq = ++bigPicSeq, full = cardImgSrc(card, "large", back);
	$("#big_pic").attr("src", cardImgSrc(card, "normal", back)).attr("alt", card[ID]);
	if(!isCardImg(full)) return;
	var pre = new Image();
	pre.onload = function() { if(seq == bigPicSeq) $("#big_pic").attr("src", full); };
	pre.src = full;
}

function onmouseShow(x, source)
{
	if(bigPicLocked) return;
	// 空白欄位：不影響目前預覽
	if(!x.alt) return;

	if(source == 'search') $('#cardinformation').css('margin', '150px 0px 0px 40px');
	else $('#cardinformation').css('margin', '150px 0px 0px 960px');

	var c = source == 'search' ? resultRow(cardById[x.alt]) : cardById[x.alt];
	// 記住預覽來源；牌組的卡顯示該張的卡圖與資料
	bigPicSource = source; bigPicZone = ""; bigPicIdx = -1;
	var m = source == 'deck' ? x.id.match(/^(cmd|main|side)_(\d+)$/) : null;
	if(m && zones[m[1]][+m[2]])
	{
		bigPicZone = m[1]; bigPicIdx = +m[2];
		c = zones[m[1]][+m[2]];
	}

	$("#cardinformation").css("visibility", "visible");
	setBigPic(c);
	showInfotable(c);
}

function infoRow(label, value)
{
	return "<tr><td class='label'>" + label + "</td><td>" + value + "</td></tr>";
}

function legalHtml(c)
{
	return FORMAT_LIST.map(function(f, i) {
		var l = legalFlag(c, i);
		return "<span class='leg leg-" + l + "'>" + f.name + " " + { "L": "可用", "B": "禁止", "N": "不可用" }[l] + "</span>";
	}).join(" ") + (isGameChanger(c) ? " <span class='gc'>Game Changer</span>" : "");
}

function showInfotable(c)
{
	var str = "";
	if(!c)
	{
		$("#infoTable").html(infoRow("卡號", "") + infoRow("卡名", "") + infoRow("種類", ""));
		return;
	}
	if(bigPicCard && bigPicCard[ID] == c[ID]) c = bigPicCard;

	var p = artRow(c), n = printsOf(c).length;
	str += infoRow("卡號", escapeHtml(printLabel(p.key)) + "　" + escapeHtml(RARITY_EN[p.rar]) + (n > 1 ? "　<span class='sub-note'>（點卡圖：共 " + n + " 個版本）</span>" : ""));
	str += infoRow("系列", escapeHtml(setLabel(p.set)));
	c[FACES].forEach(function(f, i) {
		var v = faceView(c, i);
		if(i) str += "<tr><td colspan='2' style='background:rgba(128,128,128,0.18);height:3px;padding:0;'></td></tr>";
		str += infoRow("卡名", "<b>" + escapeHtml(v.name) + "</b>" + (v.name != v.en ? "<br><small style='color:#888;font-size:13px;'>" + escapeHtml(v.en) + "</small>" : ""));
		if(v.mana) str += infoRow("費用", formatMana(v.mana) + (i ? "" : "　（" + c[CMC] + "）"));
		str += infoRow("種類", escapeHtml(v.type) + (v.pt ? "　<b>" + escapeHtml(ptText(v.pt)) + "</b>" : ""));
		if(v.text) str += "<tr><td colspan='2' style='line-height:1.5;'>" + formatText(v.text) + "</td></tr>";
	});
	if(zhNote(c)) str += "<tr><td colspan='2'><small style='color:#888;font-size:12px;'>※ " + zhNote(c) + "</small></td></tr>";
	str += infoRow("代表色", identityHtml(c[CI]));
	str += infoRow("賽制", legalHtml(c));

	var bad = isBanned(c) ? "" : illegalReason(c, zones.cmd);
	if(bad) str += infoRow("<span style='color:#c62828;margin-top:0px;'>限制</span>", escapeHtml(bad));
	if(hasBack(c)) str += "<tr><td colspan='2'><button class='small-btn' onclick='flipBigPic(this)'>看背面</button></td></tr>";

	var comment = "";
	try { comment = localStorage.getItem(c[ID] + COMMENT_SUFFIX) || ""; } catch(e) {}
	str += "<tr><td colspan='2'><textarea id='comment' placeholder='Comment' style='width: 270px; height: 40px; resize: vertical; vertical-align: middle;'>" + escapeHtml(comment) + "</textarea>" +
		"<button style='vertical-align: middle; margin-left: 6px;' onclick=\"setComment('" + c[ID] + "')\">更新</button>" +
		"<span id='commentMsg' style='font-size: 12px; color: #2e7d32; margin: 0 0 0 6px;'></span></td></tr>";

	$("#infoTable").html(str);
}

function flipBigPic(btn)
{
	if(!bigPicCard) return;
	setBigPic(bigPicCard, !bigPicBack);
	btn.textContent = bigPicBack ? "看正面" : "看背面";
}

function setComment(id)
{
	try {
		var v = $("#comment").val();
		if(v != "") localStorage.setItem(id + COMMENT_SUFFIX, v);
		else localStorage.removeItem(id + COMMENT_SUFFIX);
		$("#commentMsg").text(v != "" ? "已儲存" : "已刪除");
	} catch(e) {
		$("#commentMsg").text("Failed");
	}
}

/* ========================================================= */
/*  Popup windows                                             */
/* ========================================================= */

function showPopup(containerId)
{
	var el = document.getElementById(containerId);
	el.style.display = "block";
	window.onmousedown = function(e) {
		if(e.target == el) el.style.display = "none";
	};
}

function openWindow(x)
{
	if(x == "view")
	{
		showDeckView();
		showPopup("window-container");
	}
	else
	{
		showList();
		showPopup("window-container-list");
	}
}

function viewRow(title, arr, w, h)
{
	var s = "<div class='view-row'><span class='view-title'>" + title + " (" + arr.length + ")</span>";
	for(var i = 0; i < arr.length; i++)
	{
		s += "<img width='" + w + "px' height='" + h + "px' src='" + cardImgSrc(arr[i]) + "' alt='' title='" + escapeHtml(printLabel(deckCardId(arr[i])) + " " + fullName(arr[i])) + "'>";
	}
	return s + "</div>";
}

function showDeckView()
{
	var str = "";
	var title = $("#selectDeck").val() || "";
	if(title) str += "<div style='font-size:20px;font-weight:bold;margin-bottom:8px;'>" + escapeHtml(title) + "</div>";
	str = "<div class='sub-note'>" + escapeHtml(fmt().name) + "</div>" + str;
	if(isCmdFormat()) str += viewRow("指揮官 Commander", zones.cmd, 146, 204);
	str += viewRow("牌組 Deck", zones.main, 115, 161);
	if(zones.side.length) str += viewRow(zoneLabel("side"), zones.side, 115, 161);
	$("#deckView").html(str);
}

function listTable(title, arr)
{
	var s = "<br><b>" + title + " (" + arr.length + ")</b><br><br><table>";
	groupList(arr).forEach(function(g) {
		var c = g[0];
		s += "<tr><td style='width: 30px;'>" + g[1] + "</td><td style='width: 95px;'>" + escapeHtml(printLabel(deckCardId(c))) + "</td><td style='width: 120px;'>" + formatMana(manaCost(c)) + "</td><td>" + escapeHtml(dispName(c)) + (dispName(c) != c[NAME] ? " <small style='color:#888;font-size:12px;'>" + escapeHtml(c[NAME]) + "</small>" : "") + "</td></tr>";
	});
	return s + "</table>";
}

function showList()
{
	var str = "<button class='small-btn' onclick='copyTextList(this);'>複製文字牌表</button><table><tr><td style='vertical-align: top;'>";
	if(isCmdFormat()) str += listTable("指揮官 Commander", zones.cmd);
	str += listTable("牌組 Deck", zones.main);
	str += "</td><td style='vertical-align: top; padding-left: 60px;'>";
	if(zones.side.length) str += listTable(zoneLabel("side"), zones.side);
	str += "</td></tr></table>";
	$("#decklist").html(str);
}

function copyTextList(btn)
{
	var ta = document.createElement("textarea");
	ta.value = buildTextList(zones);
	btn.parentNode.appendChild(ta);
	ta.select();
	document.execCommand("copy");
	ta.parentNode.removeChild(ta);
	btn.textContent = "已複製";
}

/* ========================================================= */
/*  Deck code / save / load                                   */
/* ========================================================= */

function buildCode() { return buildCodeFrom(zones); }

function applyCode(text)
{
	var r = parseCode(text);
	if(r.format >= 0 && r.format != FORMAT) { setFormat(r.format); search(true); }
	if(!isCmdFormat()) { r.main = r.cmd.concat(r.main); r.cmd = []; }
	DECK_ZONES.forEach(function(z) { zones[z] = z == "cmd" ? r.cmd : r[z].sort(cmpDeck); });
	autoTarget();
	deckChanged();
	if(r.unknown.length) toast("找不到的卡: " + r.unknown.slice(0, 8).join(", ") + (r.unknown.length > 8 ? " …等 " + r.unknown.length + " 筆" : ""));
	return r;
}

function openCodeWindow()
{
	$("#textCode").val(buildCode());
	$("#deckTitle").val($("#selectDeck").val() || $("#deckTitle").val() || "Simple Deck");
	$("#deckStr").html("&emsp;");
	showPopup("window-container-code");
}

function loadFromCode()
{
	var r = applyCode($("#textCode").val());
	$("#deckStr").html(r.unknown.length ? "Deck code loaded（" + r.unknown.length + " not found）" : "Deck code loaded.");
}

function downloadDeck()
{
	var content = buildCode();
	$("#textCode").val(content);
	var blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
	var a = document.createElement('a');
	a.href = URL.createObjectURL(blob);
	a.setAttribute('download', ($("#deckTitle").val() || "deck") + ".csv");
	a.click();
}

function readSingleFile(evt)
{
	var f = evt.target.files[0];
	if(!f) { alert("Failed to load file"); return; }
	$("#deckTitle").val(f.name.replace(/\.(csv|txt)$/i, ""));
	var r = new FileReader();
	r.onload = function(e) {
		$("#textCode").val(e.target.result);
		applyCode(e.target.result);
		$("#deckStr").html("Deck file loaded.");
	};
	r.readAsText(f);
	$("#fileinput").val("");
}

function copyClipboard()
{
	var t = document.querySelector('#textCode');
	t.select();
	try {
		if(navigator.clipboard) navigator.clipboard.writeText(t.value);
		else document.execCommand('copy');
	} catch(e) { document.execCommand('copy'); }
	$("#deckStr").html("Deck code copied!");
}

function saveDeckNameList()
{
	try { localStorage.setItem(DECK_LIST_KEY, JSON.stringify(deckNamelist)); } catch(e) {}
}

function onloaddeck()
{
	try {
		deckNamelist = JSON.parse(localStorage.getItem(DECK_LIST_KEY)) || [];
	} catch(e) {
		deckNamelist = [];
	}
	updateDecklist("");
}

function updateDecklist(select)
{
	var str = "<option value=''>--Select Deck--</option>";
	for(var i = 0; i < deckNamelist.length; i++)
	{
		var n = escapeHtml(deckNamelist[i]);
		str += "<option value='" + n + "'" + (select == deckNamelist[i] ? " selected" : "") + ">" + n + "</option>";
	}
	$("#selectDeck").html(str);
}

function selectDeck()
{
	var deck = $("#selectDeck").val();
	if(!deck) { dataInit(); return; }
	var code = "";
	try { code = localStorage.getItem(DECK_KEY_PREFIX + deck) || ""; } catch(e) {}
	applyCode(code);
}

function addDecklist()
{
	var title = $.trim($("#deckTitle").val());
	if(title == "") { alert("Do not set empty string as title."); return; }

	var exists = deckNamelist.indexOf(title) != -1;
	if(exists && !confirm("Deck exist. Do you want to overwrite it?")) return;

	applyCode($("#textCode").val());
	try { localStorage.setItem(DECK_KEY_PREFIX + title, buildCode()); } catch(e) { alert("Failed to save deck."); return; }
	if(!exists) deckNamelist.push(title);
	saveDeckNameList();
	updateDecklist(title);
	$("#deckStr").html("Deck has been added.");
}

function deletedecklist()
{
	var deck = $("#selectDeck").val();
	if(!deck) return;
	if(!confirm("It will delete this deck. Are you sure?")) return;
	try { localStorage.removeItem(DECK_KEY_PREFIX + deck); } catch(e) {}
	var idx = deckNamelist.indexOf(deck);
	if(idx != -1) deckNamelist.splice(idx, 1);
	saveDeckNameList();
	updateDecklist("");
	dataInit();
}

function resetAllDecks()
{
	if(!confirm("Delete ALL saved decks? This cannot be undone.")) return;
	for(var i = 0; i < deckNamelist.length; i++)
	{
		try { localStorage.removeItem(DECK_KEY_PREFIX + deckNamelist[i]); } catch(e) {}
	}
	deckNamelist = [];
	saveDeckNameList();
	updateDecklist("");
	$("#deckStr").html("All saved decks were deleted.");
}

/* ========================================================= */
/*  Comment manager                                           */
/* ========================================================= */

function collectCurrentComments()
{
	var obj = {};
	try {
		for(var i = 0; i < localStorage.length; i++)
		{
			var k = localStorage.key(i);
			if(k && k.length > COMMENT_SUFFIX.length && k.slice(-COMMENT_SUFFIX.length) == COMMENT_SUFFIX)
			{
				obj[k.slice(0, -COMMENT_SUFFIX.length)] = localStorage.getItem(k);
			}
		}
	} catch(e) {}
	return obj;
}

function openCommentManager()
{
	$("#textCommentCode").val(JSON.stringify(collectCurrentComments(), null, 2));
	$("#commentStr").html("&emsp;");
	showPopup("window-container-comment");
}

function applyCommentText()
{
	var obj;
	try { obj = JSON.parse($("#textCommentCode").val()); } catch(e) { $("#commentStr").html("Invalid JSON."); return; }
	var n = 0;
	for(var k in obj)
	{
		if(!cardById[k]) continue;
		try {
			if(obj[k]) localStorage.setItem(k + COMMENT_SUFFIX, String(obj[k]));
			else localStorage.removeItem(k + COMMENT_SUFFIX);
			n++;
		} catch(e) {}
	}
	$("#commentStr").html(n + " comment(s) applied.");
}

function downloadCommentBlob()
{
	var content = JSON.stringify(collectCurrentComments(), null, 2);
	var blob = new Blob([content], { type: "text/plain;charset=utf-8;" });
	var a = document.createElement('a');
	a.href = URL.createObjectURL(blob);
	a.setAttribute('download', "mtg_comment.json");
	a.click();
}

function copyCommentClipboard()
{
	var t = document.querySelector('#textCommentCode');
	t.select();
	try {
		if(navigator.clipboard) navigator.clipboard.writeText(t.value);
		else document.execCommand('copy');
	} catch(e) { document.execCommand('copy'); }
	$("#commentStr").html("Comment copied!");
}

function readSingleCommentFile(evt)
{
	var f = evt.target.files[0];
	if(!f) return;
	var r = new FileReader();
	r.onload = function(e) {
		$("#textCommentCode").val(e.target.result);
		applyCommentText();
	};
	r.readAsText(f);
	$("#commentFileinput").val("");
}

function resetAllComments()
{
	if(!confirm("Delete ALL comments? This cannot be undone.")) return;
	var obj = collectCurrentComments();
	for(var k in obj)
	{
		try { localStorage.removeItem(k + COMMENT_SUFFIX); } catch(e) {}
	}
	$("#textCommentCode").val("{}");
	$("#commentStr").html("All comments were deleted.");
}

/* ========================================================= */
/*  Dark mode                                                 */
/* ========================================================= */

function updateDarkModeButton()
{
	var btn = document.getElementById('darkModeToggle');
	if(btn) btn.textContent = document.body.classList.contains('dark-mode') ? '☀ Light' : '🌙 Dark';
}

function swapImageForDarkMode(img, isDark)
{
	var src = img.getAttribute('src');
	if(!src || src.indexOf("img/") != 0) return;
	var pairs = [["empty.jpg", "empty_black.jpg"], ["cancel_icon.png", "cancel_icon_black.png"], ["larrow.png", "larrow_black.png"], ["rarrow.png", "rarrow_black.png"]];
	for(var i = 0; i < pairs.length; i++)
	{
		if(isDark && src == "img/" + pairs[i][0]) { img.setAttribute('src', "img/" + pairs[i][1]); return; }
		if(!isDark && src == "img/" + pairs[i][1]) { img.setAttribute('src', "img/" + pairs[i][0]); return; }
	}
}

function applyDarkModeImages()
{
	var isDark = document.body.classList.contains('dark-mode');
	var imgs = document.getElementsByTagName('img');
	for(var i = 0; i < imgs.length; i++) swapImageForDarkMode(imgs[i], isDark);
}

function toggleDarkMode()
{
	document.body.classList.toggle('dark-mode');
	var isDark = document.body.classList.contains('dark-mode');
	try { localStorage.setItem(DARK_KEY, isDark ? '1' : '0'); } catch(e) {}
	updateDarkModeButton();
	updateChartsTheme();
	applyDarkModeImages();
}

/* ========================================================= */
/*  About                                                     */
/* ========================================================= */

function showVersion()
{
	var str = "";
	str += "MTG Deck Builder\n";
	str += "(based on WIXOSS_deckeditor by ZZZ)\n";
	str += "\n";
	str += "20261231 v1.01\n";
	str += "1.未發售的卡、系列、版本不列出，到發售日自動出現\n";
	str += "\n";
	str += "20261231 v1.00\n";
	str += "1.First release.\n";
	str += "2.收錄 " + cardData.length + " 張實體卡、" + SET_LIST.length + " 個系列；資料日期 " + DATA_DATE + "\n";
	str += "3.賽制切換：Standard／Commander（代表色、拍檔、背景、Rulebreaker 都會檢查）\n";
	str += "4.中文／英文切換；中文為官方印刷文字，沒有的顯示英文\n";
	str += "5.加卡只擋張數與指揮官；禁止卡、卡池、代表色只提示不阻擋\n";
	str += "6.search/index.html：手機版卡片搜尋＋組牌（可安裝成 App），牌組與本頁共用\n";
	str += "\n";
	str += "卡片資料・卡圖: Scryfall（Scryfall 不代表認可本站）\n";
	str += DISCLAIMER + "\n";

	alert(str);
}

/* ========================================================= */
/*  版本切換（同一張卡的不同系列／再錄／異圖）: PRINTS           */
/* ========================================================= */
/* 牌組列是 cardData 的複本：ART 欄記版本代號 (例: VOW-139)。
 * 存檔／Deck Code 寫版本代號，註解以原卡號存取。 */
function cardArts(card)
{
	return printsOf(card).map(function(a) {
		srcCard[artUrl(a, "normal")] = card;
		return {key: a.key, set: a.set, src: artUrl(a, "normal")};
	}).reverse();	// 新的版本在前
}

// 預覽大圖：記住預覽來自哪裡（牌組的話點大圖＝替換那一張）
var bigPicSource = "", bigPicZone = "", bigPicIdx = -1;

function onBigPicClick(x)
{
	if(!x || !x.alt) return;
	var c = cardById[x.alt];
	if(!c) return;
	if(bigPicSource == "deck" && bigPicZone)
	{
		var arr = zoneArr(bigPicZone);
		if(arr[bigPicIdx] && arr[bigPicIdx][ID] == c[ID]) { openArtPicker(c, {zone: bigPicZone, index: bigPicIdx}); return; }
	}
	if(cardArts(c).length <= 1) { addDeck(x); return; }
	openArtPicker(c, null);
}

function deckCopies(card)
{
	var out = [];
	DECK_ZONES.forEach(function(z) {
		zoneArr(z).forEach(function(r, i) { if(r[ID] == card[ID]) out.push({zone: z, index: i}); });
	});
	return out;
}

function zoneArr(z) { return zones[z]; }
function deckTotal() { return DECK_ZONES.reduce(function(n, z) { return n + zones[z].length; }, 0); }

function artPickerTouch() { return !!(window.matchMedia && window.matchMedia('(hover: none)').matches); }

function openArtPicker(card, replace)
{
	closeArtPicker();
	var arts = cardArts(card);
	var copies = replace ? [] : deckCopies(card);
	var pmode = "add", target = 0;
	var current = replace ? deckCardId(zoneArr(replace.zone)[replace.index]) : defaultPrint(card).key;
	var touch = artPickerTouch();
	var ov = document.createElement("div");
	ov.id = "artPicker";
	ov.setAttribute("style", "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.9);display:flex;flex-direction:column;align-items:center;padding:16px;box-sizing:border-box;");
	var html = '<div style="width:100%;max-width:1100px;display:flex;align-items:center;gap:12px;color:#fff;margin-bottom:10px;">' +
		'<b style="font-size:18px;flex:1;">' + escapeHtml(fullName(card)) + '　共 ' + arts.length + ' 個版本' + (replace ? '　<span style="color:#f0c040;">［替換卡圖］</span>' : '') + '</b>' +
		'<span id="artPickerMsg" style="color:#9f9;font-size:14px;"></span>' +
		'<button type="button" id="artPickerClose" style="font-size:16px;padding:4px 14px;cursor:pointer;">✕</button></div>' +
		'<div style="color:#ddd;font-size:13px;width:100%;max-width:1100px;margin-bottom:8px;">' +
		(replace ? '點選卡圖即替換牌組裡的這一張（只換這一張）。' : '點選卡圖即以該卡圖加入牌組（存檔記錄該版本的卡號）。' + (copies.length ? '牌組已有這張卡，可切換成「替換」。' : '')) +
		'點背景或按 Esc 關閉。</div>' +
		(copies.length ? '<div id="artPickerMode" style="width:100%;max-width:1100px;color:#fff;font-size:14px;margin-bottom:8px;display:flex;flex-wrap:wrap;align-items:center;gap:8px;"></div>' : '') +
		'<div id="artPickerGrid" style="width:100%;max-width:1100px;flex:1;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(' + (touch ? 110 : 160) + 'px,1fr));gap:10px;align-content:start;">';
	arts.forEach(function(a) {
		html += '<div class="artPickerItem" data-art="' + escapeHtml(a.key) + '" style="cursor:pointer;background:#222;border-radius:8px;padding:6px;text-align:center;' + (a.key == current ? 'outline:3px solid #f0c040;' : '') + '">' +
			'<img loading="lazy" src="' + escapeHtml(a.src) + '" alt="" style="width:100%;border-radius:6px;display:block;" onerror="this.style.opacity=.3">' +
			'<div style="color:#fff;font-size:13px;margin-top:4px;">' + escapeHtml(printLabel(a.key)) + (a.key == current ? '（目前）' : '') + '<br><span style="font-size:11px;color:#aaa;margin:0;">' + escapeHtml(setByCode[a.set] ? setByCode[a.set][1] : a.set) + '</span></div></div>';
	});
	html += '</div><img id="artPickerZoom" alt="" style="position:fixed;display:none;pointer-events:none;z-index:10000;width:400px;max-width:45vw;max-height:90vh;object-fit:contain;border-radius:14px;box-shadow:0 6px 30px rgba(0,0,0,.8);background:#111;">';
	ov.innerHTML = html;
	document.body.appendChild(ov);

	var modeBar = document.getElementById("artPickerMode");
	function renderMode()
	{
		if(!modeBar) return;
		var btn = function(m, label) { return '<button type="button" data-pmode="' + m + '" style="padding:5px 12px;border-radius:999px;cursor:pointer;border:1px solid #f0c040;' + (pmode == m ? 'background:#f0c040;color:#000;font-weight:bold;' : 'background:transparent;color:#f0c040;') + '">' + label + '</button>'; };
		var h = btn("add", "加入一張") + btn("rep", "替換牌組裡的一張（" + copies.length + " 張）");
		if(pmode == "rep")
		{
			h += '<span style="margin-left:6px;color:#ddd;">要換哪一張：</span>';
			copies.forEach(function(cp, n) {
				var row = zoneArr(cp.zone)[cp.index];
				h += '<span data-copy="' + n + '" style="cursor:pointer;display:inline-flex;flex-direction:column;align-items:center;font-size:11px;color:#fff;padding:2px;border-radius:6px;' + (n == target ? 'outline:3px solid #f0c040;' : 'outline:1px solid #555;') + '">' +
					'<img src="' + escapeHtml(cardImgSrc(row)) + '" alt="" style="height:64px;border-radius:4px;">' + escapeHtml(deckCardId(row)) + '</span>';
			});
		}
		modeBar.innerHTML = h;
	}
	renderMode();

	var zoom = document.getElementById("artPickerZoom");
	function placeZoom(e)
	{
		var w = zoom.offsetWidth || 400, h = zoom.offsetHeight || 560, gap = 24;
		var x = e.clientX + gap, y = e.clientY - h / 2;
		if(x + w > window.innerWidth - 8) x = e.clientX - gap - w;
		if(x < 8) x = 8;
		y = Math.max(8, Math.min(y, window.innerHeight - h - 8));
		zoom.style.left = x + "px"; zoom.style.top = y + "px";
	}
	ov.addEventListener("mouseover", function(e) {
		if(touch) return;
		var item = e.target.closest ? e.target.closest(".artPickerItem") : null;
		if(!item) { zoom.style.display = "none"; return; }
		var src = item.querySelector("img").getAttribute("src");
		if(zoom.getAttribute("src") != src) zoom.setAttribute("src", src);
		zoom.style.display = "block";
		placeZoom(e);
	});
	ov.addEventListener("mousemove", function(e) { if(zoom.style.display == "block") placeZoom(e); });
	ov.addEventListener("mouseleave", function() { zoom.style.display = "none"; });

	ov.addEventListener("click", function(e) {
		if(e.target === ov || e.target.id == "artPickerClose") { closeArtPicker(); return; }
		var pm = e.target.closest ? e.target.closest("[data-pmode]") : null;
		if(pm) { pmode = pm.getAttribute("data-pmode"); renderMode(); return; }
		var cpEl = e.target.closest ? e.target.closest("[data-copy]") : null;
		if(cpEl) { target = +cpEl.getAttribute("data-copy"); renderMode(); return; }
		var item = e.target.closest ? e.target.closest(".artPickerItem") : null;
		if(!item) return;
		var key = item.getAttribute("data-art");
		var msg = document.getElementById("artPickerMsg");
		if(replace)
		{
			zoneArr(replace.zone)[replace.index] = withArt(card, key);
			showAlldeck();
			closeArtPicker();
			return;
		}
		if(pmode == "rep" && copies[target])
		{
			zoneArr(copies[target].zone)[copies[target].index] = withArt(card, key);
			showAlldeck();
			copies = deckCopies(card);
			if(target >= copies.length) target = 0;
			renderMode();
			if(msg) msg.textContent = "已替換成：" + key;
			return;
		}
		var before = deckTotal();
		pendingArtKey = key;
		try { addDeck({alt: card[ID]}, targetZone()); } finally { pendingArtKey = null; }
		if(deckTotal() > before)
		{
			if(msg) msg.textContent = "已加入：" + key;
			if(!modeBar) { closeArtPicker(); openArtPicker(card, null); var m2 = document.getElementById("artPickerMsg"); if(m2) m2.textContent = "已加入：" + key; }
			else { copies = deckCopies(card); renderMode(); }
		}
		else if(copies.length)
		{
			pmode = "rep"; renderMode();
			if(msg) msg.textContent = "無法再加入，已切換成「替換」：選要換的那張，再點卡圖";
		}
	});
	document.addEventListener("keydown", artPickerKey);
}

var pendingArtKey = null;

function artPickerKey(e) { if(e.key == "Escape") closeArtPicker(); }

function closeArtPicker()
{
	var ov = document.getElementById("artPicker");
	if(ov) ov.parentNode.removeChild(ov);
	document.removeEventListener("keydown", artPickerKey);
}
