(function () {
  const KEYS = { calc: "ikhlas_calc_v1", pay: "ikhlas_pay_v1", q: "ikhlas_q_v1", ep: "ikhlas_ep_v1" };
  const uuid = () => (crypto && crypto.randomUUID) ? crypto.randomUUID() : "id-" + Date.now() + "-" + Math.random().toString(16).slice(2);
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k) || "[]"); } catch (_) { return []; } };
  const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const online = () => navigator.onLine !== false;
  function queueAdd(entity, payload) {
    const q = read(KEYS.q);
    q.push({ id: uuid(), entity, payload, at: new Date().toISOString(), status: "pending" });
    write(KEYS.q, q);
    renderStatus();
  }
  function renderStatus() {
    const el = document.getElementById("ikhlas-sync-badge");
    const n = read(KEYS.q).filter(x => x.status === "pending").length;
    if (el) el.textContent = (online() ? "أونلاين" : "أوفلاين") + " | معلّق: " + n;
  }
  function printDoc(title, body) {
    const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>body{font-family:sans-serif;direction:rtl;padding:20px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #888;padding:6px;text-align:right}</style></head><body><h2>${title}</h2>${body}</body></html>`;
    if (window.AndroidBridge && window.AndroidBridge.printHtml) window.AndroidBridge.printHtml(html, title);
    else { const w = window.open("", "_blank"); if (w) { w.document.write(html); w.document.close(); w.print(); } }
  }
  function calcWaste() {
    const v = (id) => document.getElementById(id)?.value || 0;
    const len = +v("m-len"), wid = +v("m-wid"), r = +v("m-right"), l = +v("m-left");
    const doors = parseInt(v("m-doors"), 10) || 0, qty = Math.max(1, parseInt(v("m-qty"), 10) || 1);
    const bar = Math.max(100, +v("m-bar") || 600);
    const arch = v("m-shape") === "arched" ? wid * 0.25 : 0;
    const need = ((len + wid) * 2 + l + r + arch + doors * 210) * qty;
    const bars = Math.ceil(need / bar), waste = Math.max(0, bars * bar - need);
    const pct = (bars * bar) ? ((waste / (bars * bar)) * 100).toFixed(1) : "0.0";
    const s = document.getElementById("m-summary");
    if (s) s.innerHTML = `المطلوب: <b>${need.toFixed(1)}</b> | الأعواد: <b>${bars}</b> | الهالك: <b>${waste.toFixed(1)} (${pct}%)</b>`;
    return { need, bars, waste, pct };
  }
  function initUI() {
    const nav = document.querySelector("nav, .tabs, .tab-bar") || document.body;
    const bar = document.createElement("div");
    bar.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;margin:8px 0;padding:8px;border:1px solid #ccc;border-radius:8px";
    bar.innerHTML = `<span id="ikhlas-sync-badge">...</span><button id="ix-sync">مزامنة</button><button id="ix-ep">رابط</button><button data-tab="tab-calc">المقاسات</button><button data-tab="tab-payroll">الرواتب</button>`;
    nav.prepend(bar);
    const cSec = document.createElement("section"); cSec.id = "tab-calc"; cSec.className = "panel"; cSec.style.display = "none";
    cSec.innerHTML = `<h3>المقاسات والهالك</h3><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px"><input id="m-client" placeholder="العميل"><input id="m-qty" type="number" value="1" placeholder="العدد"><input id="m-len" type="number" placeholder="الطول"><input id="m-wid" type="number" placeholder="العرض"><input id="m-right" type="number" placeholder="جالسة يمين"><input id="m-left" type="number" placeholder="جالسة يسار"><input id="m-doors" type="number" value="0" placeholder="الأبواب"><input id="m-bar" type="number" value="600" placeholder="طول العود"><select id="m-shape"><option value="square">مربع</option><option value="arched">مقوس</option></select><select id="m-open"><option value="sliding">سحاب</option><option value="hinged">درفات</option></select><input id="m-alu" placeholder="الألمنيوم"><input id="m-glass" placeholder="الزجاج"><input id="m-handle" placeholder="المقابض"><input id="m-lock" placeholder="الأقفال"></div><p id="m-summary"></p><button id="m-save">حفظ</button><button id="m-print">PDF عميل</button><div id="m-list"></div>`;
    const mBtn=document.createElement("button");mBtn.className="tab";mBtn.dataset.tab="tab-manager";mBtn.textContent="\u0627\u0644\u0645\u062f\u064a\u0631";nav.appendChild(mBtn);const mSec=document.createElement("section");mSec.id="tab-manager";mSec.className="panel";mSec.style.display="none";mSec.innerHTML="<h3>\u0644\u0648\u062d\u0629 \u0627\u0644\u0645\u062f\u064a\u0631</h3><p>\u0625\u062f\u0627\u0631\u0629 \u0627\u0644\u0635\u0644\u0627\u062d\u064a\u0627\u062a \u0648\u0627\u0644\u0645\u0644\u062e\u0635\u0627\u062a.</p>";document.body.appendChild(mSec);const pSec = document.createElement("section"); pSec.id = "tab-payroll"; pSec.className = "panel"; pSec.style.display = "none";
    pSec.innerHTML = `<h3>الرواتب</h3><div style="display:grid;grid-template-columns:1fr 1fr;gap:6px"><input id="p-name" placeholder="الموظف"><input id="p-base" type="number" placeholder="الأساسي"><input id="p-w" type="number" value="0" placeholder="السحب"><input id="p-c" type="number" value="0" placeholder="ما له"><input id="p-d" type="number" value="0" placeholder="ما عليه"></div><button id="p-save">حفظ</button><button id="p-print">PDF راتب</button><div id="p-list"></div>`;
    document.body.append(cSec, pSec);
    document.querySelectorAll("[data-tab]").forEach(b => b.addEventListener("click", () => {
      document.querySelectorAll("section.panel").forEach(s => s.style.display = "none");
      ((document.getElementById(b.dataset.tab)||document.getElementById("tab-"+b.dataset.tab))||document.getElementById("tab-"+b.dataset.tab)).style.display = "block";
    }));
    ["m-len","m-wid","m-right","m-left","m-doors","m-qty","m-shape","m-bar"].forEach(id => document.getElementById(id).addEventListener("input", calcWaste));
    calcWaste();
    document.getElementById("m-save").onclick = () => {
      const calc = calcWaste();
      const rec = { uuid: uuid(), client: document.getElementById("m-client").value || "عميل", shape: document.getElementById("m-shape").value, open: document.getElementById("m-open").value, alu: document.getElementById("m-alu").value, glass: document.getElementById("m-glass").value, handle: document.getElementById("m-handle").value, lock: document.getElementById("m-lock").value, calc };
      const list = read(KEYS.calc); list.unshift(rec); write(KEYS.calc, list); queueAdd("calc", rec); renderLists();
    };
    document.getElementById("m-print").onclick = () => {
      const r = read(KEYS.calc)[0]; if (!r) return alert("احفظ أولاً.");
      printDoc("فاتورة عميل", `<p>${r.client} | ${r.shape} | ${r.open}</p><table><tr><th>ألمنيوم</th><td>${r.alu||"-"}</td><th>زجاج</th><td>${r.glass||"-"}</td></tr><tr><th>مقابض</th><td>${r.handle||"-"}</td><th>أقفال</th><td>${r.lock||"-"}</td></tr><tr><th>المطلوب</th><td>${r.calc.need}</td><th>الهالك</th><td>${r.calc.pct}%</td></tr></table>`);
    };
    document.getElementById("p-save").onclick = () => {
      const base = +document.getElementById("p-base").value || 0, w = +document.getElementById("p-w").value || 0, c = +document.getElementById("p-c").value || 0, d = +document.getElementById("p-d").value || 0;
      const rec = { uuid: uuid(), name: document.getElementById("p-name").value || "موظف", base, w, c, d, net: (base + c) - (w + d) };
      const list = read(KEYS.pay); list.unshift(rec); write(KEYS.pay, list); queueAdd("payroll", rec); renderLists();
    };
    document.getElementById("p-print").onclick = () => {
      const r = read(KEYS.pay)[0]; if (!r) return alert("احفظ أولاً.");
      printDoc("كشف راتب", `<p>${r.name}</p><table><tr><th>الأساسي</th><td>${r.base}</td><th>السحب</th><td>${r.w}</td></tr><tr><th>له</th><td>${r.c}</td><th>عليه</th><td>${r.d}</td></tr><tr><th>الباقي</th><td colspan="3"><b>${r.net}</b></td></tr></table>`);
    };
    document.getElementById("ix-ep").onclick = () => { const x = prompt("رابط API:", localStorage.getItem(KEYS.ep) || ""); if (x !== null) localStorage.setItem(KEYS.ep, x.trim()); };
    document.getElementById("ix-sync").onclick = async () => {
      const ep = (localStorage.getItem(KEYS.ep) || "").trim(), q = read(KEYS.q), p = q.filter(i => i.status === "pending");
      if (!online()) return alert("أوفلاين."); if (!ep) return alert("ضع الرابط أولاً."); if (!p.length) return alert("لا يوجد معلّق.");
      try { const res = await fetch(ep, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: p }) }); if (!res.ok) throw new Error(res.status); q.forEach(i => i.status = "synced"); write(KEYS.q, q); renderStatus(); alert("تمت المزامنة."); } catch (e) { alert("فشل: " + e.message); }
    };
    window.addEventListener("online", renderStatus); window.addEventListener("offline", renderStatus);
    renderStatus(); renderLists();
  }
  function renderLists() {
    const m = document.getElementById("m-list"), p = document.getElementById("p-list");
    if (m) m.innerHTML = read(KEYS.calc).slice(0, 8).map(r => `<div>• ${r.client} — هالك ${r.calc.pct}%</div>`).join("");
    if (p) p.innerHTML = read(KEYS.pay).slice(0, 8).map(r => `<div>• ${r.name} — سحب ${r.w} | له ${r.c} | عليه ${r.d} | الباقي <b>${r.net}</b></div>`).join("");
  }
  (document.readyState === "loading") ? document.addEventListener("DOMContentLoaded", initUI) : initUI();
})();
