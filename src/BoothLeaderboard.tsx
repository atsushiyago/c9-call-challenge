import { useEffect, useRef, useState } from 'react'
import { clearLeaderboard, formatAverageTime, loadLeaderboard, subscribeToLeaderboard, type LeaderboardEntry } from './leaderboard'
import type { Language } from './urlLanguage'

const text = (lang: Language, en: string, jp: string) => lang === 'en' ? en : jp

function recordedTime(entry: LeaderboardEntry, lang: Language): string {
  if (!entry.recordedAt) return '—'
  return new Intl.DateTimeFormat(lang === 'jp' ? 'ja-JP' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(entry.recordedAt))
}

export function BoothLeaderboard({ lang }: { lang: Language }) {
  const [entries, setEntries] = useState(loadLeaderboard)
  const [highlightedId, setHighlightedId] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const knownIds = useRef(new Set(entries.flatMap(entry => entry.id ? [entry.id] : [])))
  const highlightTimer = useRef<number | null>(null)

  useEffect(() => subscribeToLeaderboard(nextEntries => {
    const added = nextEntries.filter(entry => entry.id && !knownIds.current.has(entry.id))
    nextEntries.forEach(entry => { if (entry.id) knownIds.current.add(entry.id) })
    if (nextEntries.length === 0) knownIds.current.clear()
    setEntries(nextEntries)
    if (added.length) {
      const id = added[added.length - 1].id ?? null
      setHighlightedId(id)
      if (highlightTimer.current !== null) window.clearTimeout(highlightTimer.current)
      highlightTimer.current = window.setTimeout(() => setHighlightedId(null), 3200)
    }
  }), [])

  useEffect(() => () => {
    if (highlightTimer.current !== null) window.clearTimeout(highlightTimer.current)
  }, [])

  function resetBoard() {
    if (!window.confirm(text(lang, 'Clear all locally stored event scores?', 'このブラウザに保存されたランキングをすべて消去しますか？'))) return
    if (clearLeaderboard()) {
      knownIds.current.clear()
      setEntries([])
      setHighlightedId(null)
      setMessage(text(lang, 'Local board cleared.', 'ローカルランキングを消去しました。'))
    } else {
      setMessage(text(lang, 'Could not access local storage.', 'ローカルストレージにアクセスできません。'))
    }
  }

  return <section className="booth-board" aria-label={text(lang, 'Local live leaderboard', 'ローカルライブランキング')}>
    <div className="booth-status"><span><i className="live-dot" /> LOCAL LIVE</span><span>OFFLINE READY</span></div>
    <div className="booth-heading"><p>{text(lang, 'EVENT BOOTH DISPLAY', 'イベントブース表示')}</p><h1>{text(lang, 'LEADERBOARD', 'ランキング')}</h1><p>{text(lang, 'Scores are stored in this browser and update live across open tabs.', 'スコアはこのブラウザに保存され、開いている別タブにも即時反映されます。')}</p></div>
    <div className="booth-table-wrap"><table className="booth-table">
      <thead><tr><th>{text(lang, 'RANK', '順位')}</th><th>{text(lang, 'PLAYER', 'プレイヤー')}</th><th>{text(lang, 'SCORE', 'スコア')}</th><th>{text(lang, 'AVG TIME', '平均時間')}</th><th>{text(lang, 'ACCURACY', '正答率')}</th><th>{text(lang, 'RECORDED', '記録時刻')}</th></tr></thead>
      <tbody>{entries.length ? entries.map((entry, index) => <tr key={entry.id ?? `${entry.name}-${entry.score}-${index}`} className={entry.id === highlightedId ? 'score-highlight' : ''}>
        <td className="booth-rank">{String(index + 1).padStart(2, '0')}</td><td className="booth-player">{entry.name}</td><td className="booth-score">{entry.score.toLocaleString(lang === 'jp' ? 'ja-JP' : 'en-US')}</td><td>{formatAverageTime(entry.averageTime)}</td><td>{entry.accuracy === undefined ? '—' : `${entry.accuracy}%`}</td><td>{recordedTime(entry, lang)}</td>
      </tr>) : <tr><td className="booth-empty" colSpan={6}>{text(lang, 'No scores yet — play a round to join the board.', 'まだスコアがありません。プレイしてランキングに参加しましょう。')}</td></tr>}</tbody>
    </table></div>
    <div className="booth-footer"><span>{text(lang, 'LOCAL STORAGE · NO NETWORK REQUIRED', 'ローカル保存 · ネットワーク不要')}</span><span>{message}</span><button type="button" className="board-reset" onClick={resetBoard}>{text(lang, 'RESET BOARD', 'ランキングを初期化')}</button></div>
  </section>
}