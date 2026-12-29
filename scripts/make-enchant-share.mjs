/**
 * Draws public/enchant-finder-share.png, the 1200 by 630 card a messaging app
 * shows for a pasted /enchant-finder link. The page is a static file, so its
 * card is too. It borrows the page's own icons, and its look is the transmog
 * planner's card (src/components/transmog/ShareCard.tsx).
 *
 *   npm i -D playwright && npx playwright install chromium
 *   node scripts/make-enchant-share.mjs
 */
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const { chromium } = createRequire(import.meta.url)("playwright");
const page = readFileSync("public/enchant-finder.html", "utf8");

const slots = ["Weapon", "2H weapon", "Shield", "Off-hand", "Neck", "Cloak", "Chest", "Bracer", "Gloves", "Boots"];
const cells = [
  ["Stamina", ["+10", "Vendor", 1], ["+8", "Trainer", 1], ["+6", "Trainer", 1]],
  ["Intellect", ["+10", "Mob", 3], ["+8", "Trainer", 1], ["+6", "Trainer", 1]],
  ["Absorb", ["+50", "Favor", 2], ["+25", "Trainer", 1], ["+10", "Trainer", 1]],
];
const bullets = [["#1eff00", "Pick a slot or compare one stat"], ["#0070dd", "See how hard each formula is to get"], ["#a335ee", "Find the vendor, mob or dungeon"]];

const html = `<!DOCTYPE html><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Marcellus"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;padding:18px;background:#0b0a08;color:#ece3cf;font-family:Marcellus,Georgia,serif}
.card{height:100%;border:2px solid #5b4a2a;padding:0 50px 0 56px;display:flex;align-items:center;justify-content:space-between}
.left{width:530px}.k{font-size:24px;letter-spacing:6px;color:#a59880}h1{font-size:80px;line-height:1;font-weight:400;color:#ffd100;margin:14px 0 24px}
.h{font-size:40px;line-height:1.15;margin-bottom:30px}.b{display:flex;align-items:center;gap:20px;font-size:28px;margin-top:14px}.b i{width:16px;height:16px;transform:rotate(45deg)}
.u{font-size:22px;color:#a59880;letter-spacing:1px;margin-top:36px}
.pane{width:500px;padding:26px;background:#15120d;border:2px solid #b08f4a;border-radius:8px;box-shadow:0 0 0 6px #0b0a08,0 0 0 8px #5b4a2a}
.s{display:grid;grid-template-columns:repeat(5,1fr);gap:10px}.s div{height:80px;display:grid;place-items:center;background:#070605;border:2px solid #3a3022;border-radius:6px}.s .on{border-color:#ffd100}.s svg{width:50px;height:50px}
.r{display:grid;grid-template-columns:100px repeat(3,1fr);gap:8px;margin-top:10px;align-items:center;font-size:22px}.s+.r{margin-top:24px}
.c{height:78px;border-radius:5px;display:grid;align-content:center;text-align:center;color:#fff;font:18px system-ui,sans-serif}.c b{font-size:28px;line-height:1.1}
.e1{background:#12594f}.e2{background:#6a4d0c}.e3{background:#74303b}</style>
<div class="card"><div class="left"><div class="k">WOW FOREVER</div><h1>Enchant Finder</h1><div class="h">The best enchant for every slot.</div>
${bullets.map(([c, t]) => `<div class="b"><i style="background:${c}"></i>${t}</div>`).join("")}<div class="u">cameronspilker.com/enchant-finder</div></div>
<div class="pane"><div class="s" id="s"></div>${cells.map(([l, ...cs]) => `<div class="r">${l}${cs.map(([v, w, e]) => `<div class="c e${e}"><b>${v}</b>${w}</div>`).join("")}</div>`).join("")}</div></div>`;

const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
// The page's own icons, read from its slot buttons.
await tab.setContent(page, { waitUntil: "load" });
const icons = await tab.$$eval("#sl svg", (all) => all.map((svg) => svg.outerHTML));
await tab.setContent(html, { waitUntil: "load" });
await tab.evaluate(([icons, on]) => {
  document.getElementById("s").innerHTML = icons.map((svg, i) => `<div class="${i === on ? "on" : ""}">${svg}</div>`).join("");
}, [icons, slots.indexOf("Chest")]);
await tab.evaluate(() => document.fonts.ready);
await tab.screenshot({ path: "public/enchant-finder-share.png" });
await browser.close();
