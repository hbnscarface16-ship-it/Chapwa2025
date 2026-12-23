import { auth, db, configured, el, say, errorText, share } from "./core.js";
import { doc, getDoc, getDocs, setDoc, addDoc, deleteDoc, collection, query, where, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export function initPhotos() {
  const box = el("dialog", { className: "lightbox" });
  document.body.append(box);
  document.addEventListener("click", e => {
    const img = e.target.closest("img[data-photo]");
    if (img) open(img);
  });

  async function open(img) {
    const id = img.dataset.photo;
    const close = el("button", { type: "button", className: "btn outline small", textContent: "Funga", onclick: () => box.close() });
    const bar = el("div", { className: "row-actions" }, share("Angalia picha za Chapwa Class of 2025."), close);
    const social = el("div");
    box.replaceChildren(el("img", { src: img.src, alt: img.alt }), bar, social);
    box.showModal();
    if (!configured) return;
    const user = auth.currentUser;
    const msg = el("p", { className: "form-message" });
    const list = el("div");
    const like = el("button", { type: "button", className: "btn gold small", textContent: "Like" });
    social.append(like, list, msg);
    const login = () => say(msg, "Login kwanza ili ku-like au ku-comment.");

    async function loadLikes() {
      const snap = await getDocs(collection(db, "likes", id, "users"));
      const mine = !!user && snap.docs.some(d => d.id === user.uid);
      like.textContent = (mine ? "Umelike" : "Like") + " (" + snap.docs.length + ")";
      like.onclick = async () => {
        if (!user) return login();
        const ref = doc(db, "likes", id, "users", user.uid);
        try { await (mine ? deleteDoc(ref) : setDoc(ref, { at: serverTimestamp() })); await loadLikes(); }
        catch (err) { say(msg, errorText(err)); }
      };
    }

    async function loadComments() {
      const snap = await getDocs(query(collection(db, "comments"), where("photoId", "==", id)));
      const rows = snap.docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
      list.replaceChildren(...rows.map(c => el("div", { className: "row" },
        el("div", { className: "row-text" }, el("b", { textContent: c.name }), el("span", { textContent: c.text })),
        user?.uid === c.uid ? el("button", { type: "button", className: "text-button", textContent: "Futa",
          onclick: async () => { await deleteDoc(doc(db, "comments", c.id)); await loadComments(); } }) : null)));
    }

    if (user) {
      const text = el("input", { required: true, maxLength: 300, placeholder: "Andika comment..." });
      const form = el("form", {}, text, el("button", { type: "submit", className: "btn outline small", textContent: "Tuma" }));
      form.onsubmit = async e => {
        e.preventDefault();
        try {
          const me = (await getDoc(doc(db, "users", user.uid))).data();
          await addDoc(collection(db, "comments"), { photoId: id, uid: user.uid, name: me.fullName,
            text: text.value.trim(), createdAt: serverTimestamp() });
          form.reset();
          await loadComments();
        } catch (err) { say(msg, errorText(err)); }
      };
      social.append(form);
    } else login();

    try { await Promise.all([loadLikes(), loadComments()]); }
    catch (err) { say(msg, errorText(err)); }
  }
}
