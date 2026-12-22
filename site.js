"use strict";

const page = document.documentElement;
const menu = document.querySelector("#menu");
const navigation = document.querySelector("#navigation");
const theme = document.querySelector("#theme");
const accent = document.querySelector("#accent");
const cover = document.querySelector(".cover");

cover.addEventListener("pointermove", event => {
  const bounds = cover.getBoundingClientRect();
  cover.style.setProperty("--pointer-x", (event.clientX - bounds.left) + "px");
  cover.style.setProperty("--pointer-y", (event.clientY - bounds.top) + "px");
});

function setMenu(open) {
  menu.setAttribute("aria-expanded", open);
  navigation.classList.toggle("open", open);
}

menu.addEventListener("click", () => setMenu(!navigation.classList.contains("open")));
document.addEventListener("click", event => {
  if (!menu.contains(event.target)) setMenu(false);
});

function updateToolbar() {
  page.classList.toggle("scrolled", window.scrollY > 120);
}
updateToolbar();
window.addEventListener("scroll", updateToolbar, { passive: true });

function reflectPreferences() {
  theme.setAttribute("aria-pressed", page.dataset.theme === "dark");
  accent.setAttribute("aria-checked", page.dataset.accent !== "mono");
}

function setPreference(key, value) {
  page.dataset[key] = value;
  reflectPreferences();
  try { localStorage.setItem(key, value); } catch {}
}
reflectPreferences();
theme.addEventListener("click", () => setPreference("theme", page.dataset.theme === "dark" ? "light" : "dark"));
accent.addEventListener("click", () => setPreference("accent", page.dataset.accent === "mono" ? "coral" : "mono"));

const beijingTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Shanghai", hour: "2-digit", minute: "2-digit"
});

function updateClock() {
  const now = new Date();
  const minutes = 480 + now.getTimezoneOffset();
  const hours = Math.floor(Math.abs(minutes) / 60);
  const remainder = Math.abs(minutes) % 60;
  const delta = (hours ? hours + "h " : "") + (remainder ? remainder + "m " : "");
  document.querySelector("#local-time").textContent = beijingTime.format(now);
  document.querySelector("#difference").textContent = "// " +
    (minutes ? delta + (minutes > 0 ? "ahead" : "behind") : "same time");
}
updateClock();
setInterval(updateClock, 10000);

const email = document.querySelector("#email");
const toast = document.querySelector(".toast");
let dismissToast;
document.querySelector("#copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(email.textContent);
    toast.textContent = "Email copied";
  } catch {
    const selection = window.getSelection();
    selection.selectAllChildren(email);
    toast.textContent = "Email selected. Press Copy.";
  }
  clearTimeout(dismissToast);
  dismissToast = setTimeout(() => { toast.textContent = ""; }, 2200);
});

const palette = document.querySelector("#palette");
const query = palette.querySelector("input");
const experience = palette.querySelector('a[href="#experience"]');
const employers = [...document.querySelectorAll("#experience .entry")].map(entry => {
  const link = experience.cloneNode(true);
  link.href = "#" + entry.id;
  link.lastChild.textContent = " " + entry.querySelector("h3").lastChild.textContent;
  link.addEventListener("click", () => { entry.querySelector("details").open = true; });
  return link;
});
experience.after(...employers);
const commands = [...palette.querySelectorAll("nav a, nav button")];
let matches = commands;
let selected = 0;

function selectCommand(index) {
  commands.forEach(command => command.classList.remove("selected"));
  if (!matches.length) return;
  selected = (index + matches.length) % matches.length;
  matches[selected].classList.add("selected");
  matches[selected].scrollIntoView({ block: "nearest" });
}

function filterCommands() {
  const term = query.value.toLowerCase().trim();
  matches = commands.filter(command => {
    command.hidden = !command.textContent.toLowerCase().includes(term);
    return !command.hidden;
  });
  palette.querySelector("p").hidden = matches.length > 0;
  selectCommand(0);
}

function openSearch() {
  setMenu(false);
  query.value = "";
  palette.showModal();
  filterCommands();
}

if (!/Mac|iPhone|iPad/.test(navigator.platform)) document.querySelector("#modifier").textContent = "Ctrl";
document.querySelector("#search").addEventListener("click", openSearch);
palette.querySelector(".search-row button").addEventListener("click", () => palette.close());
query.addEventListener("input", filterCommands);
palette.addEventListener("click", event => {
  const command = event.target.closest("nav a, nav button");
  if (command || event.target === palette) palette.close();
  if (command?.dataset.action) document.getElementById(command.dataset.action).click();
});
palette.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    event.preventDefault();
    palette.close();
  } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    query.focus();
    selectCommand(selected + (event.key === "ArrowDown" ? 1 : -1));
  } else if (event.target === query && event.key === "Enter") {
    matches[selected]?.click();
  }
});
document.addEventListener("keydown", event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    if (palette.open) palette.close();
    else openSearch();
  }
  if (event.key === "Escape" && navigation.classList.contains("open")) {
    setMenu(false);
    menu.focus();
  }
});

function renderContributions() {
  const year = 2026;
  const firstDay = Date.UTC(year, 0, 1);
  const firstWeekday = new Date(firstDay).getUTCDay();
  const counts = Array(365).fill(0);
  const firstContribution = Date.parse("2026-07-07");
  const dailyCounts = [
    2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 5, 0, 5, 4, 9,
    6, 9, 6, 4, 20, 8, 0, 0, 4, 2, 15, 8, 1, 1, 0, 0, 1, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 3, 54, 64, 67, 121, 52, 0, 7, 15, 6, 9, 7, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 3, 0, 0, 0, 31, 12, 14, 7,
    0, 0, 2, 4, 6, 5, 1, 0, 0, 3, 0, 0, 4, 7, 1, 0, 1, 6,
    8, 6, 4, 1, 0, 7, 3
  ];
  counts.splice((firstContribution - firstDay) / 86400000, dailyCounts.length, ...dailyCounts);
  const marks = counts.map((count, day) => {
    const date = new Date(firstDay + day * 86400000);
    const column = Math.floor((day + firstWeekday) / 7);
    const left = column * 14;
    const top = 24 + date.getUTCDay() * 14;
    const level = Math.ceil(count / 31);
    const label = date.getUTCDate() === 1
      ? `<text x="${left}" y="15">${date.toUTCString().slice(8, 11)}</text>` : "";
    return label + `<rect x="${left}" y="${top}" width="11" height="11" data-level="${level}">
      <title>${date.toISOString().slice(0, 10)} · ${count} contribution${count === 1 ? "" : "s"}</title></rect>`;
  });
  const calendar = document.querySelector(".calendar");
  calendar.innerHTML = '<svg viewBox="0 0 740 120" aria-hidden="true">' + marks.join("") + '</svg>';
  calendar.scrollLeft = calendar.scrollWidth;
}
renderContributions();

let collapsed = [];
window.addEventListener("beforeprint", () => {
  collapsed = [...document.querySelectorAll("details:not([open])")];
  collapsed.forEach(item => { item.open = true; });
});
window.addEventListener("afterprint", () => {
  collapsed.forEach(item => { item.open = false; });
});
