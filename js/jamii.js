import { auth, db, configured, NOT_READY, $, el, say, errorText, safeLink } from "./core.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc, getDocs, addDoc, collection, query, where, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const message = $("#message"), box = $("#content");
const TABS = { majina: "Kitabu cha Majina", sasa: "Wako Wapi Sasa", mawasiliano: "Mawasiliano",
  vipaji: "Vipaji", salamu: "Salamu", maoni: "Maoni" };
let user = null, current = location.hash.slice(1);
if (!TABS[current]) current = "majina";

const rows = async q => (await getDocs(q)).docs.map(d => ({ id: d.id, ...d.data() }));
const approved = name => query(collection(db, name), where("approved", "==", true));
const empty = text => el("p", { className: "muted", textContent: text });
const card = (title, ...more) => el("article", { className: "person-card" }, el("h3", { textContent: title }), ...more);
const grid = cards => el("div", { className: "people-grid" }, ...cards);

function searchable(cards) {
  if (!cards.length) return [empty("Bado hakuna kitu hapa.")];
  const count = el("p", { className: "muted", textContent: "Jumla: " + cards.length });
  const search = el("input", { type: "search", placeholder: "Tafuta jina..." });
  search.setAttribute("aria-label", "Tafuta jina");
  search.oninput = () => cards.forEach(c => {
    c.hidden = !c.textContent.toLowerCase().includes(search.value.toLowerCase());
  });
  return [search, count, grid(cards)];
}

const needLogin = () => [el("p", { className: "notice" }, "Login kwanza. ", el("a", { href: "login.html", textContent: "Login" }))];

function writeForm(label, button, done, save) {
  const area = el("textarea", { id: "write", rows: 3, required: true, maxLength: 400 });
  const msg = el("p", { className: "form-message" });
  const form = el("form", { className: "upload-form" }, el("label", { htmlFor: "write", textContent: label }), area,
    el("button", { type: "submit", className: "btn gold", textContent: button }), msg);
  form.onsubmit = async e => {
    e.preventDefault();
    try {
      const me = (await getDoc(doc(db, "users", user.uid))).data();
      await save({ uid: user.uid, name: me.fullName, text: area.value.trim(), createdAt: serverTimestamp() });
      form.reset();
      say(msg, done, true);
    } catch (err) { say(msg, errorText(err)); }
  };
  return form;
}

const VIEWS = {
  async majina() {
    const [members, extra] = await Promise.all([rows(approved("users")), rows(collection(db, "names"))]);
    const names = new Map([...extra.map(x => x.name), ...members.map(x => x.fullName)]
      .map(n => [n.trim().toLowerCase(), n.trim()]));
    return searchable([...names.values()].sort((a, b) => a.localeCompare(b)).map(n => card(n)));
  },
  async sasa() {
    const list = (await rows(approved("users"))).filter(u => u.now);
    return searchable(list.map(u => card(u.fullName, el("p", { textContent: u.now }))));
  },
  async mawasiliano() {
    if (!user) return needLogin();
    try {
      const list = await rows(collection(db, "contacts"));
      return searchable(list.map(c => card(c.name,
        c.phone ? el("p", {}, el("a", { href: "tel:" + c.phone.replace(/[^\d+]/g, ""), textContent: c.phone })) : null,
        c.email ? el("p", {}, el("a", { href: "mailto:" + c.email, textContent: c.email })) : null)));
    } catch (err) {
      if (err.code !== "permission-denied") throw err;
      return [empty("Mawasiliano yanaonekana kwa wanachama walioidhinishwa tu.")];
    }
  },
  async vipaji() {
    const list = await rows(approved("talents"));
    const add = el("p", {}, el("a", { className: "btn gold", href: "dashboard.html", textContent: "Ongeza kipaji chako" }));
    return [add, ...searchable(list.map(t => card(t.name,
      t.image ? el("img", { src: t.image, alt: t.name, className: "talent-photo" }) : null,
      el("p", { className: "day-kind", textContent: t.type }),
      ...t.links.filter(safeLink).map(l => el("p", {}, el("a", { href: l, target: "_blank", rel: "noopener noreferrer",
        textContent: new URL(l).hostname.replace("www.", "") }))))))];
  },
  async salamu() {
    const list = (await rows(approved("guestbook"))).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    const form = user ? [writeForm("Ujumbe wako wa heri", "Tuma salamu", "Imetumwa. Inasubiri idhini ya admin.",
      d => addDoc(collection(db, "guestbook"), { ...d, approved: false }))] : needLogin();
    return [...form, ...(list.length ? [grid(list.map(g => card(g.name, el("p", { textContent: g.text }))))]
      : [empty("Bado hakuna salamu.")])];
  },
  async maoni() {
    if (!user) return needLogin();
    return [writeForm("Nini kiongezwe au kirekebishwe kwenye website?", "Tuma maoni",
      "Asante! Admin atayasoma.", d => addDoc(collection(db, "feedback"), d))];
  }
};

async function show(key) {
  current = key;
  history.replaceState(null, "", "#" + key);
  document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("active", b.dataset.tab === key));
  box.replaceChildren();
  say(message, "Inapakia...", true);
  try {
    const nodes = await VIEWS[key]();
    if (current !== key) return;
    box.replaceChildren(...nodes);
    say(message, "");
  } catch (err) { say(message, errorText(err)); }
}

$("#tabs").append(...Object.entries(TABS).map(([key, label]) => {
  const b = el("button", { type: "button", textContent: label, onclick: () => configured && show(key) });
  b.dataset.tab = key;
  return b;
}));

if (!configured) say(message, NOT_READY);
else onAuthStateChanged(auth, u => { user = u; show(current); });
