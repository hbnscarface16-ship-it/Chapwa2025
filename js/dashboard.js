import { auth, db, configured, NOT_READY, $, el, say, errorText, ensureProfile, isAdmin, compressImage, safeLink }
  from "./core.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc, setDoc, deleteDoc, getDocs, addDoc, writeBatch, collection, query, where, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const note = $("#statusNote");
let user;

if (!configured) say(note, NOT_READY);
else onAuthStateChanged(auth, async u => {
  if (!u) return location.replace("login.html");
  user = u;
  try {
    await ensureProfile(u);
    const [pub, priv] = await Promise.all([getDoc(doc(db, "users", u.uid)), getDoc(doc(db, "private", u.uid))]);
    const p = pub.data();
    $("#name").value = p.fullName || "";
    $("#bio").value = p.bio || "";
    $("#phone").value = priv.data()?.phone || "";
    showPhoto(p.photo || p.photoURL);
    $("#now").value = p.now || "";
    [$("#bdayMonth").value, $("#bdayDay").value] = p.bday ? p.bday.split("-") : ["", ""];
    const c = (await getDoc(doc(db, "contacts", u.uid))).data() || {};
    $("#showPhone").checked = !!c.phone;
    $("#showEmail").checked = !!c.email;
    const t = (await getDoc(doc(db, "talents", u.uid))).data();
    if (t) {
      $("#talentType").value = t.type;
      $("#talentLinks").value = t.links.join("\n");
      say($("#talentMessage"), t.approved ? "Kipaji chako kinaonekana." : "Kinasubiri idhini.", true);
    }
    say(note, p.approved ? "Akaunti yako imeidhinishwa. Profile inaonekana kwenye website."
      : "Pending: subiri admin aidhinishe akaunti yako.", p.approved);
    $("#myUid").textContent = u.uid;
    $("#adminLink").hidden = !(await isAdmin(u.uid));
    await loadMine();
  } catch (err) { say(note, errorText(err)); }
});

function showPhoto(src) {
  $("#photoPreview").hidden = !src;
  if (src) $("#photoPreview").src = src;
}

$("#logout").onclick = async () => {
  if (configured) await signOut(auth);
  location.href = "login.html";
};

async function submit(form, message, done, work) {
  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (!user) return;
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    say(message, "Subiri...", true);
    try { await work(); say(message, done, true); }
    catch (err) { say(message, errorText(err)); }
    button.disabled = false;
  });
}

submit($("#profileForm"), $("#profileMessage"), "Profile imehifadhiwa.", async () => {
  const day = $("#bdayDay").value, month = $("#bdayMonth").value;
  if (!day !== !month) throw new Error("Chagua siku na mwezi wa birthday.");
  const data = { fullName: $("#name").value.trim(), bio: $("#bio").value.trim(),
    now: $("#now").value.trim(), bday: day ? month + "-" + day : "" };
  const file = $("#photo").files[0];
  if (file) data.photo = await compressImage(file, 600);
  const batch = writeBatch(db);
  batch.update(doc(db, "users", user.uid), data);
  batch.set(doc(db, "private", user.uid), { email: user.email, phone: $("#phone").value.trim() });
  await batch.commit();
  const phone = $("#showPhone").checked ? $("#phone").value.trim() : "";
  const email = $("#showEmail").checked ? user.email : "";
  if (phone || email) await setDoc(doc(db, "contacts", user.uid), { name: data.fullName, phone, email });
  else await deleteDoc(doc(db, "contacts", user.uid));
  if (data.photo) showPhoto(data.photo);
});

submit($("#memoryForm"), $("#memoryMessage"), "Imetumwa. Inasubiri idhini ya admin.", async () => {
  const data = { uid: user.uid, title: $("#memoryTitle").value.trim(), text: $("#memoryText").value.trim(),
    approved: false, createdAt: serverTimestamp() };
  const file = $("#memoryPhoto").files[0];
  if (file) data.image = await compressImage(file);
  await addDoc(collection(db, "memories"), data);
  $("#memoryForm").reset();
  await loadMine();
});

async function loadMine() {
  const snap = await getDocs(query(collection(db, "memories"), where("uid", "==", user.uid)));
  $("#myMemories").replaceChildren(...snap.docs.map(d => {
    const m = d.data();
    return el("div", { className: "row" }, el("b", { textContent: m.title }),
      el("span", { textContent: m.approved ? "Imeidhinishwa" : "Inasubiri" }));
  }));
}

submit($("#talentForm"), $("#talentMessage"), "Imetumwa. Inasubiri idhini ya admin.", async () => {
  const links = $("#talentLinks").value.split(/\s+/).filter(Boolean);
  if (!links.length || links.length > 5 || !links.every(safeLink))
    throw new Error("Weka link 1 hadi 5 zinazoanza na https://");
  const ref = doc(db, "talents", user.uid);
  const old = (await getDoc(ref)).data();
  const data = { uid: user.uid, name: $("#name").value.trim(), type: $("#talentType").value.trim(), links, approved: false };
  const file = $("#talentPhoto").files[0];
  if (file) data.image = await compressImage(file, 700);
  else if (old?.image) data.image = old.image;
  await setDoc(ref, data);
});
