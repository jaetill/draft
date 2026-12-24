import { readFileSync } from 'node:fs';

import { test, expect } from '@playwright/test';

// players.json is downloaded at build time and not committed, so make a small
// one out of the committed rankings.
const rankings = JSON.parse(readFileSync('public/data/rankings.json', 'utf8'));
const players = Object.fromEntries(
  Object.entries(rankings.players).map(([id, { name, position, overall }]) => [
    id,
    { id, name, position, team: 'KC', fantasy_positions: [position], search_rank: overall },
  ]),
);

test('runs a mock draft: jump to my turn, pick a player, reset', async ({ page }) => {
  const problems = [];
  page.on('pageerror', (err) => problems.push(`uncaught: ${err.message}`));
  await page.route('**/data/players.json', (route) => route.fulfill({ json: players }));
  await page.route(
    (url) => url.hostname !== 'localhost',
    (route) => {
      problems.push(`unexpected request: ${route.request().url()}`);
      return route.abort();
    },
  );
  await page.goto('/');

  // Slot 5 always has opponents picking first, whatever the league file says.
  await page.locator('#slot-select').selectOption('5');
  await page.getByRole('button', { name: 'auto-pick to my turn' }).click();
  await expect(page.locator('#clock')).toContainText("YOU'RE UP");

  const pick = page.locator('#recommendations .rec-item.draftable').first();
  const playerId = await pick.getAttribute('data-player-id');
  await pick.click();
  await expect(page.locator('#roster')).toContainText(players[playerId].name);

  await page.getByRole('button', { name: 'reset' }).click();
  await expect(page.locator('#roster')).not.toContainText(players[playerId].name);
  expect(problems).toEqual([]);
});
