import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

// Local hackathon use only: never commit or distribute the generated extract.
const root = resolve(process.env.STL_DATA_DIR ?? '../stl-hackathon-2026-grid-starter')
function parseCsv(csv) {
  const rows = csv.trim().split(/\r?\n/).map(line => Array.from(line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g), match => (match[1] ?? match[2]).replaceAll('""', '"')))
  const headers = rows.shift()
  return rows.map(row => Object.fromEntries(headers.map((key, index) => [key, row[index]])))
}
const series = parseCsv(await readFile(resolve(root, 'val/series.csv'), 'utf8'))
  .find(row => row.series_id === '2748746')
if (!series) throw new Error('Series 2748746 (NRG vs Cloud9) not found in val/series.csv')
const games = parseCsv(await readFile(resolve(root, 'meta/games.csv'), 'utf8')).filter(game => game.title === 'val' && game.series_id === series.series_id)
const source = resolve(root, series.file)
const output = resolve('src/data/grid-extracted.json')
let c9 = null

function normalize(position, bounds) {
  if (!position || !bounds || !Number.isFinite(position.x) || !Number.isFinite(position.y)) return null
  const { min, max } = bounds
  if (!(max.x > min.x && max.y > min.y)) throw new Error('Invalid map bounds')
  return {
    x: Math.round(((position.x - min.x) / (max.x - min.x)) * 10000) / 10000,
    y: Math.round(((max.y - position.y) / (max.y - min.y)) * 10000) / 10000,
  }
}

function getPosition(player) {
  return player?.position ?? player?.game?.position ?? null
}

function playerAlive(player) {
  if (typeof player?.alive === 'boolean') return player.alive
  if (typeof player?.round?.alive === 'boolean') return player.round.alive
  if (typeof player?.game?.alive === 'boolean') return player.game.alive
  return null
}

function teamEconomy(team, key) {
  if (Number.isFinite(team[key])) return team[key]
  const players = team.players ?? []
  if (!players.length || !players.every(player => Number.isFinite(player[key]))) return null
  return players.reduce((sum, player) => sum + player[key], 0)
}

function stateGames(event) {
  const states = [
    ...(event.seriesState?.games ?? []),
    event.actor?.state,
    event.target?.state,
    ...(event.actor?.state?.games ?? []),
    ...(event.target?.state?.games ?? []),
  ]
  return states.filter(state => Array.isArray(state?.teams))
}

function updatePlayer(current, player, teamId, at, observations) {
  const id = player.id
  if (!id || !current.players.has(id)) return
  const state = current.players.get(id)
  const alive = playerAlive(player)
  if (typeof alive === 'boolean') state.alive = alive
  for (const key of ['money', 'loadoutValue', 'netWorth']) {
    const value = Number.isFinite(player[key]) ? player[key] : player.game?.[key]
    if (Number.isFinite(value)) {
      state[key] = value
      state.economyObservedAt[key] = at
    }
  }
  if (teamId) state.teamId = teamId
  const position = getPosition(player)
  const normalized = normalize(position, current.bounds)
  if (normalized) {
    state.position = position
    state.positionObservedAt = at
    observations.set(id, { id, label: state.label, team: state.teamId === c9 ? 'ally' : 'enemy', raw: { x: position.x, y: position.y }, position: normalized })
  }
}

function updateParticipant(current, part, at, observations) {
  if (part?.type !== 'player') return
  const player = current.players.get(part.id)
  if (!player) return
  const state = part.state ?? {}
  const game = state.game ?? {}
  const round = state.round ?? {}
  const alive = typeof round.alive === 'boolean' ? round.alive : typeof game.alive === 'boolean' ? game.alive : state.alive
  if (typeof alive === 'boolean') player.alive = alive
  for (const key of ['money', 'loadoutValue', 'netWorth']) {
    if (Number.isFinite(game[key])) {
      player[key] = game[key]
      player.economyObservedAt[key] = at
    }
  }
  const position = game.position ?? state.position
  const normalized = normalize(position, current.bounds)
  if (normalized) {
    player.position = position
    player.positionObservedAt = at
    observations.set(part.id, { id: part.id, label: player.label, team: player.teamId === c9 ? 'ally' : 'enemy', raw: { x: position.x, y: position.y }, position: normalized })
  }
}

function updateCore(current, event) {
  const type = event.type
  if ((type === 'player-pickedUp-item' || type === 'player-dropped-item') && event.target?.id === 'spike') {
    current.core = { status: type === 'player-pickedUp-item' ? 'carried' : 'dropped', carrier: type === 'player-pickedUp-item' ? event.actor?.state?.name ?? null : null, position: normalize(event.actor?.state?.game?.position, current.bounds) }
  } else if (type === 'player-completed-plantBomb') {
    current.core = { status: 'planted', carrier: null, position: normalize(event.actor?.state?.game?.position, current.bounds) }
  } else if (type === 'player-completed-defuseBomb' || type === 'player-completed-explodeBomb') {
    current.core = { ...current.core, status: type === 'player-completed-defuseBomb' ? 'defused' : 'exploded', carrier: null }
  }
}

function updateClock(current, event, gameStates, at) {
  const clocks = [event.actor?.state?.clock, event.target?.state?.clock, ...gameStates.map(game => game.clock)]
  const clock = clocks.find(value => Number.isFinite(value?.currentSeconds))
  if (clock) current.clock = { ...clock, observedAt: at }
}

function aliveCounts(current) {
  const counts = { ally: 0, enemy: 0 }
  for (const player of current.players.values()) {
    if (player.alive !== true) continue
    counts[player.teamId === c9 ? 'ally' : 'enemy']++
  }
  return counts
}

function roundStartEconomy(teams, teamMetadata = []) {
  const result = {}
  for (const team of teams) {
    const side = team.id === c9 ? 'ally' : 'enemy'
    const name = team.name ?? teamMetadata.find(metadata => metadata.id === team.id)?.name
    result[side] = { name, ...Object.fromEntries(['money', 'loadoutValue', 'netWorth'].map(key => [key, teamEconomy(team, key)])) }
  }
  return result
}

function updateRoundStartEconomy(current, event, gameStates, at, order) {
  if (event.type !== 'game-set-gameClock') return
  const states = [event.actor?.state, event.target?.state, ...gameStates]
  const game = states.find(state => Array.isArray(state?.teams) && state.clock?.currentSeconds === 100)
  if (!game) return
  const economy = roundStartEconomy(game.teams, current.teams)
  if (!['ally', 'enemy'].every(side => ['money', 'loadoutValue'].every(key => Number.isFinite(economy[side]?.[key])))) return
  current.roundStartEconomy = economy
  current.roundStartEconomyObservedAt = at
  current.roundStartEconomyOrder = order
}

function synchronizeSameTimestampClock(current, at) {
  if (current.clock?.observedAt !== at) return
  for (const item of current.events) {
    if (item.at === at) item.clock = { ...current.clock }
  }
}

function summarizeParticipant(current, part) {
  if (part?.type !== 'player') return null
  const player = current.players.get(part.id)
  if (!player) return null
  return {
    label: part.state?.name ?? player.label,
    team: player.teamId === c9 ? 'ally' : 'enemy',
    position: normalize(part.state?.game?.position, current.bounds),
  }
}

function recordCategory(item) {
  if (item.type === 'player-completed-plantBomb') return 'planted'
  if (item.type === 'player-dropped-item' && item.itemId === 'spike') return 'dropped'
  if (item.type === 'player-pickedUp-item' && item.itemId === 'spike' && item.coreBefore === 'dropped') return 'recovered'
  if (item.type !== 'player-killed-player') return null
  const { ally, enemy } = item.aliveCounts
  if (Number.isInteger(ally) && Number.isInteger(enemy) && ally - enemy >= 2 && enemy > 0) return 'ally_advantage'
  if (Number.isInteger(ally) && Number.isInteger(enemy) && enemy - ally >= 2 && ally > 0) return 'enemy_advantage'
  return null
}

function selectSampleSnapshots(snapshots, start, end) {
  const eligible = snapshots.filter(snapshot => snapshot.time >= start && snapshot.time <= end && snapshot.positions.size > 0).sort((a, b) => a.time - b.time)
  if (eligible.length <= 4) return eligible
  const selected = []
  for (let index = 0; index < 4; index++) {
    const snapshot = eligible[Math.round(index * (eligible.length - 1) / 3)]
    if (selected.at(-1)?.time !== snapshot.time) selected.push(snapshot)
  }
  return selected
}

function buildCandidate(current, item, category, roundWinner, winType) {
  const end = Date.parse(item.at)
  const start = end - 5000
  const groupedSnapshots = new Map()
  for (const observed of current.snapshots.filter(snapshot => snapshot.time >= start && snapshot.time <= end && snapshot.order <= item.order).sort((a, b) => a.order - b.order)) {
    let sample = groupedSnapshots.get(observed.time)
    if (!sample) {
      sample = { time: observed.time, sequence: observed.sequence, positions: new Map(), aliveById: new Map() }
      groupedSnapshots.set(observed.time, sample)
    }
    for (const [id, position] of observed.positions) sample.positions.set(id, position)
    sample.sequence = observed.sequence
    sample.aliveById = new Map(observed.aliveById)
  }
  const sampled = selectSampleSnapshots([...groupedSnapshots.values()], start, end)
  if (sampled.length < 2) return null
  const aliveAtDecision = item.aliveById
  const markers = new Map()
  for (const sample of sampled) {
    const t = Math.round((sample.time - start) / 10) / 100
    for (const [id, observation] of sample.positions) {
      if (aliveAtDecision.get(id) !== true || sample.aliveById.get(id) !== true) continue
      if (!markers.has(id)) markers.set(id, { team: observation.team, label: observation.label, waypoints: [], rawWaypoints: [] })
      const marker = markers.get(id)
      marker.waypoints.push({ t, ...observation.position })
      marker.rawWaypoints.push(observation.raw)
    }
  }
  const markerList = [...markers.values()].filter(marker => marker.waypoints.length)
  const coords = { ally: markerList.filter(marker => marker.team === 'ally').length, enemy: markerList.filter(marker => marker.team === 'enemy').length }
  const counts = item.aliveCounts
  if (counts.ally < 2 || counts.enemy < 2 || coords.ally < 2 || coords.enemy < 2) return null
  const movingPlayers = markerList.filter(marker => marker.rawWaypoints.some((point, index) => index > 0 && (point.x !== marker.rawWaypoints[index - 1].x || point.y !== marker.rawWaypoints[index - 1].y)))
  if (!movingPlayers.length) return null
  const economy = current.roundStartEconomy
  if (!Number.isFinite(current.roundStartEconomyOrder) || current.roundStartEconomyOrder > item.order) return null
  if (!['ally', 'enemy'].every(side => ['money', 'loadoutValue'].every(key => Number.isFinite(economy?.[side]?.[key])))) return null
  if (!Number.isFinite(item.clock?.currentSeconds) || item.clock.currentSeconds > 75) return null
  const gameMeta = games.find(game => game.game_id === current.gameId)
  const decisionState = {
    at: item.at,
    sequence: item.sequence,
    clock: item.clock,
    phase: ['planted', 'defused', 'exploded'].includes(item.coreStatus) ? 'post-plant' : 'pre-plant',
    core: item.coreStatus,
    alive: counts,
    coordinatePlayers: coords,
    roundStartEconomy: economy,
  }
  const windowEvents = current.events.filter(event => Date.parse(event.at) >= start && Date.parse(event.at) <= end)
  return {
    category,
    score: Math.min(coords.ally, coords.enemy) * 10 + markerList.length * 2 + sampled.length + movingPlayers.length,
    matchMeta: { seriesId: series.series_id, event: series.event, stage: series.stage, scheduledStart: series.scheduled_start, gameId: current.gameId, map: 'SECTOR-H', round: current.round, teams: series.teams, windowEnd: item.at, mapWinner: current.teams.find(team => team.id === gameMeta?.winner_team_id)?.name ?? null, sessionValid: gameMeta?.session_valid === 'True' ? true : gameMeta?.session_valid === 'False' ? false : null },
    decisionState,
    stateTimeline: sampled.map(sample => ({ t: Math.round((sample.time - start) / 10) / 100, sequence: sample.sequence, playerCoordinates: [...sample.positions.values()].filter(player => sample.aliveById.get(player.id) === true).map(({ id, label, team, position }) => ({ id, label, team, position })) })),
    markers: markerList.map(({ team, label, waypoints }) => ({ team, label, waypoints })),
    movement: { playerCount: movingPlayers.length, players: movingPlayers.map(marker => marker.label) },
    events: windowEvents.map(event => ({ t: (Date.parse(event.at) - start) / 1000, sequence: event.sequence, type: event.type, ability: event.ability, participants: event.participants, objectiveId: event.itemId === 'spike' ? 'core' : event.itemId, coreBefore: event.coreBefore, coreStatus: event.coreStatus })),
    economy: { roundStart: economy, observedAt: current.roundStartEconomyObservedAt },
    clock: { remainingSeconds: item.clock.currentSeconds, observedAt: item.clock.observedAt, phase: decisionState.phase },
    roundResult: { winner: roundWinner, winType },
  }
}

const decoder = spawn('zstd', ['-dc', source], { stdio: ['ignore', 'pipe', 'inherit'] })
const decoderExit = new Promise((resolveExit, reject) => {
  decoder.on('error', reject)
  decoder.on('close', code => code === 0 ? resolveExit() : reject(new Error(`zstd exited with code ${code}`)))
})
const lines = createInterface({ input: decoder.stdout, crlfDelay: Infinity })
let current = null
let selectedGameId = null
let eventOrder = 0
const candidates = []
for await (const line of lines) {
  const envelope = JSON.parse(line)
  for (const event of envelope.events) {
    const order = eventOrder++
    const startGame = event.type === 'game-started-round' ? event.actor?.state : null
    if (startGame) {
      if (startGame.map?.name?.toLowerCase() !== 'fracture') {
        if (selectedGameId && startGame.id !== selectedGameId) current = null
        continue
      }
      selectedGameId ??= startGame.id
      if (startGame.id !== selectedGameId) {
        current = null
        continue
      }
      c9 = startGame.teams?.find(team => team.name === 'Cloud9')?.id
      if (!c9 || startGame.teams.length !== 2) throw new Error('Could not identify both teams in the selected map state')
      const players = new Map(startGame.teams.flatMap(team => (team.players ?? []).map(player => [player.id, {
        teamId: team.id,
        label: player.name,
        alive: playerAlive(player),
        money: player.money ?? null,
        loadoutValue: player.loadoutValue ?? null,
        netWorth: player.netWorth ?? null,
        economyObservedAt: Object.fromEntries(['money', 'loadoutValue', 'netWorth'].map(key => [key, Number.isFinite(player[key]) ? envelope.occurredAt : null])),
        position: getPosition(player),
        positionObservedAt: Number.isFinite(getPosition(player)?.x) && Number.isFinite(getPosition(player)?.y) ? envelope.occurredAt : null,
      }])) )
      current = {
        gameId: startGame.id,
        map: startGame.map.name,
        bounds: startGame.map.bounds,
        round: event.target?.state?.sequenceNumber,
        teams: startGame.teams.map(({ id, name }) => ({ id, name })),
        players,
        roundStartEconomy: null,
        roundStartEconomyObservedAt: null,
        roundStartEconomyOrder: null,
        core: { status: null, carrier: null, position: null },
        clock: null,
        events: [],
        snapshots: [],
      }
    }
    if (!current?.bounds) continue
    const at = envelope.occurredAt
    const states = stateGames(event).filter(state => !state.id || state.id === current.gameId)
    const observations = new Map()
    const coreBefore = current.core.status
    for (const state of states) {
      for (const team of state.teams) for (const player of team.players ?? []) updatePlayer(current, player, team.id, at, observations)
    }
    updateParticipant(current, event.actor, at, observations)
    updateParticipant(current, event.target, at, observations)
    updateClock(current, event, states, at)
    updateRoundStartEconomy(current, event, states, at, order)
    synchronizeSameTimestampClock(current, at)
    updateCore(current, event)
    const time = Date.parse(at)
    if (Number.isFinite(time)) current.snapshots.push({
      time,
      sequence: envelope.sequenceNumber,
      order,
      positions: observations,
      aliveById: new Map([...current.players].map(([id, player]) => [id, player.alive])),
    })
    if (event.type.startsWith('player-') && !event.type.includes('-!')) {
      const participants = [event.actor, event.target].map(part => summarizeParticipant(current, part)).filter(Boolean)
      current.events.push({
        at,
        sequence: envelope.sequenceNumber,
        order,
        type: event.type,
        ability: event.type === 'player-used-ability' ? event.target?.state?.name ?? event.target?.id ?? null : null,
        participants,
        itemId: event.target?.type === 'item' ? event.target.id : null,
        coreBefore,
        coreStatus: current.core.status,
        aliveCounts: aliveCounts(current),
        aliveById: new Map([...current.players].map(([id, player]) => [id, player.alive])),
        clock: current.clock ? { ...current.clock } : null,
      })
    }
    if (event.type === 'team-won-round') {
      const winner = event.actor?.state?.name ?? current.teams.find(team => team.id === event.actor?.id || team.id === event.actor?.state?.teamId)?.name ?? null
      const winType = event.actor?.state?.round?.winType ?? null
      for (const item of current.events) {
        const category = recordCategory(item)
        if (!category) continue
        const candidate = buildCandidate(current, item, category, winner, winType)
        if (candidate) candidates.push(candidate)
      }
      current = null
    }
  }
}
await decoderExit

const categories = ['planted', 'dropped', 'recovered', 'ally_advantage', 'enemy_advantage']
const options = categories.map(category => {
  const bestByRound = new Map()
  for (const candidate of candidates.filter(item => item.category === category)) {
    const round = candidate.matchMeta.round
    if (!bestByRound.has(round) || bestByRound.get(round).score < candidate.score) bestByRound.set(round, candidate)
  }
  return [...bestByRound.values()].sort((a, b) => b.score - a.score)
})
let scenarios = null
let bestScore = -1
function select(chosen, score) {
  if (chosen.length === categories.length) {
    if (score > bestScore) {
      scenarios = [...chosen]
      bestScore = score
    }
    return
  }
  for (const candidate of options[chosen.length]) {
    if (chosen.some(item => item.matchMeta.round === candidate.matchMeta.round)) continue
    chosen.push(candidate)
    select(chosen, score + candidate.score)
    chosen.pop()
  }
}
select([], 0)
if (!scenarios) throw new Error('Could not select five qualifying categories from distinct SECTOR-H rounds')
await writeFile(output, JSON.stringify({
  notice: 'Local hackathon use only. Do not commit, publish, or redistribute this derived data.',
  coordinates: 'Observed player coordinates normalized to 0..1; x increases with source x, y is inverted for screen coordinates. Waypoints come only from observed snapshots; positions outside map bounds are not clamped.',
  limitations: 'Five-second pre-decision windows contain up to four timestamped observed snapshots. A scenario requires at least two living, positioned players per side, at least two sampled timestamps, and observed movement. Economy is the team aggregate captured at the post-purchase game clock reset to 100 seconds (or a complete player sum); clock values are the latest recorded currentSeconds with observation timestamps. Only decisions with 75 seconds or less remaining are selected. Phase reflects core state at the decision point. Categories are plant, core drop, pickup after a drop, and two-player alive-count advantages; selected rounds are distinct and all are from the first SECTOR-H map of series 2748746.',
  scenarios,
}, null, 2) + '\n')
for (const scenario of scenarios) {
  const averageWaypoints = scenario.markers.reduce((sum, marker) => sum + marker.waypoints.length, 0) / scenario.markers.length
  const allyName = scenario.economy.roundStart.ally.name
  const enemyName = scenario.economy.roundStart.enemy.name
  console.log(`Round ${scenario.matchMeta.round} | ${scenario.clock.remainingSeconds}s | core ${scenario.decisionState.core ?? 'unknown'} | alive ${allyName}/${enemyName} ${scenario.decisionState.alive.ally}/${scenario.decisionState.alive.enemy} | coordinates ${allyName}/${enemyName} ${scenario.decisionState.coordinatePlayers.ally}/${scenario.decisionState.coordinatePlayers.enemy} | avg waypoints ${averageWaypoints.toFixed(1)} | loadoutValue ${allyName}/${enemyName} ${scenario.economy.roundStart.ally.loadoutValue}/${scenario.economy.roundStart.enemy.loadoutValue} | winner ${scenario.roundResult.winner ?? 'unknown'}`)
}