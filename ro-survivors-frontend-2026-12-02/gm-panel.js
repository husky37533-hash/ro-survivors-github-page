// 修改面板（只改本機存檔）：Ctrl+Shift+G 或網址加 #gm 開啟，需要密碼。
// 這是靜態網頁，密碼只在瀏覽器裡核對，只能擋一般玩家，擋不住會看原始碼的人。
(() => {
  const SALT = "7ba5abd86e2e3902";
  const HASH = "ffbf364830fa3c9b9dc6a9832b45a7131e787a808c24c9e485e1128b8ecf603f";
  const CHARS = "ro-survivors.characters.v1";
  const ACCOUNT = "ro-survivors.account.v1";
  const UNLOCK = "ro-survivors.gm-unlocked";
  const MAX_BASE = 99;
  const MAX_JOB = 50;
  const MAX_JOB_ADVANCED = 100;
  const jobCap = (c) => (c && c.advancedJob ? MAX_JOB_ADVANCED : MAX_JOB);
  const MAX_KAFRA = 9999999;

  let root = null;

  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.floor(Number(v) || 0)));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

  async function sha256(text) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  function style() {
    if (document.getElementById("gm-panel-style")) return;
    const s = document.createElement("style");
    s.id = "gm-panel-style";
    s.textContent = `
      #gm-panel { position: fixed; inset: 0; z-index: 99999; display: grid; place-items: center; background: rgba(20, 30, 60, .45); font: 600 14px Nunito, 'Segoe UI', sans-serif; color: #24304f; }
      #gm-panel .box { width: min(360px, 92vw); background: #f6f8fd; border: 1px solid #6b7ba8; border-radius: 10px; box-shadow: 0 12px 40px rgba(36, 65, 142, .35); overflow: hidden; }
      #gm-panel h3 { margin: 0; padding: 10px 14px; color: #fff; font-size: 15px; background: linear-gradient(180deg, #7d9ad6, #3a559a); }
      #gm-panel .body { padding: 12px 14px; display: grid; gap: 10px; }
      #gm-panel label { display: grid; gap: 4px; font-size: 13px; color: #3a5bb4; }
      #gm-panel input, #gm-panel select { font: inherit; padding: 6px 8px; border: 1px solid #d3dbef; border-radius: 6px; background: #fff; color: #24304f; }
      #gm-panel .row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
      #gm-panel .actions { display: flex; justify-content: flex-end; gap: 8px; padding: 0 14px 12px; }
      #gm-panel button { font: inherit; padding: 6px 14px; border-radius: 6px; border: 1px solid #6b7ba8; background: #fff; color: #24304f; cursor: pointer; }
      #gm-panel button.primary { background: #3a5bb4; border-color: #24418e; color: #fff; }
      #gm-panel .msg { min-height: 1em; font-size: 12px; color: #b0303a; }
      #gm-panel .note { font-size: 12px; color: #6c7896; }
    `;
    document.head.appendChild(s);
  }

  function close() { root?.remove(); root = null; }

  function mount(title, body, actions) {
    close();
    style();
    root = document.createElement("div");
    root.id = "gm-panel";
    root.innerHTML = `<div class="box" role="dialog" aria-label="${esc(title)}"><h3>${esc(title)}</h3><div class="body">${body}</div><div class="actions">${actions}</div></div>`;
    root.addEventListener("keydown", (e) => e.stopPropagation());
    root.addEventListener("keyup", (e) => e.stopPropagation());
    root.addEventListener("click", (e) => { if (e.target === root) close(); });
    document.body.appendChild(root);
    root.querySelector("[data-close]")?.addEventListener("click", close);
  }

  function login() {
    mount("修改面板登入",
      `<label>密碼<input type="password" id="gm-pass" autocomplete="off"></label><div class="msg" id="gm-msg"></div>`,
      `<button data-close>取消</button><button class="primary" id="gm-login">登入</button>`);
    const input = root.querySelector("#gm-pass");
    const submit = async () => {
      if (await sha256(SALT + input.value) === HASH) {
        sessionStorage.setItem(UNLOCK, "1");
        panel();
      } else {
        root.querySelector("#gm-msg").textContent = "密碼不對。";
        input.select();
      }
    };
    root.querySelector("#gm-login").addEventListener("click", submit);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") submit(); if (e.key === "Escape") close(); });
    input.focus();
  }

  function panel() {
    const chars = read(CHARS, []);
    const account = read(ACCOUNT, {});
    if (!chars.length) {
      mount("修改面板", `<p class="note">目前沒有角色。請先建立角色再開啟。</p>`, `<button data-close>關閉</button>`);
      return;
    }
    const options = chars.map((c, i) => `<option value="${i}">${esc(c.name)}（Base ${c.level} / Job ${c.jobLevel}）</option>`).join("");
    mount("修改面板",
      `<label>角色<select id="gm-char">${options}</select></label>
       <div class="row">
         <label>Base Lv（1–${MAX_BASE}）<input type="number" id="gm-base" min="1" max="${MAX_BASE}"></label>
         <label id="gm-job-label">Job Lv（1–${MAX_JOB}）<input type="number" id="gm-job" min="1" max="${MAX_JOB}"></label>
       </div>
       <label>卡普拉點數（0–${MAX_KAFRA.toLocaleString()}）<input type="number" id="gm-kafra" min="0" max="${MAX_KAFRA}" value="${account.kafra ?? 0}"></label>
       <p class="note">儲存後會重新載入遊戲。請在角色選擇畫面使用，不要在關卡中使用。</p>
       <div class="msg" id="gm-msg"></div>`,
      `<button data-close>關閉</button><button class="primary" id="gm-save">儲存</button>`);
    const sel = root.querySelector("#gm-char");
    const base = root.querySelector("#gm-base");
    const job = root.querySelector("#gm-job");
    const fill = () => {
      const c = chars[sel.value];
      const cap = jobCap(c);
      base.value = c.level;
      job.value = c.jobLevel;
      job.max = cap;
      root.querySelector("#gm-job-label").firstChild.textContent = `Job Lv（1–${cap}）`;
    };
    sel.addEventListener("change", fill);
    fill();
    root.querySelector("#gm-save").addEventListener("click", () => {
      const latest = read(CHARS, []);
      const target = latest.find((c) => c.id === chars[sel.value].id);
      if (!target) { root.querySelector("#gm-msg").textContent = "找不到這個角色，請重新開啟面板。"; return; }
      const newBase = clamp(base.value, 1, MAX_BASE);
      const newJob = clamp(job.value, 1, jobCap(target));
      if (newBase !== target.level) { target.level = newBase; target.exp = 0; }
      if (newJob !== target.jobLevel) { target.jobLevel = newJob; target.jobExp = 0; }
      const acc = read(ACCOUNT, {});
      acc.kafra = clamp(root.querySelector("#gm-kafra").value, 0, MAX_KAFRA);
      localStorage.setItem(CHARS, JSON.stringify(latest));
      localStorage.setItem(ACCOUNT, JSON.stringify(acc));
      location.reload();
    });
  }

  function open() {
    if (root) return;
    if (sessionStorage.getItem(UNLOCK) === "1") panel(); else login();
  }

  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.shiftKey && (e.key === "G" || e.key === "g")) { e.preventDefault(); open(); }
  }, true);
  const fromHash = () => {
    if (location.hash === "#gm") { history.replaceState(null, "", location.pathname + location.search); open(); }
  };
  window.addEventListener("hashchange", fromHash);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fromHash); else fromHash();
})();
