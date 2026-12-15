import { site, works, history, certifications, techStack } from "./data.js";

const PAGES = ["home", "works", "history", "certifications"];
const LABEL = { home: "Home", works: "Works", history: "History", certifications: "Certifications" };

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const ghIcon =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.38 7.86 10.9.58.1.79-.25.79-.56v-2c-3.2.7-3.87-1.37-3.87-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.69 1.25 3.35.96.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.16 1.18a10.9 10.9 0 0 1 5.76 0c2.19-1.49 3.16-1.18 3.16-1.18.62 1.59.23 2.76.11 3.05.74.8 1.18 1.83 1.18 3.08 0 4.41-2.69 5.38-5.25 5.67.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z"/></svg>';

/* ---------- render ---------- */
function render() {
  document.getElementById("topnav").innerHTML = PAGES.map(
    (p) => `<a href="#/${p === "home" ? "" : p}" data-nav="${p}">${LABEL[p]}</a>`
  ).join("");

  const home = `
    <section class="page home" data-page="home" aria-label="Home">
      <div class="home-main">
        <header>
          <h1 class="name">${esc(site.name)}</h1>
          <p class="subtitle">- ${esc(site.subtitle)}</p>
        </header>
        <div>
          <ul class="menu">
            ${PAGES.map((p) => `<li><a href="#/${p === "home" ? "" : p}">${LABEL[p]}</a></li>`).join("")}
          </ul>
          <div class="home-foot">
            <p class="profile"><b>Profile</b>${esc(site.profile)}</p>
            <a class="gh" href="${esc(site.github)}" target="_blank" rel="noopener" aria-label="GitHub">${ghIcon}</a>
          </div>
        </div>
      </div>
    </section>`;

  const worksHtml = works
    .map(
      (w, i) => `
      <article class="work">
        <span class="work-idx">${String(i + 1).padStart(2, "0")}</span><br>
        <a class="work-title" href="${esc(w.url)}" target="_blank" rel="noopener">${esc(w.title)}<span>↗</span></a>
        <p class="work-desc">${esc(w.description)}</p>
        <p class="work-tags">${w.tags.map(esc).join(" / ")}</p>
      </article>`
    )
    .join("");

  const sub = (id, body) => `
    <section class="page sub" data-page="${id}" aria-label="${LABEL[id]}">
      <h1 class="title">${LABEL[id]}</h1>
      <div class="sub-body">${body}</div>
    </section>`;

  const historyHtml = `<ul class="timeline">${history
    .map((h) => `<li><span class="t-date">${esc(h.date)}</span><span class="t-text">${esc(h.text)}</span></li>`)
    .join("")}</ul>`;

  const certHtml = `
    <div class="block"><p class="label">Certifications</p>
      <ul class="list">${certifications.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></div>
    <div class="block"><p class="label">Tech Stack</p>
      <p class="stack">${techStack.map((t) => `<span>${esc(t)}</span>`).join("")}</p></div>`;

  document.getElementById("app").innerHTML =
    home + sub("works", worksHtml) + sub("history", historyHtml) + sub("certifications", certHtml);
}

/* ---------- routing ---------- */
let space = null;
let current = null;

function pageFromHash() {
  const p = location.hash.replace(/^#\/?/, "").toLowerCase();
  return PAGES.includes(p) ? p : "home";
}

function route() {
  const page = pageFromHash();
  if (page === current) return;
  current = page;
  document.body.dataset.page = page;
  document.title = page === "home" ? site.name : `${LABEL[page]} — ${site.name}`;
  document.querySelectorAll(".page").forEach((el) => {
    const on = el.dataset.page === page;
    el.classList.toggle("active", on);
    el.toggleAttribute("inert", !on);
    if (on) el.scrollTop = 0;
  });
  document.querySelectorAll("[data-nav]").forEach((a) => {
    if (a.dataset.nav === page) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  space?.goTo(page);
}

/* ---------- view only ---------- */
const toggle = document.getElementById("viewToggle");
function setViewOnly(on) {
  document.body.classList.toggle("view-only", on);
  toggle.setAttribute("aria-pressed", String(on));
  toggle.textContent = on ? "Exit" : "View Only";
  space?.setViewOnly(on);
}
toggle.addEventListener("click", () => setViewOnly(!document.body.classList.contains("view-only")));
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.classList.contains("view-only")) setViewOnly(false);
});

/* ---------- boot ---------- */
render();
route();
addEventListener("hashchange", route);

(async () => {
  try {
    const { createSpace } = await import("./space.js");
    space = await createSpace(document.getElementById("space"));
    space.goTo(current, true);
    space.setViewOnly(document.body.classList.contains("view-only"));
  } catch (err) {
    // WebGL / CDN が使えない場合も、黒背景のままサイトは通常通り閲覧できます。
    console.warn("3D background disabled:", err);
    toggle.hidden = true;
  }
})();
