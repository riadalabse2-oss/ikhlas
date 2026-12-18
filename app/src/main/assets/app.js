const DB_NAME = "IkhlasERPDB";
const DB_VER = 1;
let db;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = (e) => {
      const d = e.target.result;
      if (!d.objectStoreNames.contains("projects")) d.createObjectStore("projects", { keyPath: "id", autoIncrement: true });
      if (!d.objectStoreNames.contains("inventory")) d.createObjectStore("inventory", { keyPath: "id", autoIncrement: true });
      if (!d.objectStoreNames.contains("settings")) d.createObjectStore("settings", { keyPath: "key" });
    };
    req.onsuccess = (e) => { db = e.target.result; resolve(db); };
    req.onerror = (e) => reject(e.target.error);
  });
}

function tx(store, mode = "readonly") {
  return db.transaction(store, mode).objectStore(store);
}

function getAll(store) {
  return new Promise((res) => { const r = tx(store).getAll(); r.onsuccess = () => res(r.result || []); });
}

function putItem(store, item) {
  return new Promise((res) => { const r = tx(store, "readwrite").put(item); r.onsuccess = () => res(r.result); });
}

function deleteItem(store, id) {
  return new Promise((res) => { const r = tx(store, "readwrite").delete(id); r.onsuccess = () => res(); });
}

async function getSettings() {
  const rows = await getAll("settings");
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    name: map.name || "معامل الإخلاص للألمنيوم والحديد",
    phone: map.phone || "",
    currency: map.currency || "ر.ي"
  };
}

async function renderAll() {
  const settings = await getSettings();
  const projects = await getAll("projects");
  const inventory = await getAll("inventory");

  document.getElementById("ws-name").textContent = settings.name;
  document.getElementById("s-name").value = settings.name;
  document.getElementById("s-phone").value = settings.phone;
  document.getElementById("s-currency").value = settings.currency;

  let sales = 0, paid = 0, cost = 0;
  const pBody = document.getElementById("projects-tbody");
  const rBody = document.getElementById("reports-tbody");
  pBody.innerHTML = "";
  rBody.innerHTML = "";

  projects.sort((a, b) => b.id - a.id).forEach((p) => {
    const due = (Number(p.total) - Number(p.paid)).toFixed(2);
    const profit = (Number(p.total) - Number(p.cost)).toFixed(2);
    sales += Number(p.total);
    paid += Number(p.paid);
    cost += Number(p.cost);

    pBody.innerHTML += `<tr>
      <td>${p.id}</td><td>${p.title}</td><td>${p.customer}</td>
      <td>${p.total}</td><td>${p.paid}</td><td>${due}</td>
      <td><button class="btn-danger" onclick="delProject(${p.id})">حذف</button></td>
    </tr>`;

    rBody.innerHTML += `<tr>
      <td>${p.title}</td><td>${p.customer}</td><td>${p.total}</td>
      <td>${p.paid}</td><td>${p.cost}</td><td>${p.waste || 0}%</td><td><b>${profit}</b></td>
    </tr>`;
  });

  document.getElementById("stat-sales").textContent = `${sales.toFixed(2)} ${settings.currency}`;
  document.getElementById("stat-paid").textContent = `${paid.toFixed(2)} ${settings.currency}`;
  document.getElementById("stat-due").textContent = `${(sales - paid).toFixed(2)} ${settings.currency}`;
  document.getElementById("stat-profit").textContent = `${(sales - cost).toFixed(2)} ${settings.currency}`;

  const iBody = document.getElementById("inventory-tbody");
  iBody.innerHTML = "";
  const lowItems = [];
  inventory.forEach((it) => {
    const low = Number(it.qty) <= Number(it.min);
    if (low) lowItems.push(it.name);
    iBody.innerHTML += `<tr>
      <td>${it.name}</td><td>${it.qty}</td><td>${it.min}</td><td>${it.unit}</td>
      <td>${low ? "⚠️ منخفض" : "متوفر"}</td>
      <td><button class="btn-danger" onclick="delInv(${it.id})">حذف</button></td>
    </tr>`;
  });

  const alertBox = document.getElementById("low-stock-alert");
  if (lowItems.length) {
    alertBox.textContent = "تنبيه: أصناف قاربت على النفاد — " + lowItems.join("، ");
    alertBox.classList.remove("hidden");
  } else {
    alertBox.classList.add("hidden");
  }
}

window.delProject = async (id) => { await deleteItem("projects", id); renderAll(); };
window.delInv = async (id) => { await deleteItem("inventory", id); renderAll(); };

document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab, .panel").forEach((el) => el.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
  });
});

document.getElementById("project-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  await putItem("projects", {
    title: document.getElementById("p-title").value.trim(),
    customer: document.getElementById("p-customer").value.trim(),
    phone: document.getElementById("p-phone").value.trim(),
    total: Number(document.getElementById("p-total").value || 0),
    paid: Number(document.getElementById("p-paid").value || 0),
    cost: Number(document.getElementById("p-cost").value || 0),
    waste: Number(document.getElementById("p-waste").value || 0),
    createdAt: new Date().toISOString()
  });
  e.target.reset();
  renderAll();
});

document.getElementById("inventory-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  await putItem("inventory", {
    name: document.getElementById("i-name").value.trim(),
    qty: Number(document.getElementById("i-qty").value || 0),
    min: Number(document.getElementById("i-min").value || 0),
    unit: document.getElementById("i-unit").value.trim() || "حبة"
  });
  e.target.reset();
  renderAll();
});

document.getElementById("settings-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  await putItem("settings", { key: "name", value: document.getElementById("s-name").value.trim() });
  await putItem("settings", { key: "phone", value: document.getElementById("s-phone").value.trim() });
  await putItem("settings", { key: "currency", value: document.getElementById("s-currency").value.trim() });
  alert("تم حفظ الإعدادات");
  renderAll();
});

document.getElementById("btn-export").addEventListener("click", async () => {
  const data = {
    projects: await getAll("projects"),
    inventory: await getAll("inventory"),
    settings: await getAll("settings"),
    exportedAt: new Date().toISOString()
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "ikhlas_erp_backup.json";
  a.click();
});

document.getElementById("file-import").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const text = await file.text();
  const data = JSON.parse(text);
  if (Array.isArray(data.projects)) for (const p of data.projects) await putItem("projects", p);
  if (Array.isArray(data.inventory)) for (const i of data.inventory) await putItem("inventory", i);
  if (Array.isArray(data.settings)) for (const s of data.settings) await putItem("settings", s);
  alert("تمت استعادة البيانات بنجاح");
  renderAll();
});

openDB().then(renderAll);
