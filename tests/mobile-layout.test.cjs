const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');

const html = readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const start = html.indexOf('/* Short screens must scroll in document order');
assert.ok(start >= 0, 'mobile layout overrides must follow the desktop CSS');
const end = html.indexOf('</style>', start);
const css = html.slice(start, end);

test('short landscape uses separate rows for HUD, playfield and navigation', () => {
  const landscape = css.slice(css.lastIndexOf('@media'));
  assert.match(landscape, /\(min-width:601px\).*\(max-height:520px\)/);
  assert.match(landscape, /grid-template-rows:auto auto auto/);
  assert.match(landscape, /\.hero-hud \{grid-column:1;grid-row:1\}/);
  assert.match(landscape, /\.exploration-stage \{grid-column:1\/-1;grid-row:2\}/);
  assert.match(landscape, /\.game-nav \{grid-column:1\/-1;grid-row:3\}/);
  assert.match(landscape, /\.support-badge \{[^}]*width:auto/);
});

test('mobile targets have room to tap and battle panels scroll', () => {
  assert.match(css, /\.enemy-target \{min-height:44px\}/);
  assert.match(css, /\.command-grid \.action \{min-width:0;min-height:44px/);
  assert.match(css, /\.nav-item \{min-width:0;min-height:44px/);
  assert.match(css, /\.job-detail-mode \.job-detail \{overflow:auto/);
  assert.match(css, /\.overlay-panel>\.actions \{position:static\}/);
  assert.match(css, /env\(safe-area-inset-bottom\)/);
});
