"use strict";

const page = document.documentElement;
const menu = document.querySelector("#menu");
const navigation = document.querySelector("#navigation");
const theme = document.querySelector("#theme");
const accent = document.querySelector("#accent");
const cover = document.querySelector(".cover");
const languageButtons = document.querySelectorAll("#language button");
const isChinese = () => page.lang === "zh-CN";

if (location.protocol === "file:") {
  for (const link of document.querySelectorAll('a[href^="projects/"], a[href^="../"]')) {
    if (link.pathname.endsWith("/")) link.pathname += "index.html";
  }
}
if (location.hash === "#cq-workflow" && !document.getElementById("cq-workflow")) {
  location.replace(document.querySelector('a[href$="#cq-workflow"]').href);
}

const pauseIntro = document.querySelector("#pause-intro");
pauseIntro?.addEventListener("click", () => {
  const intro = pauseIntro.closest(".intro");
  const paused = intro.classList.toggle("paused");
  pauseIntro.setAttribute("aria-pressed", paused);
  if (paused) {
    const pairs = intro.querySelectorAll(".intro-pair");
    for (const pair of pairs) {
      const [cycle] = pair.getAnimations();
      const interval = cycle.effect.getTiming().duration / pairs.length;
      cycle.currentTime = Math.floor(cycle.currentTime / interval) * interval;
    }
  }
});

const stack = document.querySelector("#stack");
const pauseStack = document.querySelector("#pause-stack");
for (const row of stack?.querySelectorAll(".tool-row") ?? []) {
  const copy = row.querySelector(".tools").cloneNode(true);
  copy.setAttribute("aria-hidden", "true");
  row.append(copy);
}
stack?.classList.add("scrolling");
pauseStack?.addEventListener("click", () => {
  pauseStack.setAttribute("aria-pressed", stack.classList.toggle("paused"));
});

cover?.addEventListener("pointermove", event => {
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
  const delta = (hours ? hours + (isChinese() ? " 小时" : "h ") : "") +
    (remainder ? remainder + (isChinese() ? " 分钟" : "m ") : "");
  document.querySelector("#local-time").textContent = beijingTime.format(now);
  const difference = document.querySelector("#difference");
  if (isChinese()) {
    difference.textContent = "// " + (minutes ? (minutes > 0 ? "快 " : "慢 ") + delta : "无时差");
  } else {
    difference.textContent = "// " + (minutes ? delta + (minutes > 0 ? "ahead" : "behind") : "same time");
  }
}
if (document.querySelector("#local-time")) setInterval(updateClock, 10000);

const email = document.querySelector("#email");
const toast = document.querySelector(".toast");
let dismissToast;
document.querySelector("#copy")?.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(email.textContent);
    toast.textContent = isChinese() ? "邮箱地址已复制" : "Email copied";
  } catch {
    const selection = window.getSelection();
    selection.selectAllChildren(email);
    toast.textContent = isChinese() ? "已选中邮箱地址，请复制。" : "Email selected. Press Copy.";
  }
  clearTimeout(dismissToast);
  dismissToast = setTimeout(() => { toast.textContent = ""; }, 2200);
});

document.querySelector("#copy-project")?.addEventListener("click", async () => {
  const url = document.querySelector('link[rel="canonical"]').href;
  try {
    await navigator.clipboard.writeText(url);
    toast.textContent = isChinese() ? "已复制项目链接" : "Project link copied";
  } catch {
    toast.textContent = url;
  }
  clearTimeout(dismissToast);
  dismissToast = setTimeout(() => { toast.textContent = ""; }, 3000);
});

const palette = document.querySelector("#palette");
const query = palette.querySelector("input");
const experience = palette.querySelector('a[href="#experience"]');
const employers = [...document.querySelectorAll("#experience .entry")].map(entry => {
  const link = experience.cloneNode(true);
  link.href = "#" + entry.id;
  link.lastElementChild.replaceWith(entry.querySelector("h3").lastChild.cloneNode(true));
  link.addEventListener("click", () => { entry.querySelector("details").open = true; });
  return link;
});
experience?.after(...employers);
const commands = [...palette.querySelectorAll("nav a, nav button")];
const searchTerms = new Map(commands.map(command => [
  command, (command.textContent + " " + (command.querySelector("[data-zh]")?.dataset.zh || "")).toLowerCase()
]));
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
    command.hidden = !searchTerms.get(command).includes(term);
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

const calendar = document.querySelector(".calendar");
const contributionLink = document.querySelector(".activity a");
const contributionCache = "realityjunky:contributions";
const refreshPeriod = 15 * 60 * 1000;
let contributions = [];
let lastAttempt = 0;
let calendarStatus = "loading";
let refreshTimer;

function validateCalendar(days) {
  if (!Array.isArray(days) || days.length < 365 || days.length > 372) {
    throw new Error("Incomplete contribution calendar");
  }
  let previous;
  for (const { date, count, level } of days) {
    const time = Date.parse(date);
    if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date ||
        (previous !== undefined && time - previous !== 86400000) ||
        !Number.isSafeInteger(count) || count < 0 ||
        !Number.isInteger(level) || level < 0 || level > 4) {
      throw new Error("Invalid contribution data");
    }
    previous = time;
  }
  return days;
}

function renderContributions() {
  if (!contributions.length) {
    calendar.hidden = calendarStatus === "unavailable";
    calendar.setAttribute("aria-label", isChinese() ? "正在加载贡献记录" : "Loading contributions");
    contributionLink.textContent = isChinese() ? "在 GitHub 上查看贡献记录" : "View contributions on GitHub";
    return;
  }

  const first = new Date(contributions[0].date);
  const last = new Date(contributions.at(-1).date);
  const offset = first.getUTCDay();
  const width = Math.ceil((offset + contributions.length) / 7) * 14 - 3;
  const marks = contributions.map(({ date, count, level }, index) => {
    const day = new Date(date);
    const left = Math.floor((offset + index) / 7) * 14;
    const top = 24 + day.getUTCDay() * 14;
    const month = isChinese() ? (day.getUTCMonth() + 1) + "月" : day.toUTCString().slice(8, 11);
    const label = day.getUTCDate() === 1 && width - left >= 30
      ? `<text x="${left}" y="15">${month}</text>` : "";
    const daily = isChinese() ? count + " 次贡献" : count + (count === 1 ? " contribution" : " contributions");
    return label + `<rect x="${left}" y="${top}" width="11" height="11" data-level="${level}">
      <title>${date} · ${daily}</title></rect>`;
  });

  const count = contributions.reduce((sum, day) => sum + day.count, 0);
  const formatted = count.toLocaleString(page.lang);
  const total = isChinese() ? `过去一年在 GitHub 上贡献了 ${formatted} 次`
    : `${formatted} contribution${count === 1 ? "" : "s"} in the last year`;
  const format = new Intl.DateTimeFormat(page.lang, { dateStyle: "medium", timeZone: "UTC" });
  const range = format.formatRange(first, last);
  const notice = calendarStatus === "cached" ? (isChinese() ? "（缓存）" : " (cached)") : "";
  contributionLink.textContent = total + notice;
  contributionLink.title = `GitHub · ${range}`;
  calendar.setAttribute("aria-label", `${total} · ${range}${notice}`);
  calendar.hidden = false;
  calendar.innerHTML = `<svg viewBox="0 0 ${width} 120" aria-hidden="true">${marks.join("")}</svg>`;
  document.querySelector(".legend").hidden = false;
}

async function refreshContributions() {
  if (document.hidden) return;
  clearTimeout(refreshTimer);
  const remaining = refreshPeriod - (Date.now() - lastAttempt);
  if (remaining > 0) {
    refreshTimer = setTimeout(refreshContributions, remaining);
    return;
  }
  lastAttempt = Date.now();
  refreshTimer = setTimeout(refreshContributions, refreshPeriod);
  try {
    const response = await fetch("https://github-contributions-api.jogruber.de/v4/realityjunky?y=last", {
      credentials: "omit", referrerPolicy: "no-referrer", cache: "no-store", signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error("Contribution feed unavailable");
    const data = await response.json();
    contributions = validateCalendar(data.contributions);
    calendarStatus = "ready";
    try { localStorage.setItem(contributionCache, JSON.stringify(contributions)); } catch {}
  } catch {
    calendarStatus = contributions.length ? "cached" : "unavailable";
  }
  renderContributions();
}

if (calendar) {
  try {
    const saved = localStorage.getItem(contributionCache);
    if (saved) {
      contributions = validateCalendar(JSON.parse(saved));
      calendarStatus = "cached";
    }
  } catch {}
  refreshContributions();
  document.addEventListener("visibilitychange", refreshContributions);
}

const translations = [...document.querySelectorAll("[data-zh]")].map(element => ({
  element, english: element.textContent, chinese: element.dataset.zh
}));
const translatedAttributes = ["aria-label", "title", "placeholder", "content", "href", "alt", "src"].flatMap(name =>
  [...document.querySelectorAll(`[data-zh-${name}]`)].map(element => ({
    element, name, english: element.getAttribute(name), chinese: element.getAttribute(`data-zh-${name}`)
  }))
);

function setLanguage(language) {
  page.lang = language;
  for (const button of languageButtons) button.setAttribute("aria-pressed", button.lang === language);
  for (const { element, english, chinese } of translations) {
    element.textContent = isChinese() ? chinese : english;
  }
  for (const { element, name, english, chinese } of translatedAttributes) {
    element.setAttribute(name, isChinese() ? chinese : english);
  }
  toast.textContent = "";
  if (document.querySelector("#local-time")) updateClock();
  if (calendar) renderContributions();
}

for (const button of languageButtons) {
  button.addEventListener("click", () => {
    if (button.lang === page.lang) return;
    setLanguage(button.lang);
    try { localStorage.setItem("language", page.lang); } catch {}
  });
}
setLanguage(page.lang);

let collapsed = [];
window.addEventListener("beforeprint", () => {
  collapsed = [...document.querySelectorAll("details:not([open])")];
  collapsed.forEach(item => { item.open = true; });
});
window.addEventListener("afterprint", () => {
  collapsed.forEach(item => { item.open = false; });
});
