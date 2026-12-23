// Menu, intro, countdown. Haitegemei Firebase.
const $id = id => document.getElementById(id);

const intro = $id("chapwaIntro");
if (intro) {
  const close = () => {
    intro.classList.add("closed");
    setTimeout(() => intro.remove(), 800);
  };
  const timer = setTimeout(close, 4000);
  $id("skipIntro").addEventListener("click", () => { clearTimeout(timer); close(); });
}

const nav = $id("mainNav"), toggle = $id("menuToggle");
toggle.addEventListener("click", () => toggle.setAttribute("aria-expanded", nav.classList.toggle("open")));
nav.addEventListener("click", e => { if (e.target.closest("a")) nav.classList.remove("open"); });

$id("year").textContent = new Date().getFullYear();

let target = new Date("2027-01-01T00:00:00+03:00").getTime();
let doneText = "Heri ya Mwaka Mpya 2027!";
document.addEventListener("reunion", e => {
  target = e.detail.time;
  doneText = "Siku ya Reunion imefika!";
  $id("countTitle").textContent = "Countdown ya Reunion";
  $id("countNote").textContent = e.detail.place;
});
function tick() {
  const left = Math.max(0, target - Date.now());
  const s = Math.floor(left / 1000);
  const parts = { days: Math.floor(s / 86400), hours: Math.floor(s / 3600) % 24,
    minutes: Math.floor(s / 60) % 60, seconds: s % 60 };
  for (const [k, v] of Object.entries(parts)) $id(k).textContent = String(v).padStart(2, "0");
  const turn = (id, deg) => $id(id).style.transform = `rotate(${deg}deg)`;
  turn("hourHand", (parts.hours % 12) * 30 + parts.minutes / 2);
  turn("minuteHand", parts.minutes * 6);
  turn("secondHand", parts.seconds * 6);
  if (!left) $id("countTitle").textContent = doneText;
}
tick();
setInterval(tick, 1000);

// Picha isiyopatikana inafichwa badala ya kuonekana imevunjika.
document.querySelectorAll("img[data-fallback]").forEach(img => {
  const hide = () => img.replaceWith(Object.assign(document.createElement("div"),
    { className: "no-photo", textContent: "C25" }));
  img.addEventListener("error", hide);
  if (img.complete && !img.naturalWidth) hide();
});

$id("studentSearch").addEventListener("input", e => {
  const q = e.target.value.toLowerCase();
  document.querySelectorAll("#studentGrid .person-card").forEach(c => {
    c.hidden = !c.querySelector("h3").textContent.toLowerCase().includes(q);
  });
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
let installEvent;
addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  installEvent = e;
  $id("installApp").hidden = false;
});
$id("installApp").addEventListener("click", () => { installEvent.prompt(); $id("installApp").hidden = true; });
