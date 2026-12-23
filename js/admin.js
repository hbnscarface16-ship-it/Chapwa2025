import { auth, db, configured, NOT_READY, $, el, say, errorText, isAdmin, compressImage, todayTZ }
  from "./core.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc, getDocs, addDoc, setDoc, updateDoc, deleteDoc, collection, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const TABS = {
  days: { label: "Siku ya Nani", name: "Jina la mtu", title: "Siku ya nini (mfano: Siku ya kuzaliwa)", text: "Ujumbe", date: true, photo: true },
  gallery: { label: "Gallery", title: "Kichwa cha picha", text: "Maelezo", photo: true },
  teachers: { label: "Walimu", name: "Jina la mwalimu", text: "Somo au ujumbe", photo: true },
  achievements: { label: "Mafanikio", title: "Kichwa", text: "Maelezo", photo: false },
  users: { label: "Wanachama" },
  memories: { label: "Memories" },
  news: { label: "Matangazo", title: "Kichwa cha tangazo", text: "Maelezo", photo: false, date: true, optionalDate: true },
  talents: { label: "Vipaji" },
  guestbook: { label: "Salamu" },
  comments: { label: "Comments" },
  feedback: { label: "Maoni" },
  names: { label: "Majina" },
  reunion: { label: "Reunion" }
};
const note = $("#adminNote"), box = $("#adminContent");

$("#logout").onclick = async () => {
  if (configured) await signOut(auth);
  location.href = "login.html";
};

if (!configured) say(note, NOT_READY);
else onAuthStateChanged(auth, async u => {
  if (!u) return location.replace("login.html");
  if (!(await isAdmin(u.uid))) return say(note, "Ukurasa huu ni wa admin tu. UID yako: " + u.uid);
  say(note, "");
  $("#tabs").replaceChildren(...Object.entries(TABS).map(([key, t]) => {
    const b = el("button", { type: "button", textContent: t.label });
    b.dataset.tab = key;
    b.onclick = () => open(key);
    return b;
  }));
  open("days");
});

async function action(work) {
  try { await work(); say(note, ""); }
  catch (err) { say(note, errorText(err)); }
}

function button(label, fn, className = "btn outline small") {
  return el("button", { type: "button", textContent: label, className, onclick: () => action(fn) });
}

let current;
async function open(key) {
  current = key;
  document.querySelectorAll("#tabs button").forEach(b => b.classList.toggle("active", b.dataset.tab === key));
  box.replaceChildren();
  const t = TABS[key];
  if (t.text) box.append(uploadForm(key, t));
  if (key === "names") box.append(namesForm());
  if (key === "reunion") return action(reunionForm);
  await action(async () => {
    const docs = (await getDocs(collection(db, key))).docs;
    const items = await Promise.all(docs.map(async d => {
      const x = d.data(), ref = doc(db, key, d.id);
      const actions = el("div", { className: "row-actions" });
      let detail = x.text || x.message || x.description || (x.links ? x.type + ": " + x.links.join(" ") : "");
      if (key === "users") {
        const p = (await getDoc(doc(db, "private", d.id))).data() || {};
        detail = [p.email, p.phone, x.approved ? "Imeidhinishwa" : "Pending"].filter(Boolean).join(", ");
      }
      if (["users", "memories", "talents", "guestbook"].includes(key)) {
        actions.append(button(x.approved ? "Ficha" : "Idhinisha",
          async () => { await updateDoc(ref, { approved: !x.approved }); await open(key); }, "btn gold small"));
      }
      actions.append(button("Futa", async () => {
        if (!confirm("Futa kabisa?")) return;
        await deleteDoc(ref);
        if (key === "users") for (const c of ["private", "contacts", "talents"]) await deleteDoc(doc(db, c, d.id));
        await open(key);
      }));
      const src = x.image || x.photo;
      return el("div", { className: "row" },
        src ? el("img", { src, alt: "", className: "thumb" }) : null,
        el("div", { className: "row-text" },
          el("b", { textContent: x.name || x.fullName || x.title || "" }),
          el("span", { textContent: (x.date ? x.date + " — " : "") + detail })),
        actions);
    }));
    if (current !== key) return;
    box.append(...(items.length ? items : [el("p", { className: "muted", textContent: "Bado hakuna kitu hapa." })]));
  });
}

function uploadForm(key, t) {
  const fields = {};
  const form = el("form", { className: "upload-form" });
  const add = (id, label, props, tag = "input") => {
    fields[id] = el(tag, { id: "up-" + id, ...props });
    form.append(el("label", { htmlFor: "up-" + id, textContent: label }), fields[id]);
  };
  if (t.name) add("name", t.name, { required: true, maxLength: 70 });
  if (t.title) add("title", t.title, { required: true, maxLength: 80 });
  if (t.date) add("date", t.optionalDate ? "Tarehe ya tukio (si lazima)" : "Tarehe",
    { type: "date", required: !t.optionalDate, value: t.optionalDate ? "" : todayTZ() });
  add("text", t.text, { rows: 3, maxLength: 500 }, "textarea");
  add("file", t.photo ? "Picha" : "Picha (si lazima)", { type: "file", accept: "image/*", required: t.photo });
  const preview = el("img", { className: "upload-preview", alt: "Picha uliyochagua", hidden: true });
  fields.file.onchange = () => {
    const f = fields.file.files[0];
    preview.hidden = !f;
    if (f) preview.src = URL.createObjectURL(f);
  };
  const send = el("button", { type: "submit", className: "btn gold", textContent: "Pakia" });
  const msg = el("p", { className: "form-message" });
  form.append(preview, send, msg);
  form.onsubmit = async e => {
    e.preventDefault();
    send.disabled = true;
    say(msg, "Inapakia...", true);
    try {
      const data = { createdAt: serverTimestamp() };
      for (const id of ["name", "title", "date"]) if (fields[id]) data[id] = fields[id].value.trim();
      data[key === "days" ? "message" : "text"] = fields.text.value.trim();
      if (fields.file.files[0]) data.image = await compressImage(fields.file.files[0]);
      await addDoc(collection(db, key), data);
      await open(key);
    } catch (err) { say(msg, errorText(err)); send.disabled = false; }
  };
  return form;
}

function namesForm() {
  const area = el("textarea", { id: "bulk", rows: 6, required: true });
  const msg = el("p", { className: "form-message" });
  const form = el("form", { className: "upload-form" },
    el("label", { htmlFor: "bulk", textContent: "Majina ya wanafunzi (jina moja kila mstari)" }), area,
    el("button", { type: "submit", className: "btn gold", textContent: "Ongeza majina" }), msg);
  form.onsubmit = async e => {
    e.preventDefault();
    say(msg, "Inaongeza...", true);
    try {
      for (const name of area.value.split("\n").map(s => s.trim()).filter(Boolean))
        await addDoc(collection(db, "names"), { name });
      await open("names");
    } catch (err) { say(msg, errorText(err)); }
  };
  return form;
}

async function reunionForm() {
  const ref = doc(db, "settings", "reunion");
  const old = (await getDoc(ref)).data() || {};
  const date = el("input", { id: "rdate", type: "date", value: old.date || "" });
  const place = el("input", { id: "rplace", maxLength: 100, value: old.place || "" });
  const msg = el("p", { className: "form-message" });
  const form = el("form", { className: "upload-form" },
    el("label", { htmlFor: "rdate", textContent: "Tarehe ya reunion (acha wazi kuiondoa)" }), date,
    el("label", { htmlFor: "rplace", textContent: "Mahali na maelezo" }), place,
    el("button", { type: "submit", className: "btn gold", textContent: "Hifadhi" }), msg);
  form.onsubmit = async e => {
    e.preventDefault();
    try {
      await setDoc(ref, { date: date.value, place: place.value.trim() });
      say(msg, "Imehifadhiwa.", true);
    } catch (err) { say(msg, errorText(err)); }
  };
  box.replaceChildren(form);
}
