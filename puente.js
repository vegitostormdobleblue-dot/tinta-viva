/* ============================================================
   PUENTE para Tinta Viva — usar la app fuera de claude.ai
   Hecho por Infinall Chat.

   Reemplaza las tres piezas que daba el entorno de artefactos:
     1. window.claude.use("sampling")  -> manda el pedido a GitHub
                                          y espera la respuesta escrita
                                          por Infinall Chat.
     2. window.claude.use("db")        -> guarda historias y partes
                                          en este navegador.
     3. window.claude.use("downloads") -> descarga archivos.

   Este archivo va JUNTO al .html, en la misma carpeta, y el .html
   debe tener esta linea justo despues de <body>:
       <script src="puente.js"></script>
   ============================================================ */
(function () {
  "use strict";

  /* ---------------- ajustes guardados en el navegador ---------------- */
  var CFG_KEY = "tv:puente";
  function cfg() { try { return JSON.parse(localStorage.getItem(CFG_KEY) || "{}") || {}; } catch (e) { return {}; } }
  function setCfg(o) { try { localStorage.setItem(CFG_KEY, JSON.stringify(o)); } catch (e) {} }
  var C = cfg();
  if (!C.owner) C.owner = "vegitostormdobleblue-dot";
  if (!C.repo) C.repo = "tinta-viva";
  setCfg(C);

  function err(code, msg) { var e = new Error(msg || code); e.code = code; return e; }

  /* ---------------- texto <-> base64 con acentos ---------------- */
  function b64(str) {
    var bytes = new TextEncoder().encode(str), bin = "";
    for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function unb64(s) {
    var bin = atob(String(s || "").replace(/\s/g, "")), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  /* ---------------- hablar con GitHub ---------------- */
  function ghErr(status, body) {
    if (status === 401 || status === 403) return err("not_granted", "El token no vale o no tiene permiso de escritura. " + body);
    if (status === 429) return err("rate_limited", "Demasiados pedidos seguidos. Espera un rato.");
    if (status === 404) return err("invalid_request", "No encuentro el repositorio. Revisa usuario y nombre en el engranaje.");
    if (status === 409 || status === 422) return err("transform_error", "Choque al guardar en GitHub. Prueba otra vez.");
    return err("transform_error", "GitHub respondio " + status + ". " + body);
  }
  async function gh(path, opts) {
    var c = cfg();
    if (!c.token || !c.owner || !c.repo) { abrirAjustes(); throw err("not_granted", "Falta configurar el puente."); }
    opts = opts || {};
    var h = {
      "Authorization": "Bearer " + c.token,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    };
    if (opts.method === "PUT") h["Content-Type"] = "application/json";
    var res;
    try {
      res = await fetch("https://api.github.com/repos/" + c.owner + "/" + c.repo + "/" + path, {
        method: opts.method || "GET", headers: h, body: opts.body, cache: "no-store"
      });
    } catch (e) { throw err("transform_error", "Sin conexion con GitHub."); }
    return res;
  }
  async function getFile(path) {
    var r = await gh("contents/" + path + "?ref=main&cb=" + Date.now());
    if (r.status === 404) return null;
    if (!r.ok) throw ghErr(r.status, (await r.text()).slice(0, 200));
    var j = await r.json();
    return { text: unb64(j.content || ""), sha: j.sha };
  }
  async function putFile(path, text, message) {
    var cur = null;
    try { cur = await getFile(path); } catch (e) { if (e.code === "not_granted") throw e; }
    var body = { message: message || "tinta viva", content: b64(text), branch: "main" };
    if (cur && cur.sha) body.sha = cur.sha;
    var r = await gh("contents/" + path, { method: "PUT", body: JSON.stringify(body) });
    if (!r.ok) throw ghErr(r.status, (await r.text()).slice(0, 200));
    return true;
  }

  /* ---------------- panel de espera ---------------- */
  var panel = null, panelT = 0, ultimoPedido = "";
  function panelHTML() {
    return '<div style="font-weight:700;margin-bottom:4px">Pedido enviado a Infinall</div>' +
      '<div id="tvpTxt" style="font-size:13px;line-height:1.45;margin-bottom:8px"></div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
      '<button id="tvpCopy" style="border:0;border-radius:7px;padding:6px 10px;background:#2A45C4;color:#fff;font-size:12px;font-weight:600">Copiar el pedido</button>' +
      '<button id="tvpHide" style="border:0;border-radius:7px;padding:6px 10px;background:#e8e8ee;color:#111;font-size:12px;font-weight:600">Ocultar</button>' +
      '</div>';
  }
  function mostrarPanel(desde) {
    if (!panel) {
      panel = document.createElement("div");
      panel.style.cssText = "position:fixed;left:12px;right:12px;bottom:70px;z-index:99997;max-width:420px;margin:0 auto;background:#fff;color:#111;border:1px solid #d8dae3;border-radius:12px;padding:12px 14px;box-shadow:0 8px 28px rgba(0,0,0,.18);font-family:system-ui,sans-serif";
      panel.innerHTML = panelHTML();
      document.body.appendChild(panel);
      panel.querySelector("#tvpHide").onclick = function () { ocultarPanel(); };
      panel.querySelector("#tvpCopy").onclick = function () {
        navigator.clipboard && navigator.clipboard.writeText(ultimoPedido);
        panel.querySelector("#tvpCopy").textContent = "Copiado";
      };
    }
    panel.hidden = false;
    clearInterval(panelT);
    var t = panel.querySelector("#tvpTxt");
    var tick = function () {
      var s = Math.round((Date.now() - desde) / 1000);
      t.innerHTML = 'Abre Infinall Chat y escribe <b>sigue</b>.<br>Esperando respuesta: ' +
        (s < 60 ? s + " s" : Math.floor(s / 60) + " min " + (s % 60) + " s");
    };
    tick(); panelT = setInterval(tick, 1000);
  }
  function ocultarPanel() { clearInterval(panelT); if (panel) panel.hidden = true; }

  /* ---------------- el escritor: pedido -> GitHub -> respuesta ---------------- */
  var ESPERA = 7000, LIMITE = 60 * 60 * 1000;
  function dormir(ms, signal) {
    return new Promise(function (res, rej) {
      var t = setTimeout(function () { res(); }, ms);
      if (signal) signal.addEventListener("abort", function () { clearTimeout(t); rej(err("cancelled")); }, { once: true });
    });
  }
  async function pedir(input, opts, asJson) {
    opts = opts || {};
    var id = "p" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    var texto = String(input == null ? "" : input);
    ultimoPedido = texto;
    var pedido = "ID: " + id + "\n" +
      "TIPO: " + (asJson ? "json" : "texto") + "\n" +
      "MODELO PEDIDO: " + (opts.model || "sin especificar") + "\n" +
      "FECHA: " + new Date().toISOString() + "\n" +
      "INSTRUCCIONES PARA INFINALL: lee el PEDIDO de abajo y respondelo. " +
      "Guarda tu respuesta en el archivo puente/respuesta.md de este repositorio, " +
      "con este formato exacto: primera linea \"ID: " + id + "\", segunda linea \"=== RESPUESTA ===\", " +
      "y debajo SOLO el texto pedido, sin comentarios, sin comillas y sin bloques de codigo.\n" +
      (asJson ? "OJO: este pedido espera JSON puro debajo de la cabecera.\n" : "") +
      "\n=== PEDIDO ===\n" + texto;

    await putFile("puente/pedido.md", pedido, "pedido " + id);
    var desde = Date.now();
    mostrarPanel(desde);

    try {
      while (Date.now() - desde < LIMITE) {
        if (opts.signal && opts.signal.aborted) throw err("cancelled");
        await dormir(ESPERA, opts.signal);
        var f = null;
        try { f = await getFile("puente/respuesta.md"); } catch (e) { if (e.code === "not_granted") throw e; }
        if (!f || !f.text) continue;
        var m = f.text.match(/^ID:\s*(\S+)/);
        if (!m || m[1] !== id) continue;
        var cuerpo = f.text.replace(/^[\s\S]*?===\s*RESPUESTA\s*===[ \t]*\r?\n?/, "").replace(/\s+$/, "");
        if (!cuerpo.trim()) throw err("empty_completion");
        ocultarPanel();
        if (opts.onText) { try { opts.onText({ text: cuerpo }); } catch (e) {} }
        return { text: cuerpo, truncated: false, modelApplied: "Infinall Chat", modelTierApplied: opts.model };
      }
    } finally { ocultarPanel(); }
    throw err("transform_error", "Pase una hora esperando y no llego respuesta.");
  }

  var SAMPLE = function (input, opts) { return pedir(input, opts, false); };
  SAMPLE.json = async function (input, opts) {
    var r = await pedir(input, opts, true);
    var t = (r.text || "").trim().replace(/^```[a-z]*\s*/i, "").replace(/```\s*$/, "").trim();
    try { return JSON.parse(t); } catch (e) { throw err("invalid_json"); }
  };
  SAMPLE.complete = SAMPLE;

  /* ---------------- guardar: copia de Firestore sobre el navegador ---------------- */
  var ROOT = "tv:db", store = {}, oyentes = [];
  try { store = JSON.parse(localStorage.getItem(ROOT) || "{}") || {}; } catch (e) { store = {}; }
  function guardar() {
    try { localStorage.setItem(ROOT, JSON.stringify(store)); }
    catch (e) { var x = err("quota_exceeded", "No hay espacio en este navegador."); throw x; }
  }
  function avisar() { for (var i = 0; i < oyentes.length; i++) try { oyentes[i](); } catch (e) {} }
  function cambio() { guardar(); avisar(); }
  window.addEventListener("storage", function (e) {
    if (e.key !== ROOT) return;
    try { store = JSON.parse(e.newValue || "{}") || {}; } catch (x) { store = {}; }
    avisar();
  });
  var nuevoId = function () {
    return (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
      : "id" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  };
  var copia = function (o) { return o === undefined ? o : JSON.parse(JSON.stringify(o)); };
  var ultimo = function (p) { var a = p.split("/"); return a[a.length - 1]; };

  function snapDoc(path) {
    var hay = Object.prototype.hasOwnProperty.call(store, path);
    return {
      id: ultimo(path), exists: hay, ref: refDoc(path),
      data: function () { return hay ? copia(store[path]) : undefined; },
      get: function (f) { return hay && store[path] ? store[path][f] : undefined; }
    };
  }
  function docsDe(coll) {
    var out = [], re = new RegExp("^" + coll.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "/[^/]+$");
    for (var p in store) if (re.test(p)) out.push(snapDoc(p));
    return out;
  }
  function filtrar(docs, q) {
    (q.wheres || []).forEach(function (w) {
      docs = docs.filter(function (d) {
        var v = (d.data() || {})[w.f];
        switch (w.op) {
          case "==": return v === w.val;
          case "!=": return v !== w.val;
          case ">": return v > w.val;
          case "<": return v < w.val;
          case ">=": return v >= w.val;
          case "<=": return v <= w.val;
          case "in": return Array.isArray(w.val) && w.val.indexOf(v) >= 0;
          case "array-contains": return Array.isArray(v) && v.indexOf(w.val) >= 0;
          default: return true;
        }
      });
    });
    if (q.order) {
      var f = q.order.f, d = q.order.dir === "desc" ? -1 : 1;
      docs = docs.slice().sort(function (a, b) {
        var av = (a.data() || {})[f], bv = (b.data() || {})[f];
        return av < bv ? -d : av > bv ? d : 0;
      });
    }
    if (q.limit != null) docs = docs.slice(0, q.limit);
    return docs;
  }
  function snapColl(coll, q) {
    var docs = filtrar(docsDe(coll), q || {});
    return { docs: docs, size: docs.length, empty: !docs.length, forEach: function (cb) { docs.forEach(cb); } };
  }
  function consulta(coll, q) {
    q = q || { wheres: [], order: null, limit: null };
    return {
      where: function (f, op, val) { var c = copia(q); c.wheres = (c.wheres || []).concat([{ f: f, op: op, val: val }]); return consulta(coll, c); },
      orderBy: function (f, dir) { var c = copia(q); c.order = { f: f, dir: dir || "asc" }; return consulta(coll, c); },
      limit: function (n) { var c = copia(q); c.limit = n; return consulta(coll, c); },
      get: function () { return Promise.resolve(snapColl(coll, q)); },
      onSnapshot: function (cb) {
        var f = function () { cb(snapColl(coll, q)); };
        oyentes.push(f); Promise.resolve().then(f);
        return function () { var i = oyentes.indexOf(f); if (i >= 0) oyentes.splice(i, 1); };
      }
    };
  }
  function refDoc(path) {
    return {
      id: ultimo(path), path: path,
      set: function (data, o) { store[path] = (o && o.merge) ? Object.assign({}, store[path] || {}, copia(data)) : copia(data); cambio(); return Promise.resolve(); },
      update: function (data) { store[path] = Object.assign({}, store[path] || {}, copia(data)); cambio(); return Promise.resolve(); },
      delete: function () { delete store[path]; for (var p in store) if (p.indexOf(path + "/") === 0) delete store[p]; cambio(); return Promise.resolve(); },
      get: function () { return Promise.resolve(snapDoc(path)); },
      onSnapshot: function (cb) {
        var f = function () { cb(snapDoc(path)); };
        oyentes.push(f); Promise.resolve().then(f);
        return function () { var i = oyentes.indexOf(f); if (i >= 0) oyentes.splice(i, 1); };
      },
      collection: function (sub) { return refColl(path + "/" + sub); }
    };
  }
  function refColl(coll) {
    var q = consulta(coll);
    return {
      doc: function (id) { return refDoc(coll + "/" + (id || nuevoId())); },
      add: function (data) { var id = nuevoId(); return refDoc(coll + "/" + id).set(data).then(function () { return { id: id }; }); },
      where: q.where, orderBy: q.orderBy, limit: q.limit, get: q.get, onSnapshot: q.onSnapshot
    };
  }
  var DB = { doc: function (p) { return refDoc(p); }, collection: function (p) { return refColl(p); } };

  /* ---------------- descargas ---------------- */
  function bajar(a, b, c) {
    var nombre = "tinta-viva.txt", datos = "", tipo = "";
    if (a && typeof a === "object" && !(a instanceof Blob)) { nombre = a.name || a.filename || nombre; datos = a.data || a.content || a.blob || ""; tipo = a.mime || a.type || ""; }
    else if (typeof a === "string" && (typeof b === "string" || b instanceof Blob || b instanceof ArrayBuffer)) { nombre = a; datos = b; tipo = c || ""; }
    else { datos = a; nombre = b || nombre; tipo = c || ""; }
    var blob = (datos instanceof Blob) ? datos : new Blob([datos], { type: tipo || "text/plain;charset=utf-8" });
    var el = document.createElement("a");
    el.href = URL.createObjectURL(blob); el.download = nombre;
    document.body.appendChild(el); el.click();
    setTimeout(function () { URL.revokeObjectURL(el.href); el.remove(); }, 1500);
    return Promise.resolve({ ok: true, name: nombre });
  }
  var DOWNLOADS = { save: bajar, download: bajar, create: bajar, write: bajar, file: bajar, saveAs: bajar };

  /* ---------------- enchufar todo donde la app lo busca ---------------- */
  var previo = window.claude;
  window.claude = {
    use: async function (nombre) {
      var n = String(nombre || "").toLowerCase();
      if (/db|store|firestore|datos/.test(n)) return DB;
      if (/sampl|complet|model|llm|claude|ia|ai/.test(n)) return SAMPLE;
      if (/download|descarg|export|archivo|file/.test(n)) return DOWNLOADS;
      if (previo && previo.use) try { return await previo.use(nombre); } catch (e) {}
      return null;
    },
    complete: SAMPLE, sample: SAMPLE, db: DB, downloads: DOWNLOADS
  };
  window.sample = SAMPLE;
  window.db = DB;
  window.downloads = DOWNLOADS;

  /* ---------------- engranaje de ajustes ---------------- */
  function abrirAjustes() {
    if (document.getElementById("tvCfg")) return;
    var c = cfg();
    var w = document.createElement("div");
    w.id = "tvCfg";
    w.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;z-index:99999;font-family:system-ui,sans-serif;padding:16px";
    w.innerHTML =
      '<div style="background:#fff;color:#111;max-width:430px;width:100%;padding:20px;border-radius:14px;max-height:90vh;overflow:auto">' +
      '<h3 style="margin:0 0 6px;font-size:17px">Puente con Infinall</h3>' +
      '<p style="margin:0 0 14px;font-size:13px;color:#555;line-height:1.45">Se guarda solo en este telefono. El token necesita permiso de Contents: lectura y escritura.</p>' +
      '<label style="font-size:12px;font-weight:700">Usuario de GitHub</label>' +
      '<input id="tvO" style="width:100%;padding:9px;margin:4px 0 10px;border:1px solid #ccc;border-radius:8px;box-sizing:border-box">' +
      '<label style="font-size:12px;font-weight:700">Repositorio</label>' +
      '<input id="tvR" style="width:100%;padding:9px;margin:4px 0 10px;border:1px solid #ccc;border-radius:8px;box-sizing:border-box">' +
      '<label style="font-size:12px;font-weight:700">Token</label>' +
      '<input id="tvT" type="password" placeholder="github_pat_..." style="width:100%;padding:9px;margin:4px 0 10px;border:1px solid #ccc;border-radius:8px;box-sizing:border-box">' +
      '<div id="tvMsg" style="font-size:12px;color:#B1323A;min-height:16px"></div>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px">' +
      '<button id="tvX" style="padding:9px 14px;border:0;border-radius:8px;background:#eee">Cerrar</button>' +
      '<button id="tvP" style="padding:9px 14px;border:0;border-radius:8px;background:#444;color:#fff">Probar</button>' +
      '<button id="tvS" style="padding:9px 14px;border:0;border-radius:8px;background:#2A45C4;color:#fff">Guardar</button>' +
      '</div></div>';
    document.body.appendChild(w);
    var O = w.querySelector("#tvO"), R = w.querySelector("#tvR"), T = w.querySelector("#tvT"), M = w.querySelector("#tvMsg");
    O.value = c.owner || ""; R.value = c.repo || ""; T.value = c.token || "";
    var leer = function () { setCfg({ owner: O.value.trim(), repo: R.value.trim(), token: T.value.trim() }); };
    w.querySelector("#tvX").onclick = function () { w.remove(); };
    w.querySelector("#tvS").onclick = function () { leer(); w.remove(); };
    w.querySelector("#tvP").onclick = async function () {
      leer(); M.style.color = "#555"; M.textContent = "Probando...";
      try {
        await putFile("puente/prueba.md", "funciona " + new Date().toISOString(), "prueba del puente");
        M.style.color = "#23774F"; M.textContent = "Listo: puedo leer y escribir en el repositorio.";
      } catch (e) { M.style.color = "#B1323A"; M.textContent = e.message || "No funciono."; }
    };
    w.onclick = function (e) { if (e.target === w) w.remove(); };
  }
  function ponerBoton() {
    if (document.getElementById("tvGear")) return;
    var b = document.createElement("button");
    b.id = "tvGear"; b.textContent = "\u2699"; b.title = "Puente con Infinall";
    b.style.cssText = "position:fixed;bottom:14px;right:14px;z-index:99998;width:44px;height:44px;border-radius:50%;border:0;background:#2A45C4;color:#fff;font-size:19px;box-shadow:0 4px 14px rgba(0,0,0,.28)";
    b.onclick = abrirAjustes;
    document.body.appendChild(b);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ponerBoton);
  else ponerBoton();

  console.log("Puente Tinta Viva listo.");
})();
