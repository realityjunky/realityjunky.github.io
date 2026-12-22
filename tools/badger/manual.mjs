import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const snapshot = new URL('./cq.json', import.meta.url);

export async function readManual(requireBadger, file) {
  if (!file) return JSON.parse(await readFile(snapshot, 'utf8'));
  const { chromium } = requireBadger('playwright');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ javaScriptEnabled: false });
    await page.route('**/*', route => route.abort());
    await page.setContent(await readFile(file, 'utf8'));
    const manual = await page.evaluate(() => ({
      version: document.title.match(/Generation (\d+\.\d+\.\d+)/)?.[1],
      skills: [...document.querySelectorAll('#skills article.skill')].map(article => ({
        name: article.querySelector('h3 code').textContent,
        notes: [...article.querySelectorAll(':scope > p')].slice(0, 3).map(item => item.textContent.trim())
      })),
      nodes: [...document.querySelectorAll('#node-index .map-row')].map(row => ({
        id: row.dataset.node,
        label: row.querySelector('dt').textContent.trim(),
        description: row.querySelector('dd').textContent.split(' · ').slice(1).join(' · ').trim()
      }))
    }));
    assert.ok(manual.version);
    assert.equal(new Set(manual.skills.map(skill => skill.name)).size, 10);
    assert.equal(new Set(manual.nodes.map(node => node.id)).size, 45);
    assert.ok(manual.nodes.every(node => node.label && node.description));
    assert.doesNotMatch(JSON.stringify(manual), /https?:|[a-z]:\\\\|\/(?:Users|home)\/|[\da-f]{32}/i);
    await writeFile(snapshot, JSON.stringify(manual, null, 2) + '\n');
    return manual;
  } finally {
    await browser.close();
  }
}
