import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { scenarios } from '../src/data/scenarios.ts'
import { isPlayableMapPosition, mapPosition } from '../src/mapCoordinates.ts'

test('five SECTOR-H scenarios preserve the selected round clock, core, economy and outcome', () => {
  assert.deepEqual(scenarios.map(scenario => scenario.round.number), [21, 19, 9, 3, 8])
  assert.deepEqual(scenarios.map(scenario => scenario.round.timeRemaining), ['0:45', '0:05', '0:30', '0:41', '1:14'])
  assert.deepEqual(scenarios.map(scenario => scenario.matchMeta.mapName), Array(5).fill('SECTOR-H'))
  assert.deepEqual(scenarios.map(scenario => scenario.core.status), ['planted', 'dropped', 'carried', 'planted', 'dropped'])
  assert.deepEqual(scenarios.map(scenario => [scenario.round.survivors.ally, scenario.round.survivors.enemy]), [[5, 5], [4, 4], [5, 4], [5, 3], [3, 5]])
  assert.deepEqual(scenarios.map(scenario => scenario.round.phase), ['POST-PLANT', 'LIVE', 'LIVE', 'POST-PLANT', 'LIVE'])
  assert.deepEqual(scenarios.map(scenario => scenario.matchMeta.winner), ['NRG', 'Cloud9', 'Cloud9', 'Cloud9', 'NRG'])
  assert.deepEqual(scenarios.map(scenario => [scenario.economy.ally.loadoutValue, scenario.economy.enemy.loadoutValue]), [
    [7600, 23550], [19850, 23550], [21700, 19200], [18600, 21350], [21500, 19650],
  ])
})

test('all displayed marker and core positions stay on tactical map lanes', () => {
  for (const scenario of scenarios) {
    assert.ok(scenario.markers.length >= 8)
    assert.ok(scenario.markers.some(marker => marker.waypoints.some((point, index) => index > 0 && (point.x !== marker.waypoints[index - 1].x || point.y !== marker.waypoints[index - 1].y))))
    for (const marker of scenario.markers) {
      assert.ok(marker.waypoints.length >= 3 && marker.waypoints.length <= 4, `${scenario.round.number}: ${marker.label}`)
      for (const point of marker.waypoints) assert.ok(isPlayableMapPosition(mapPosition(point)), `${scenario.round.number}: ${marker.label}`)
    }
    assert.ok(isPlayableMapPosition(mapPosition(scenario.core.position)))
    assert.ok(scenario.core.status !== 'carried' || scenario.core.carrier)
  }
})

test('each call set contains four distinct quality tiers and factual post-decision feedback', () => {
  for (const scenario of scenarios) {
    assert.deepEqual(scenario.choices.map(choice => choice.rating).sort(), ['blunder', 'optimal', 'risky', 'viable'])
    assert.ok(scenario.choices.every(choice => choice.labelEn.length <= 32 && choice.labelJa.length <= 22))
    assert.ok(scenario.choices.every(choice => !/push alone for picks/i.test(choice.labelEn)))
    assert.ok(scenario.matchMeta.followupEn.length > 30)
    assert.ok(scenario.matchMeta.roundOutcomeEn.includes(scenario.matchMeta.winner))
  }
})

test('tactical feed facts and timestamps agree with each decision state', () => {
  const [round21, round19, round9, round3, round8] = scenarios
  assert.equal(round21.feed[0].timestamp, 'T+0.0s')
  assert.match(round21.feed[0].en, /s0m planted the core/)
  assert.match(round21.feed[0].ja, /s0mが東側サイトにコアを設置/)

  assert.equal(round19.feed[0].timestamp, 'T+0.0s')
  assert.match(round19.feed[0].en, /mitch eliminated Verno; the core was dropped/)
  assert.match(round19.feed[0].ja, /mitchがVernoを倒し、コアが落下/)
  assert.equal(round19.core.status, 'dropped')

  assert.equal(round9.feed[0].timestamp, 'T+0.0s')
  assert.match(round9.feed[0].en, /mitch dropped the core; v1c picked it up/)
  assert.equal(round9.core.status, 'carried')
  assert.equal(round9.core.carrier, 'v1c')
  assert.match(round9.feed[0].ja, /mitchがコアを落とし、v1cが拾った/)

  assert.equal(round3.feed[0].timestamp, 'T-3.5s')
  assert.equal(round3.feed[1].timestamp, 'T+0.0s')
  assert.match(round3.feed[0].en, /v1c planted the core/)
  assert.match(round3.feed[1].en, /v1c eliminated s0m/)
  assert.match(round3.feed[0].ja, /v1cが東側サイトにコアを設置/)
  assert.match(round3.feed[1].ja, /v1cがs0mを倒した/)

  assert.equal(round8.feed[0].timestamp, 'T+0.0s')
  assert.match(round8.feed[0].en, /Verno eliminated mitch; the core dropped at his position/)
  assert.match(round8.feed[0].ja, /Vernoがmitchを倒し、mitchの位置にコアが落下/)
  assert.equal(round8.core.status, 'dropped')
  assert.equal(round8.core.carrier, null)
  assert.equal(round8.round.survivors.ally, 3)
  assert.equal(round8.round.survivors.enemy, 5)
  assert.doesNotMatch(round8.matchMeta.followupEn, /Immediately after the snapshot/)
  assert.match(round8.matchMeta.followupJa, /判断時刻にVernoがmitchを倒し、コアが落下/)
  assert.ok(round8.choices.every(choice => !/carrier|carried|運搬者|所持者/i.test(`${choice.rationaleEn} ${choice.rationaleJa}`)))
  for (const scenario of scenarios) {
    for (const entry of scenario.feed) {
      const offset = Number(entry.timestamp.match(/^T([+-])(\d+\.\d+)s$/)?.[2]) * (entry.timestamp.includes('-') ? -1 : 1)
      assert.ok(Number.isFinite(offset) && offset <= 0, `R${scenario.round.number}: ${entry.timestamp} must not be after the decision`)
    }
  }
})

test('desktop recommendation is localized and visible only below 900px', async () => {
  const [component, stylesheet] = await Promise.all([
    readFile(new URL('../src/Game.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/challenge.css', import.meta.url), 'utf8'),
  ])
  assert.match(component, /Best played on a desktop browser/)
  assert.match(component, /PCブラウザでのプレイを推奨します/)
  assert.match(stylesheet, /\.desktop-recommendation\s*\{\s*display:\s*none;/)
  assert.match(stylesheet, /@media\s*\(max-width:\s*899px\)\s*\{\s*\.desktop-recommendation\s*\{\s*display:\s*block;/)
})

test('app source and HTML metadata use original map and objective terms', async () => {
  const paths = ['../src/Game.tsx', '../src/challenge.css', '../src/data/scenarios.ts', '../index.html']
  const files = await Promise.all(paths.map(path => readFile(new URL(path, import.meta.url), 'utf8')))
  const prohibited = [
    [118, 97, 108, 111, 114, 97, 110, 116],
    [102, 114, 97, 99, 116, 117, 114, 101],
    [115, 112, 105, 107, 101],
    [12449, 12532, 12521, 12531, 12488],
    [12501, 12521, 12463, 12481, 12515, 12540],
    [12473, 12497, 12452, 12463],
  ].map(characters => String.fromCodePoint(...characters))

  for (const file of files) {
    for (const term of prohibited) assert.equal(file.toLowerCase().includes(term.toLowerCase()), false)
  }
})