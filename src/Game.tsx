import { useCallback, useEffect, useRef, useState } from 'react'
import { scenarios } from './data/scenarios'
import type { Scenario } from './data/scenarios'
import { playCue } from './audio'
import { createCountdownStartGate } from './countdownCue'
import { ANSWER_TIME_LIMIT as LIMIT, OBSERVATION_TIME, calculateScore, remainingAnswerTime } from './gameLogic'
import { mapPosition, mapSvgPosition, markerPosition } from './mapCoordinates'
import { isValidPlayerName, loadLeaderboard, saveScore, subscribeToLeaderboard, LEADERBOARD_STORAGE_KEY } from './leaderboard'
import { getResultTier, summarizeRatings } from './resultPresentation'
import { createScoreRegistrationGate, getResultLeaderboardRows } from './resultLeaderboard'
import { getKeyboardAction } from './keyboardShortcuts'
import { createReplayClock, getReplayElapsed, REPLAY_DURATION_SECONDS, resetReplayClock } from './replayClock'
import { createIdleResetController } from './idleReset'
import { BoothLeaderboard } from './BoothLeaderboard'
import { createLanguageUrl, createLeaderboardUrl, getAppStateFromUrl, subscribeToUrlStateChanges, type Language } from './urlLanguage'

type Answer = { choice: number | null; seconds: number; correct: boolean; points: number; combo: number }
const text = (lang: Language, en: string, jp: string) => lang === 'en' ? en : jp
const credits = (value: number) => new Intl.NumberFormat('en-US').format(value)

function Map({ scenario, replay, lang, elapsed }: { scenario: Scenario; replay: number; lang: Language; elapsed: number }) {
  return <div className="map-frame">
    <div className="map-top"><span><i className="live-dot" /> {text(lang, 'SECTOR-H · OBSERVED ROUND TRACE', 'SECTOR-H · 実測ラウンド軌跡')}</span><span>ROUND {scenario.round.number} / SECTOR-H</span></div>
    <svg key={`${scenario.round.number}-${replay}`} className="map" viewBox="38 40 624 415" role="img" aria-label={text(lang, 'SECTOR-H tactical minimap with observed player paths and core location', '実測した選手の軌跡とコア位置を示すSECTOR-Hミニマップ')}>
      <defs>
        <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M 24 0 L 0 0 0 24" fill="none" stroke="#fff" strokeOpacity=".04" /></pattern>
        <filter id="map-glow"><feGaussianBlur stdDeviation="3" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <rect x="70" y="20" width="560" height="435" fill="url(#grid)" />
      <g className="sector-h-terrain">
        <path className="sector-h-land" d="M90 90 H190 L250 165 H450 L510 90 H610 V370 H510 L450 295 H250 L190 370 H90 Z" />
        <path className="sector-h-wall" d="M190 90 L250 165 M250 295 L190 370 M450 165 L510 90 M510 370 L450 295 M90 230 H155 M545 230 H610" />
        <path className="site-detail" d="M112 145 H195 V185 M115 275 H195 V315 M505 145 H588 V185 M505 275 H588 V315" />
        <path className="lane-line" d="M230 230 H470 M350 165 V205 M350 255 V295" />
        <path className="cross-route" d="M162 56 H538 M162 404 H538" />
        <path className="spawn-link" d="M350 78 V165 M350 295 V382" />
        <circle className="cross-route-anchor" cx="162" cy="56" r="5" /><circle className="cross-route-anchor" cx="538" cy="56" r="5" />
        <circle className="cross-route-anchor" cx="162" cy="404" r="5" /><circle className="cross-route-anchor" cx="538" cy="404" r="5" />
        <rect className="spawn-pad" x="313" y="40" width="74" height="38" rx="8" /><rect className="spawn-pad" x="313" y="382" width="74" height="38" rx="8" />
        <rect className="defender-pad" x="307" y="202" width="86" height="56" rx="8" />
        <text x="151" y="224" className="map-site-letter">A</text><text x="151" y="243" className="map-label">A SITE</text>
        <text x="549" y="224" className="map-site-letter">B</text><text x="549" y="243" className="map-label">B SITE</text>
        <text x="350" y="228" className="map-label">DEFENDER</text><text x="350" y="243" className="map-label">SPAWN</text>
        <text x="350" y="63" className="map-small-label">ATTACKER SPAWN · NORTH</text><text x="350" y="405" className="map-small-label">ATTACKER SPAWN · SOUTH</text>
        <text x="350" y="49" className="cross-route-label">CROSS ROUTE</text><text x="350" y="449" className="cross-route-label">CROSS ROUTE</text>
        <text x="253" y="153" className="route-label">A MAIN</text><text x="447" y="153" className="route-label">B MAIN</text>
      </g>
      {scenario.markers.map(marker => {
        const position = markerPosition(marker.waypoints, elapsed)
        const trail = marker.waypoints.map(point => mapPosition(point)).map(point => `${point.x},${point.y}`).join(' ')
        if (!position) return null
        return <g key={`${marker.team}-${marker.label}`} className={`marker ${marker.team}`}>
          <title>{marker.label}</title>
          <polyline className="player-trail" points={trail} />
          <g transform={`translate(${position.x} ${position.y})`}>
            <path className="vision-cone" transform={`rotate(${position.angle})`} d="M9 -8 L50 -20 L50 20 L9 8 Z" />
            <circle className="marker-glow" r="18" />
            <circle className="marker-ring" r="12" />
            <circle className="marker-core" r="4.5" />
          </g>
        </g>
      })}
      {(() => { const position = mapSvgPosition(scenario.core.position); const labelOnLeft = position.x < 350; return <g className={`core-marker ${scenario.core.status}`} transform={`translate(${position.x} ${position.y})`} filter="url(#map-glow)">
        <circle className="core-halo" r="17" /><path className="core-icon" d="M0 -11 L8 -4 L6 7 L0 12 L-6 7 L-8 -4 Z" />
        <text className="core-label" x={labelOnLeft ? -15 : 15} y="22" textAnchor={labelOnLeft ? 'end' : 'start'}>{scenario.core.status === 'carried' ? scenario.core.carrier : scenario.core.status.toUpperCase()}</text>
      </g> })()}
    </svg>
    <div className="map-bottom"><div className="legend"><span><b className="ally-key" /> CLOUD9</span><span><b className="enemy-key" /> NRG</span><span><b className="sound-key" /> {text(lang, 'CORE', 'コア')}</span></div><span>{text(lang, 'OBSERVED WAYPOINT TRAILS', '実測ウェイポイント')}</span></div>
  </div>
}

function App() {
  const [lang, setLang] = useState<Language>(() => getAppStateFromUrl(window.location.href).language)
  const [view, setView] = useState(() => getAppStateFromUrl(window.location.href).view)
  const [muted, setMuted] = useState(false)
  const [screen, setScreen] = useState<'start' | 'play' | 'results'>('start')
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [started, setStarted] = useState(0)
  const [now, setNow] = useState(0)
  const [replay, setReplay] = useState(0)
  const [animationElapsed, setAnimationElapsed] = useState(0)
  const [leaderboard, setLeaderboard] = useState(loadLeaderboard)
  const [playerName, setPlayerName] = useState('')
  const [registered, setRegistered] = useState(false)
  const [registrationStatus, setRegistrationStatus] = useState<'saved' | 'unavailable' | null>(null)
  const [resultMessage, setResultMessage] = useState('')
  const [autoResetEnabled, setAutoResetEnabled] = useState(true)
  const [idleSeconds, setIdleSeconds] = useState<number | null>(null)
  const locked = useRef(false)
  const registrationGate = useRef(createScoreRegistrationGate())
  const lastTick = useRef(0)
  const countdownStartGate = useRef(createCountdownStartGate(OBSERVATION_TIME * 1000))
  const animationClock = useRef(createReplayClock(0))
  const scenario = scenarios[index]
  const currentAnswer = answers[index]
  const remaining = remainingAnswerTime(started, now)
  const observing = !currentAnswer && now - started < OBSERVATION_TIME * 1000
  const activeIdleSeconds = view === 'game' && screen === 'results' && autoResetEnabled ? idleSeconds : null
  const t = (en: string, jp: string) => text(lang, en, jp)

  const resetToTitle = useCallback(() => {
    locked.current = false; lastTick.current = 0
    countdownStartGate.current = createCountdownStartGate(OBSERVATION_TIME * 1000)
    animationClock.current = resetReplayClock(animationClock.current, Date.now())
    setScreen('start'); setIndex(0); setAnswers([]); setStarted(0); setNow(0); setReplay(0); setAnimationElapsed(0)
    registrationGate.current.reset()
    setPlayerName(''); setRegistered(false); setRegistrationStatus(null); setResultMessage(''); setLeaderboard(loadLeaderboard())
  }, [])

  useEffect(() => { document.documentElement.lang = lang === 'jp' ? 'ja' : 'en' }, [lang])
  useEffect(() => subscribeToUrlStateChanges(window, state => { setLang(state.language); setView(state.view) }), [])
  useEffect(() => subscribeToLeaderboard(setLeaderboard), [])
  useEffect(() => {
    if (screen !== 'play') return
    const timer = window.setInterval(() => {
      const elapsed = getReplayElapsed(animationClock.current, Date.now())
      setAnimationElapsed(elapsed)
      if (elapsed >= REPLAY_DURATION_SECONDS) window.clearInterval(timer)
    }, 50)
    return () => window.clearInterval(timer)
  }, [screen, index, replay])
  useEffect(() => {
    if (screen !== 'play' || currentAnswer) return
    const timer = window.setInterval(() => {
      const time = Date.now()
      const left = remainingAnswerTime(started, time)
      setNow(time)
      if (countdownStartGate.current(time - started, locked.current)) playCue('countdownStart', muted)
      const tick = Math.ceil(left)
      if (tick <= 3 && tick > 0 && tick !== lastTick.current) { lastTick.current = tick; playCue('tick', muted) }
      if (left === 0 && !locked.current) {
        locked.current = true
        playCue('timeout', muted)
        setAnswers(previous => [...previous, { choice: null, seconds: LIMIT, correct: false, points: 0, combo: 0 }])
      }
    }, 50)
    return () => window.clearInterval(timer)
  }, [screen, started, currentAnswer, muted])

  useEffect(() => {
    if (view !== 'game' || screen !== 'results' || !autoResetEnabled) return
    const timer = createIdleResetController(window, 30_000, resetToTitle, setIdleSeconds)
    return () => timer.stop()
  }, [view, screen, autoResetEnabled, resetToTitle])

  function startRound(nextIndex: number) {
    const time = Date.now()
    animationClock.current = resetReplayClock(animationClock.current, time)
    locked.current = false; lastTick.current = 0
    countdownStartGate.current = createCountdownStartGate(OBSERVATION_TIME * 1000)
    setIndex(nextIndex); setStarted(time); setNow(time); setReplay(0); setAnimationElapsed(0); setScreen('play')
  }
  function start() {
    registrationGate.current.reset()
    setAnswers([]); setRegistered(false); setRegistrationStatus(null); setResultMessage(''); setPlayerName('')
    startRound(0)
  }
  function changeLanguage(language: Language) {
    setLang(language)
    const url = createLanguageUrl(window.location.href, language)
    const nextUrl = new URL(url, window.location.href)
    if (nextUrl.href !== window.location.href) window.history.pushState(window.history.state, '', url)
  }
  function answer(choice: number) {
    if (screen !== 'play' || locked.current) return
    const seconds = LIMIT - remainingAnswerTime(started, Date.now())
    const timedOut = seconds >= LIMIT
    const selected = timedOut ? null : scenario.choices[choice]
    const correct = selected?.rating === 'optimal' || selected?.rating === 'viable'
    const { points, combo } = calculateScore(selected, LIMIT - seconds, answers[index - 1]?.combo ?? 0)
    locked.current = true
    playCue(timedOut ? 'timeout' : correct ? 'correct' : 'incorrect', muted)
    setAnswers(previous => [...previous, { choice: seconds >= LIMIT ? null : choice, seconds, correct, points, combo }])
  }
  function next() {
    if (!currentAnswer) return
    if (index === scenarios.length - 1) setScreen('results')
    else startRound(index + 1)
  }
  function replayMap() {
    animationClock.current = resetReplayClock(animationClock.current, Date.now())
    setAnimationElapsed(0)
    setReplay(value => value + 1)
  }
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (view === 'leaderboard') return
      const targetTagName = event.target instanceof Element ? event.target.tagName : undefined
      const action = getKeyboardAction({
        key: event.key,
        code: event.code,
        screen,
        hasAnswered: !!currentAnswer,
        repeat: event.repeat,
        altKey: event.altKey,
        ctrlKey: event.ctrlKey,
        metaKey: event.metaKey,
        targetTagName,
      })
      if (!action) return
      event.preventDefault()
      if (action.type === 'answer') answer(action.choice)
      else if (action.type === 'replay') replayMap()
      else next()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const correctCount = answers.filter(item => item.correct).length
  const total = answers.reduce((sum, item) => sum + item.points, 0)
  const average = answers.length ? answers.reduce((sum, item) => sum + item.seconds, 0) / answers.length : 0
  const style = correctCount >= 4 ? t('Master IGL', 'マスターIGL') : average < 4 ? t('Rapid Reactor', '即断リアクター') : t('Anchor Specialist', 'アンカースペシャリスト')
  const accuracy = Math.round(correctCount / scenarios.length * 100)
  const resultRatings = summarizeRatings(answers.map((item, i) => item.choice === null ? null : scenarios[i].choices[item.choice].rating))
  const resultTier = getResultTier(resultRatings.baseScorePercent)
  const resultTitle = resultTier === 'clutch' ? t('CLUTCH IGL', 'クラッチIGL') : resultTier === 'solid' ? t('SOLID CALLS', '堅実なコール') : t('TOUGH MATCH', '厳しい試合')
  const resultTitleEn = resultTier === 'clutch' ? 'CLUTCH IGL' : resultTier === 'solid' ? 'SOLID CALLS' : 'TOUGH MATCH'
  const resultSource = 'NRG vs Cloud9 · SECTOR-H (GRID Match Data)'
  async function copyResult() {
    const roundRatings = scenarios.map((item, i) => {
      const answer = answers[i]
      return `R${item.round.number} ${answer?.choice === null || answer === undefined ? 'TIME UP' : item.choices[answer.choice].rating.toUpperCase()}`
    }).join(' · ')
    const result = `CALL / CLUTCH — ${resultTitleEn}\n${resultSource}\n${t('Score', 'スコア')}: ${total} | ${t('Accuracy', '正答率')}: ${accuracy}% (${correctCount}/${scenarios.length}) | ${t('Average time', '平均判断時間')}: ${average.toFixed(2)}s\nOPTIMAL ${resultRatings.counts.optimal} · VIABLE ${resultRatings.counts.viable} · RISKY ${resultRatings.counts.risky} · BLUNDER ${resultRatings.counts.blunder}\n${roundRatings}`
    try { await navigator.clipboard.writeText(result); setResultMessage(t('Result copied!', '結果をコピーしました！')) }
    catch { setResultMessage(t('Copy failed. Please allow clipboard access.', 'コピーできませんでした。クリップボードへのアクセスを確認してください。')) }
  }
  function registerScore() {
    if (!isValidPlayerName(playerName)) return
    registrationGate.current.run(() => {
      const updated = saveScore(playerName, total, accuracy, average)
      setLeaderboard(updated)
      setRegistered(true)
      try {
        if (localStorage.getItem(LEADERBOARD_STORAGE_KEY) !== JSON.stringify(updated)) throw new Error('Storage unavailable')
        setRegistrationStatus('saved')
      } catch { setRegistrationStatus('unavailable') }
    })
  }
  const resultLeaderboardRows = getResultLeaderboardRows(leaderboard)

  return <div className={`app-shell${view === 'leaderboard' ? ' booth-shell' : ''}`}>
    <header className="header"><div className="brand"><div className="brand-mark"><span /></div><div><strong>CALL<span> / </span>CLUTCH</strong><small>CLOUD9 × JETBRAINS</small></div></div><div className="header-right"><div className="controls" aria-label={t('Language', '言語')}><button aria-pressed={lang === 'en'} onClick={() => changeLanguage('en')}>EN</button><button aria-pressed={lang === 'jp'} onClick={() => changeLanguage('jp')}>JP</button></div>{view === 'game' && <button className="replay" onClick={() => setMuted(!muted)} aria-pressed={muted}>{muted ? t('Sound off', '消音中') : t('Sound on', '音声オン')}</button>}</div></header>
    {view === 'game' && <div className="desktop-recommendation" role="note">{t('Best played on a desktop browser', 'PCブラウザでのプレイを推奨します')}</div>}
    <main className={`main${view === 'leaderboard' ? ' main-board' : ''}`}>
      {view === 'leaderboard' ? <BoothLeaderboard lang={lang} /> : screen === 'start' ? <section className="start-screen panel"><div className="eyebrow">CLOUD9 × JETBRAINS / HACKATHON</div><h1>{t('READ THE MAP.', 'マップを読み、')}<br /><em>{t('MAKE THE CALL.', '勝利をコール。')}</em></h1><p>{t('Five scenarios. Three seconds to observe, then fifteen seconds to decide.', '全5シナリオ。3秒間の観察後、15秒以内に判断しよう。')}</p><div className="rules"><div><strong>01 / {t('OBSERVE', '観察')}</strong><span>{t('Observe the map for 3 seconds. The timer is paused, and you can still answer.', '最初の3秒間はタイマーが停止します。観察中も回答できます。')}</span></div><div><strong>02 / {t('DECIDE', '判断')}</strong><span>{t('After observation, choose within 15 seconds. Replays do not reset the timer or observation phase. Optimal and viable calls earn a speed bonus and count toward accuracy. Each round rates four calls: OPTIMAL and VIABLE are both valid; RISKY and BLUNDER are not.', '観察後15秒以内に回答。リプレイしても時間や観察フェーズは戻りません。最適・次善の判断で速度ボーナスを獲得し、正答率に算入します。各ラウンドの4択は OPTIMAL（最善）・VIABLE（有効）の2つが正解で、RISKY（危険）・BLUNDER（悪手）を含む4段階で評価されます。')}</span></div><div><strong>03 / {t('CONTROLS', '操作')}</strong><span>{t('1–4: answer · R: replay · Enter: next', '1〜4：回答 · R：リプレイ · Enter：次へ')}</span></div></div><button className="primary-button" onClick={start}>{t('START CHALLENGE', 'チャレンジ開始')} <span>→</span></button><a className="booth-open-link" href={createLeaderboardUrl(window.location.href, lang)} target="_blank" rel="noopener noreferrer">{t('OPEN BOOTH DISPLAY ↗', 'ブース用ランキング画面を開く ↗')}</a></section> : screen === 'results' ? <section className="results panel">
        <div className="eyebrow">{t('CHALLENGE COMPLETE', 'チャレンジ完了')}</div><div className="result-icon">✦</div><h1>{resultTitle}</h1>
        <div className="result-stats"><div><small>{t('ACCURACY', '正答率')}</small><strong>{accuracy}<em>% ({correctCount}/{scenarios.length})</em></strong></div><div><small>{t('AVG. TIME', '平均判断時間')}</small><strong>{average.toFixed(2)}<em> sec</em></strong></div><div><small>{t('SCORE', '合計スコア')}</small><strong>{total}</strong></div></div>
        <div className="result-evaluations" aria-label={t('Four-tier evaluation breakdown', '4段階評価の内訳')}>
          <div className="rating-counts">{(['optimal', 'viable', 'risky', 'blunder'] as const).map(rating => <div key={rating} className={`rating-count rating-${rating}`}><small>{rating.toUpperCase()}</small><strong>{resultRatings.counts[rating]}</strong></div>)}</div>
          <div className="round-evaluations" aria-label={t('Round ratings', 'ラウンド別評価')}>
            {scenarios.map((item, i) => {
              const answer = answers[i]
              const rating = answer?.choice === null || answer === undefined ? null : item.choices[answer.choice].rating
              return <span key={item.round.number} className={`rating-badge ${rating ? `rating-${rating}` : 'rating-timeout'}`}>R{item.round.number} · {rating ? rating.toUpperCase() : t('TIME UP', '時間切れ')}</span>
            })}
          </div>
        </div>
        <p className="result-source">{resultSource}</p>
        <div className="style-result"><small>{t('TACTICAL TYPE', '戦術タイプ診断')}</small><h2>{style}</h2><p>{correctCount >= 4 ? t('You read the situation and guide your team.', '状況を読み、チームを導く判断が光ります。') : average < 4 ? t('You make quick decisions. Remember to check the details.', '素早い判断が持ち味。情報の確認も忘れずに。') : t('You take time to assess. Keep practicing your reads.', '状況を見極める姿勢が持ち味。経験を重ねて判断を磨こう。')}</p></div>
        <div className="leaderboard"><h2>{t('EVENT LEADERBOARD / LOCAL TOP 5', 'イベントランキング / ローカル上位5名')}</h2>{registered ? <p className="registration-complete" role="status">{registrationStatus === 'saved' ? t('Score registered locally.', 'スコアをこのブラウザに登録しました。') : t('Storage unavailable: ranking is only visible for this session.', '保存できませんでした。ランキングはこのセッションのみ表示されます。')}</p> : <form onSubmit={event => { event.preventDefault(); registerScore() }}><input aria-label={t('Player name', 'プレイヤー名')} placeholder={t('Player name', 'プレイヤー名')} maxLength={24} value={playerName} onChange={event => setPlayerName(event.target.value)} /><button className="primary-button" disabled={!isValidPlayerName(playerName)}>{t('REGISTER', '登録')}</button></form>}{leaderboard.length ? <ol>{resultLeaderboardRows.map(row => <li key={row.rank}><span className="leaderboard-rank">{row.rank}</span><span className="leaderboard-name">{row.name}</span><span className="leaderboard-score">{row.score}</span></li>)}</ol> : <p className="result-message">{t('No scores yet.', 'まだスコアがありません。')}</p>}</div>
        <div className="result-idle-tools"><label><input type="checkbox" checked={autoResetEnabled} onChange={event => setAutoResetEnabled(event.target.checked)} /> {t('Auto-return enabled', '自動リセットを有効化')}</label>{activeIdleSeconds !== null && <span aria-live="polite">{t(`Back to title in ${activeIdleSeconds}s (activity extends)`, `操作がなければ${activeIdleSeconds}秒後にタイトルへ戻ります（操作で延長）`)}</span>}</div>
        <div className="result-actions"><button className="replay" onClick={() => void copyResult()}>{t('COPY RESULT', '結果をコピー')}</button><button className="replay" onClick={resetToTitle}>{t('BACK TO TITLE', 'タイトルへ戻る')}</button><button className="primary-button" onClick={start}>{t('PLAY AGAIN', 'もう一度挑戦')} →</button><a className="booth-open-link" href={createLeaderboardUrl(window.location.href, lang)} target="_blank" rel="noopener noreferrer">{t('OPEN BOOTH DISPLAY ↗', 'ブース用ランキング画面を開く ↗')}</a></div><p className="result-message" role="status">{resultMessage}</p>
      </section> : <>
        <div className="challenge-grid"><div className="left-column"><div className="section-heading"><h2>{t('OBSERVE THE MAP', 'マップを確認')}</h2><button className="replay" onClick={replayMap}>↻ {t('REPLAY', 'リプレイ')} <kbd>R</kbd></button></div><Map scenario={scenario} replay={replay} lang={lang} elapsed={animationElapsed} /><small>NRG vs Cloud9 · SECTOR-H · {t('Observed match sequence', '実試合の観測データ')}</small></div>
          <aside className="side-column"><div className="round-card panel"><div className="card-top"><span>{t('SCENARIO', 'シナリオ')}</span><span className="round-count">{String(index + 1).padStart(2, '0')} / {String(scenarios.length).padStart(2, '0')}</span></div><div className="progress">{scenarios.map((_, i) => <span key={i} className={i <= index ? 'active' : ''} />)}</div><div className="scenario-label">{t('ROUND STATUS', 'ラウンド状況')}</div><div className="round-info"><span>{t('Round', 'ラウンド')} {scenario.round.number}</span><strong className={`round-phase ${scenario.round.phase === 'POST-PLANT' ? 'post-plant' : ''}`}>{scenario.round.phase === 'POST-PLANT' ? t('POST-PLANT', '設置後') : t('LIVE ROUND', '進行中')}</strong><strong className="round-clock">{scenario.round.timeRemaining}</strong><span>{scenario.round.side === 'defense' ? t('Defender Side', 'ディフェンダー側') : t('Attacker Side', 'アタッカー側')}</span></div><div className="team-row"><span>{t('CLOUD9 ALIVE', 'Cloud9 生存')} {scenario.round.survivors.ally}</span><span className="team-icons ally">{'● '.repeat(scenario.round.survivors.ally)}</span></div><div className="team-row"><span>{t('NRG ALIVE', 'NRG 生存')} {scenario.round.survivors.enemy}</span><span className="team-icons enemy">{'● '.repeat(scenario.round.survivors.enemy)}</span></div>
          <div className="hud-details"><div><small>{t('CORE STATUS', 'コア状況')}</small><strong>{scenario.core.status === 'planted' ? t('Planted', '設置済み') : scenario.core.status === 'dropped' ? t('Dropped', '落下') : t('Carried', '運搬中')}{scenario.core.carrier ? ` · ${scenario.core.carrier}` : ''}</strong></div><div className="economy-panel"><small>{t('ECONOMY · LOADOUT VALUE', 'エコノミー · 装備額')}</small><div className="economy-values">{[scenario.economy.ally, scenario.economy.enemy].map(side => <div key={side.team}><span>{side.team}</span><strong>{credits(side.loadoutValue)} CR</strong><small>{t(side.buy, side.buy)} · {credits(side.money)} CR</small></div>)}</div></div></div>
          <div className="tactical-feed"><div className="feed-title">{t('TACTICAL FEED', '戦術ログ')}</div><ul className="feed-list" aria-label={t('Timestamps are relative to the decision point', '時刻は判断時点からの相対時間')}>{scenario.feed.filter(entry => entry.elapsed <= animationElapsed).map((entry, i) => <li key={i}><time title={t('Relative to decision time', '判断時点からの相対時間')}>{entry.timestamp}</time><span>{lang === 'en' ? entry.en : entry.ja}</span></li>)}</ul></div>
          <div className="team-row"><span>{t('SCORE', 'スコア')}</span><strong>{total} PTS {(currentAnswer?.combo ?? answers[index - 1]?.combo ?? 0) >= 2 && <span className="combo-badge">{currentAnswer?.combo ?? answers[index - 1]?.combo}x COMBO</span>}</strong></div></div><div className="timer-card panel"><span className="timer-title">{observing ? t('OBSERVE', '観察中') : t('TIME REMAINING', '残り時間')}</span><div className={`timer-value ${remaining <= 3 && !currentAnswer ? 'urgent' : ''}`}>{(currentAnswer ? LIMIT - currentAnswer.seconds : remaining).toFixed(1)}<small> SEC</small></div><div className="timer-track"><div style={{ width: `${(currentAnswer ? LIMIT - currentAnswer.seconds : remaining) / LIMIT * 100}%` }} /></div></div></aside></div>
        <section className="answers"><div className="section-heading answer-heading"><h2>{t('MAKE YOUR CALL', 'コールを選択')}</h2><span className="answer-hint">{t('KEYS 1–4 TO ANSWER', '1〜4キーで回答')}</span></div><div className="choice-grid">{scenario.choices.map((choice, i) => <button key={choice.id} disabled={!!currentAnswer} onClick={() => answer(i)} className={`choice ${currentAnswer && i === currentAnswer.choice ? currentAnswer.correct ? 'correct' : 'incorrect' : ''}`}><span className="choice-key">{i + 1}</span><strong>{lang === 'en' ? choice.labelEn : choice.labelJa}</strong><span className="choice-arrow">↗</span></button>)}</div>
          {currentAnswer && <div className={`feedback ${currentAnswer.correct ? 'success' : ''}`} role="status"><div><div className="feedback-label">{currentAnswer.choice === null ? t('TIME UP', '時間切れ') : scenario.choices[currentAnswer.choice].rating.toUpperCase()} · +{currentAnswer.points} PTS {currentAnswer.choice !== null && `· ${t('SPEED BONUS', 'スピードボーナス')} +${currentAnswer.points - scenario.choices[currentAnswer.choice].baseScore} · ${currentAnswer.combo} COMBO`}</div><p>{currentAnswer.choice !== null && (lang === 'en' ? scenario.choices[currentAnswer.choice].rationaleEn : scenario.choices[currentAnswer.choice].rationaleJa)}<br /><strong>{t('Observed after the decision:', '判断後の観測：')}</strong> {lang === 'en' ? scenario.matchMeta.followupEn : scenario.matchMeta.followupJa}<br /><strong>{t('Round outcome:', 'ラウンド結果：')}</strong> {lang === 'en' ? scenario.matchMeta.roundOutcomeEn : scenario.matchMeta.roundOutcomeJa}</p></div><button className="primary-button" onClick={next}>{index === scenarios.length - 1 ? t('RESULTS', '結果を見る') : t('NEXT', '次へ')} ↵</button></div>}</section>
      </>}
    </main><footer><span>CALL / CLUTCH</span><span>CLOUD9 × JETBRAINS</span></footer>
  </div>
}

export default App