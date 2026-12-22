"use strict";

const controls = document.querySelector(".sheet-controls");
const sheetPicker = controls.querySelector("select");
const position = controls.querySelector(".sheet-position");
const [previousSheet, nextSheet] = controls.querySelectorAll("button");
const sheets = document.querySelectorAll(".sheet");
const reviewFilter = document.querySelector(".review-filter");
const changesOnly = reviewFilter.querySelector("input");

function showSheet(index) {
  const total = sheetPicker.options.length;
  sheetPicker.selectedIndex = (index + total) % total;
  position.textContent = (sheetPicker.selectedIndex + 1) + " / " + total;
  for (const sheet of sheets) sheet.hidden = sheet.id !== sheetPicker.value;
}

function filterFindings() {
  for (const row of document.querySelectorAll("#findings tbody tr")) {
    row.hidden = changesOnly.checked && !row.querySelector(".changed");
  }
}

sheetPicker.addEventListener("change", () => showSheet(sheetPicker.selectedIndex));
previousSheet.addEventListener("click", () => showSheet(sheetPicker.selectedIndex - 1));
nextSheet.addEventListener("click", () => showSheet(sheetPicker.selectedIndex + 1));
changesOnly.addEventListener("change", filterFindings);

showSheet(sheetPicker.selectedIndex);
filterFindings();
controls.hidden = false;
reviewFilter.hidden = false;
