import { auth, db, configured, $, el, todayTZ, share } from "./core.js";
import { initPhotos } from "./photos.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc, collection, getDocs, query, where, orderBy, limit }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const rows = async q => (await getDocs(q)).docs.map(d => ({ id: d.id, ...d.data() }));
const img = (src, alt, className = "") => el("img", { src, alt, className, loading: "lazy" });
const photo = g => { const i = img(g.image, g.title); i.dataset.photo = g.id; return i; };
const run = fn => fn().catch(err => console.warn(err));

initPhotos();

if (configured) {
  onAuthStateChanged(auth, user => {
    const link = $(".nav-login");
    link.textContent = user ? "Akaunti yangu" : "Login";
    link.href = user ? "dashboard.html" : "login.html";
    const join = $("#joinButton");
    join.textContent = user ? "Fungua akaunti yako" : "Join the Community";
    join.href = user ? "dashboard.html" : "register.html";
    $("#joinLogin").hidden = !!user;
  });

  run(async () => {
    const list = await rows(query(collection(db, "days"), where("date", "<=", todayTZ()),
      orderBy("date", "desc"), limit(12)));
    if (!list.length) return;
    const today = list.filter(d => d.date === todayTZ());
    const show = today.length ? today : [list[0]];
    $("#dayTitle").textContent = today.length ? "Leo ni siku ya" : "Aliyeangaziwa mwisho";
    $("#dayGrid").replaceChildren(...show.map(d => el("figure", { className: "day-frame" },
      img(d.image, d.name),
      el("figcaption", {},
        el("h3", { textContent: d.name }),
        el("p", { className: "day-kind", textContent: d.title }),
        el("p", { textContent: d.message || "" }),
        el("time", { dateTime: d.date, textContent: d.date.split("-").reverse().join("/") })))));
  });

  run(async () => {
    const list = await rows(query(collection(db, "users"), where("approved", "==", true)));
    if (!list.length) return;
    const mmdd = todayTZ().slice(5);
    const born = list.filter(u => u.bday === mmdd);
    if (born.length) {
      $("#birthday").hidden = false;
      $("#birthdayGrid").replaceChildren(...born.map(u => el("figure", { className: "day-frame" },
        u.photo ? img(u.photo, u.fullName) : el("div", { className: "day-empty", textContent: "C25" }),
        el("figcaption", {}, el("h3", { textContent: "Happy Birthday " + u.fullName + "!" }),
          share("Happy Birthday " + u.fullName + "! Kutoka Chapwa Class of 2025.")))));
    }
    $("#studentGrid").replaceChildren(...list.map(u => el("article", { className: "person-card" },
      (u.photo || u.photoURL) ? img(u.photo || u.photoURL, u.fullName, "teacher-photo")
        : el("div", { className: "no-photo", textContent: "C25" }),
      el("h3", { textContent: u.fullName || "" }),
      el("p", { textContent: u.bio || "" }))));
  });

  run(async () => {
    const [gallery, memories] = await Promise.all([
      rows(query(collection(db, "gallery"), limit(30))),
      rows(query(collection(db, "memories"), where("approved", "==", true), limit(30)))
    ]);
    $("#galleryGrid").append(...[...gallery, ...memories].filter(g => g.image).map(g => el("article", { className: "gallery-item" },
      photo(g),
      el("p", {}, el("b", { textContent: g.title || "" }), el("br"), g.text || ""))));
  });

  run(async () => {
    const list = await rows(collection(db, "teachers"));
    if (!list.length) return;
    $("#teacherGrid").replaceChildren(...list.map(t => el("article", { className: "person-card" },
      t.image ? img(t.image, t.name, "teacher-photo") : el("div", { className: "no-photo", textContent: "C25" }),
      el("h3", { textContent: t.name || "" }),
      el("p", { textContent: t.text || "" }))));
  });

  run(async () => {
    const list = await rows(collection(db, "achievements"));
    if (!list.length) return;
    $("#resultsGrid").replaceChildren(...list.map(a => el("article", { className: "about-card" },
      a.image ? img(a.image, a.title, "card-photo") : null,
      el("h3", { textContent: a.title || "" }),
      el("p", { textContent: a.text || a.description || "" }))));
  });
}

if (configured) {
  run(async () => {
    const list = (await rows(collection(db, "news")))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)).slice(0, 6);
    if (!list.length) return;
    $("#news").hidden = false;
    $("#newsGrid").replaceChildren(...list.map(n => el("article", { className: "about-card" },
      n.image ? img(n.image, n.title, "card-photo") : null,
      el("h3", { textContent: n.title }),
      n.date ? el("p", { className: "day-kind", textContent: n.date.split("-").reverse().join("/") }) : null,
      el("p", { textContent: n.text || "" }),
      share(n.title + (n.date ? " (" + n.date + ")" : "") + "."))));
  });

  run(async () => {
    const r = (await getDoc(doc(db, "settings", "reunion"))).data();
    if (r?.date) document.dispatchEvent(new CustomEvent("reunion", {
      detail: { time: new Date(r.date + "T00:00:00+03:00").getTime(), place: r.place || "" } }));
  });
}
