export type Waypoint = { t: number; x: number; y: number }
export type Marker = { team: 'enemy' | 'ally'; label: string; waypoints: Waypoint[] }
export type Spike = { status: 'carried' | 'dropped' | 'planted'; position: { x: number; y: number }; carrier: string | null }
export type BuyLabel = 'Eco' | 'Force Buy' | 'Half Buy' | 'Full Buy'
export type EconomySide = { team: string; loadoutValue: number; money: number; buy: BuyLabel }
export type Economy = { ally: EconomySide; enemy: EconomySide }
export type TacticalFeedEntry = { elapsed: number; timestamp: string; ja: string; en: string }
export type RoundMetadata = { number: number; remainingSeconds: number; timeRemaining: string; phase: 'LIVE' | 'POST-PLANT'; side: 'defense' | 'attack'; survivors: { ally: number; enemy: number } }
export type Choice = { id: string; labelEn: string; labelJa: string; rating: 'optimal' | 'viable' | 'risky' | 'blunder'; baseScore: 100 | 60 | 25 | 0; rationaleEn: string; rationaleJa: string }
export type MatchMeta = { matchLabel: string; mapName: string; roundNumber: number; timestamp: string; decisionAt: string; followupEn: string; followupJa: string; winner: 'NRG' | 'Cloud9'; roundOutcomeEn: string; roundOutcomeJa: string }
export type Scenario = { title: string; round: RoundMetadata; choices: Choice[]; markers: Marker[]; spike: Spike; economy: Economy; feed: TacticalFeedEntry[]; matchMeta: MatchMeta }

const marker = (team: Marker['team'], label: string, ...points: [number, number, number][]): Marker => ({
  team,
  label,
  waypoints: points.map(([t, x, y]) => ({ t: t * 0.6, x, y })),
})

const choice = (id: string, labelEn: string, labelJa: string, rating: Choice['rating'], baseScore: Choice['baseScore'], rationaleEn: string, rationaleJa: string): Choice => ({ id, labelEn, labelJa, rating, baseScore, rationaleEn, rationaleJa })
const feed = (elapsed: number, timestamp: string, en: string, ja: string): TacticalFeedEntry => ({ elapsed: elapsed * 0.6, timestamp, en, ja })

export const scenarios: Scenario[] = [
  {
    title: 'B retake · eco against full buy',
    round: { number: 21, remainingSeconds: 45, timeRemaining: '0:45', phase: 'POST-PLANT', side: 'defense', survivors: { ally: 5, enemy: 5 } },
    spike: { status: 'planted', position: { x: 0.4663, y: 0.8478 }, carrier: null },
    economy: { ally: { team: 'Cloud9', loadoutValue: 7600, money: 9550, buy: 'Eco' }, enemy: { team: 'NRG', loadoutValue: 23550, money: 20800, buy: 'Full Buy' } },
    markers: [
      marker('enemy', 'Verno', [1.83, .3445, .9236], [2, .3445, .9236], [4.67, .3445, .9236], [5, .3343, .921]),
      marker('enemy', 'Ethan', [1.83, .4273, .8995], [2, .4266, .9127], [4.67, .4271, .8919], [5, .3915, .8926]),
      marker('enemy', 'FNS', [1.83, .4123, .7868], [2, .4123, .7868], [4.67, .4123, .7868], [5, .4123, .7868]),
      marker('enemy', 's0m', [1.83, .463, .8483], [2, .4663, .8478], [4.67, .4663, .8478], [5, .4663, .8478]),
      marker('enemy', 'mada', [1.83, .4956, .908], [2, .4982, .9439], [4.67, .4938, .9617], [5, .5236, .9725]),
      marker('ally', 'v1c', [1.83, .7378, .6396], [2, .835, .6735], [4.67, .8851, .6841], [5, .9081, .6717]),
      marker('ally', 'OXY', [1.83, .8175, .6656], [2, .8855, .6781], [4.67, .9299, .6591], [5, .8985, .6626]),
      marker('ally', 'mitch', [1.83, .6395, .825], [2, .6491, .8557], [4.67, .6493, .8529], [5, .6187, .8525]),
      marker('ally', 'Xeppaa', [1.83, .6874, .6989], [2, .6658, .6934], [4.67, .6408, .7076], [5, .638, .7074]),
      marker('ally', 'neT', [1.83, .2185, .2662], [2, .221, .3028], [4.67, .2031, .3236], [5, .1803, .3412]),
    ],
    feed: [feed(5, 'T+0.0s', 's0m planted the spike at the eastern site.', 's0mが東側サイトにスパイクを設置。')],
    choices: [
      choice('pair-b', 'Retake B in pairs', 'ペアでBを取り返す', 'optimal', 100, 'Cloud9 is already close to the planted site, but the 7,600-credit loadout is far behind NRG. Trade utility and use paired entries rather than taking isolated duels.', 'Cloud9は設置地点に近い一方、装備額はNRGを大きく下回る。ユーティリティを合わせ、単独戦を避けてペアで進入する。'),
      choice('probe-mid', 'Probe mid, then collapse', '中央を探り合流する', 'viable', 60, 'A central probe may expose a rotation, but 45 seconds remain and the spike is already planted; keep a pair ready to contest the site.', '中央の索敵でローテートを捉えられる可能性がある。ただし残り45秒で設置済みのため、サイトに即応できるペアを残す。'),
      choice('split-retake', 'Split the two entries', '二方向から同時に入る', 'risky', 25, 'The pinch can stretch NRG, but the eco weapons make trades less forgiving if the groups arrive at different times.', '挟撃はNRGを揺さぶれるが、装備差があるため合流がずれると交換戦で不利になる。'),
      choice('hold-save', 'Hold exits, save if blocked', '出口を押さえ無理なら温存', 'blunder', 0, 'A planned save is prudent only after the retake is no longer viable; conceding the planted round with 45 seconds and five alive leaves a contestable site unchallenged.', '温存は奪還不能と判断してから。残り45秒・5人生存で設置地点を争わず明け渡すのは早い。'),
    ],
    matchMeta: { matchLabel: 'NRG vs Cloud9', mapName: 'Fracture', roundNumber: 21, timestamp: '2025-01-18T00:59:17.853Z', decisionAt: '2025-01-18T00:59:17.853Z', followupEn: 'NRG won the post-plant fights: s0m and FNS eliminated the remaining Cloud9 players; the round ended 5–0 at 42.6 seconds.', followupJa: 'NRGが設置後の戦闘を制した。s0mとFNSがCloud9の残りを倒し、42.6秒後に5対0でラウンドを取った。', winner: 'NRG', roundOutcomeEn: 'NRG won by eliminating the opponents.', roundOutcomeJa: 'NRGが相手を全滅させて勝利。' },
  },
  {
    title: 'A spike drop · five seconds left',
    round: { number: 19, remainingSeconds: 5, timeRemaining: '0:05', phase: 'LIVE', side: 'defense', survivors: { ally: 4, enemy: 4 } },
    spike: { status: 'dropped', position: { x: .4656, y: .018 }, carrier: null },
    economy: { ally: { team: 'Cloud9', loadoutValue: 19850, money: 5300, buy: 'Full Buy' }, enemy: { team: 'NRG', loadoutValue: 23550, money: 20800, buy: 'Full Buy' } },
    markers: [
      marker('enemy', 'Ethan', [3.62, .2289, .1138], [3.8, .2111, .1229], [5, .2, .1207]),
      marker('enemy', 'FNS', [3.62, .1803, .1073], [3.8, .1669, .1229], [5, .1933, .1053]),
      marker('enemy', 's0m', [3.62, .3961, .0796], [3.8, .3572, .1005], [5, .2968, .1122]),
      marker('enemy', 'mada', [3.62, .356, .1012], [3.8, .303, .106], [5, .2546, .1042]),
      marker('ally', 'v1c', [3.62, .6657, .1264], [3.8, .6606, .1261], [5, .6303, .1511]),
      marker('ally', 'OXY', [3.62, .4219, .1631], [3.8, .4219, .1631], [5, .4232, .1645]),
      marker('ally', 'mitch', [3.62, .3984, .2975], [3.8, .4338, .2896], [5, .4154, .2643]),
      marker('ally', 'neT', [3.62, .5361, .3305], [3.8, .5208, .2988], [5, .5032, .2926]),
    ],
    feed: [feed(5, 'T+0.0s', 'mitch eliminated Verno; the spike was dropped.', 'mitchがVernoを倒し、スパイクが落下。')],
    choices: [
      choice('deny-pickup', 'Hold A exits, deny pickup', 'Aの出口を押さえ回収阻止', 'optimal', 100, 'The dropped spike is at the west end and only five seconds remain. Protect the denial angle; NRG cannot plant if they cannot recover and reach a site in time.', '落下地点は西端で残り5秒。回収を阻む射線を維持する。NRGは回収後に設置まで間に合わなければ勝てない。'),
      choice('crossfire-drop', 'Crossfire the drop', '落下地点をクロスで見る', 'viable', 60, 'A crossfire protects the pickup, though the team must keep the site route covered as the clock expires.', 'クロスファイアで回収を阻止できる。時計が切れるまでサイトへの進路も見失わない。'),
      choice('clear-site', 'Clear A before re-holding', 'Aを確認してから戻る', 'risky', 25, 'A clear can remove a close threat, but spending time away from the visible spike gives the attackers a pickup window.', '近距離の脅威を除けるが、落下地点を離れる間に攻撃側へ回収の隙を与える。'),
      choice('rotate-away', 'Rotate toward the far site', '反対サイトへローテート', 'blunder', 0, 'The dropped spike is at the west end and the clock is nearly out; leaving its recovery route open is the bigger risk than guarding an empty site.', 'スパイクは西端にあり時間切れが迫る。空のサイトより回収ルートを優先して守るべき。'),
    ],
    matchMeta: { matchLabel: 'NRG vs Cloud9', mapName: 'Fracture', roundNumber: 19, timestamp: '2025-01-18T00:54:21.160Z', decisionAt: '2025-01-18T00:54:21.160Z', followupEn: 'No further pickup was recorded. The clock expired 5.0 seconds later and Cloud9 won the round.', followupJa: 'その後の回収は記録されず、5.0秒後に時間切れとなりCloud9がラウンドを取った。', winner: 'Cloud9', roundOutcomeEn: 'Cloud9 won when time expired.', roundOutcomeJa: '時間切れでCloud9が勝利。' },
  },
  {
    title: 'A-to-B rotation · carrier recovered',
    round: { number: 9, remainingSeconds: 30, timeRemaining: '0:30', phase: 'LIVE', side: 'attack', survivors: { ally: 5, enemy: 4 } },
    spike: { status: 'carried', position: { x: .2263, y: .1476 }, carrier: 'v1c' },
    economy: { ally: { team: 'Cloud9', loadoutValue: 21700, money: 19900, buy: 'Full Buy' }, enemy: { team: 'NRG', loadoutValue: 19200, money: 3800, buy: 'Full Buy' } },
    markers: [
      marker('enemy', 'Verno', [.1, .5143, .8235], [3.18, .5143, .8253], [3.83, .5143, .8256], [5, .5141, .8242]),
      marker('enemy', 'Ethan', [.1, .5703, .621], [3.18, .5732, .6086], [3.83, .564, .5828], [5, .5452, .5574]),
      marker('enemy', 'FNS', [.1, .4076, .943], [3.18, .4047, .9344], [3.83, .4222, .9225], [5, .4248, .9222]),
      marker('enemy', 's0m', [.1, .528, .6962], [3.18, .5291, .6702], [3.83, .5433, .6423], [5, .5662, .6241]),
      marker('ally', 'v1c', [.1, .2023, .2651], [3.18, .1947, .1869], [3.83, .2012, .1587], [5, .2263, .1476]),
      marker('ally', 'OXY', [.1, .2075, .2171], [3.18, .2261, .1501], [3.83, .2292, .1447], [5, .2457, .1052]),
      marker('ally', 'mitch', [.1, .1804, .2105], [3.18, .22, .1633], [3.83, .2254, .1597], [5, .2291, .1577]),
      marker('ally', 'Xeppaa', [.1, .5603, .1457], [3.18, .5949, .1322], [3.83, .6095, .1294], [5, .5907, .146]),
      marker('ally', 'neT', [.1, .1597, .3182], [3.18, .1769, .2369], [3.83, .19, .2138], [5, .1919, .2213]),
    ],
    feed: [feed(5, 'T+0.0s', 'mitch dropped the spike; v1c picked it up.', 'mitchがスパイクを落とし、v1cが拾った。')],
    choices: [
      choice('rotate-b', 'Rotate B with the carrier', '所持者とBへローテート', 'optimal', 100, 'Cloud9 has five alive, a recovered spike, 30 seconds, and a compact group at A; NRG’s observed players are weighted toward the far side. Move as a pack through mid before the defense can reset.', 'Cloud9は5人生存、スパイク回収済みで残り30秒。Aに集まり、NRGは反対側寄り。守備が整う前に中央経由で全員ローテートする。'),
      choice('finish-a', 'Finish A as a group', '全員でAを詰め切る', 'viable', 60, 'A is the shortest route for the carrier and the team can trade together, but the visible defender spread makes the site commitment less certain.', '所持者に近いAを全員で攻めればカバーしやすい。一方、見えている守備側の配置からはサイトの安全を断定できない。'),
      choice('fake-a', 'Show A, then rotate', 'Aを見せてからローテート', 'risky', 25, 'A pressure could pull defenders away from B, but a fake consumes part of the 30-second window and leaves the carrier’s route exposed.', 'Aへの圧力で守備を動かせるが、フェイクに時間を使い、所持者の移動ルートが危険にさらされる。'),
      choice('split-sites', 'Keep a lurk on each site', '両サイトに分かれて待つ', 'blunder', 0, 'A split preserves map presence but leaves the recovered spike without a supported, decisive route and gives NRG time to reset.', '分散すれば両サイトに圧力を残せるが、回収したスパイクの進路を支えられず、NRGに守備を整える時間を与える。'),
    ],
    matchMeta: { matchLabel: 'NRG vs Cloud9', mapName: 'Fracture', roundNumber: 9, timestamp: '2025-01-18T00:28:32.047Z', decisionAt: '2025-01-18T00:28:32.047Z', followupEn: 'Cloud9 planted 14.5 seconds later. OXY, mitch and neT each recorded a kill; the spike exploded at 59.5 seconds and Cloud9 won.', followupJa: '14.5秒後にCloud9が設置。OXY、mitch、neTがそれぞれキルを取り、59.5秒後に爆発してCloud9が勝利。', winner: 'Cloud9', roundOutcomeEn: 'Cloud9 won by spike explosion.', roundOutcomeJa: 'スパイク爆発でCloud9が勝利。' },
  },
  {
    title: 'B post-plant · five versus three',
    round: { number: 3, remainingSeconds: 41, timeRemaining: '0:41', phase: 'POST-PLANT', side: 'attack', survivors: { ally: 5, enemy: 3 } },
    spike: { status: 'planted', position: { x: .3946, y: .9278 }, carrier: null },
    economy: { ally: { team: 'Cloud9', loadoutValue: 18600, money: 13400, buy: 'Full Buy' }, enemy: { team: 'NRG', loadoutValue: 21350, money: 1900, buy: 'Full Buy' } },
    markers: [
      marker('enemy', 'Verno', [1.47, .5976, .6316], [1.73, .5995, .6056], [4.11, .6065, .5977], [5, .6053, .596]),
      marker('enemy', 'Ethan', [1.47, .0457, .5019], [1.73, .0989, .514], [4.11, .1126, .5547], [5, .0997, .5692]),
      marker('enemy', 'mada', [1.47, .1522, .4698], [1.73, .1611, .5149], [4.11, .0947, .5671], [5, .0775, .6095]),
      marker('ally', 'v1c', [1.47, .3946, .9278], [1.73, .3946, .9278], [4.11, .4003, .9237], [5, .4221, .9526]),
      marker('ally', 'OXY', [1.47, .5262, .967], [1.73, .5545, .9483], [4.11, .5828, .8862], [5, .611, .8769]),
      marker('ally', 'mitch', [1.47, .5477, .972], [1.73, .5658, .9492], [4.11, .56, .9435], [5, .5593, .9446]),
      marker('ally', 'Xeppaa', [1.47, .4218, .7268], [1.73, .4218, .7268], [4.11, .4375, .7268], [5, .4524, .7268]),
      marker('ally', 'neT', [1.47, .7594, .6552], [1.73, .7398, .6761], [4.11, .7501, .651], [5, .7622, .6256]),
    ],
    feed: [feed(1.471, 'T-3.5s', 'v1c planted the spike at the eastern site.', 'v1cが東側サイトにスパイクを設置。'), feed(5, 'T+0.0s', 'v1c eliminated s0m.', 'v1cがs0mを倒した。')],
    choices: [
      choice('hold-b-cross', 'Hold B in trade pairs', 'Bをペアでカバーする', 'optimal', 100, 'Cloud9 has a 5–3 advantage and the spike is planted at B. Keep paired crossfires on the known approaches instead of giving NRG isolated retake duels.', 'Cloud9は5対3でBに設置済み。NRGの接近ルートにペアのクロスファイアを置き、個別の解除阻止戦を避ける。'),
      choice('anchor-and-flex', 'Anchor B, flex mid', 'Bを守り中央に機動役', 'viable', 60, 'A mobile player can read the retake and reinforce, while the site anchors preserve a direct line to the spike.', '機動役がリテイクを見て援護できる。サイトのアンカーはスパイクへの射線を保つ。'),
      choice('contest-mid', 'Contest mid for info', '中央を押さえて情報を取る', 'risky', 25, 'Mid control may reveal the retake, but moving players away from the planted B site can weaken the post-plant crossfire.', '中央制圧でリテイクを察知できる一方、Bから離れると設置後のクロスファイアが薄くなる。'),
      choice('hunt-retake', 'Hunt the last defenders', '残る守備側を追う', 'blunder', 0, 'The defenders are already down to three and the spike is ticking; chasing away from B adds risk without improving the win condition.', '守備側は3人でスパイクも進行中。Bから離れて追撃しても勝利条件を改善せず危険を増やす。'),
    ],
    matchMeta: { matchLabel: 'NRG vs Cloud9', mapName: 'Fracture', roundNumber: 3, timestamp: '2025-01-18T00:14:53.095Z', decisionAt: '2025-01-18T00:14:53.095Z', followupEn: 'v1c had just eliminated s0m; the spike exploded 41.5 seconds later and Cloud9 won.', followupJa: 'v1cがs0mを倒した直後で、41.5秒後にスパイクが爆発しCloud9が勝利。', winner: 'Cloud9', roundOutcomeEn: 'Cloud9 won by spike explosion.', roundOutcomeJa: 'スパイク爆発でCloud9が勝利。' },
  },
  {
    title: 'A-side spike drop · three versus five',
    round: { number: 8, remainingSeconds: 74, timeRemaining: '1:14', phase: 'LIVE', side: 'attack', survivors: { ally: 3, enemy: 5 } },
    spike: { status: 'dropped', position: { x: .3662, y: .1133 }, carrier: null },
    economy: { ally: { team: 'Cloud9', loadoutValue: 21500, money: 35050, buy: 'Full Buy' }, enemy: { team: 'NRG', loadoutValue: 19650, money: 2550, buy: 'Full Buy' } },
    markers: [
      marker('enemy', 'Verno', [.03, .4268, .2606], [.39, .4497, .2418], [.74, .4497, .2418], [5, .5331, .195]),
      marker('enemy', 'Ethan', [.03, .5694, .5705], [.39, .5614, .515], [.74, .5614, .515], [5, .5474, .3298]),
      marker('enemy', 'FNS', [.03, .4057, .0392], [.39, .3913, .0438], [.74, .3913, .0438], [5, .3923, .0546]),
      marker('enemy', 's0m', [.03, .5605, .9276], [.39, .5344, .9602], [.74, .5344, .9602], [5, .5108, .7512]),
      marker('enemy', 'mada', [.03, .422, .7223], [.39, .422, .7223], [.74, .422, .7223], [5, .5697, .6235]),
      marker('ally', 'v1c', [.03, .235, .1361], [.39, .2708, .1371], [.74, .2708, .1371], [5, .3197, .1261]),
      marker('ally', 'Xeppaa', [.03, .2647, .073], [.39, .2416, .076], [.74, .2416, .076], [5, .2019, .0883]),
      marker('ally', 'neT', [.03, .8271, .2617], [.39, .8103, .2395], [.74, .8103, .2395], [5, .723, .2026]),
    ],
    feed: [feed(5, 'T+0.0s', 'Verno eliminated mitch; the spike dropped at his position.', 'Vernoがmitchを倒し、mitchの位置にスパイクが落下。')],
    choices: [
      choice('three-stack', 'Group to secure the drop', '合流して落下地点を確保', 'optimal', 100, 'Cloud9 is down 3–5 but still has 74 seconds. Regrouping around the dropped spike protects the pickup and preserves trade potential before choosing a site.', 'Cloud9は3対5だが残り74秒ある。落下地点に集まって回収を守り、トレードを保ちながら攻めるサイトを選ぶ。'),
      choice('slow-clear', 'Clear A, then recover', 'Aを確認してから回収', 'viable', 60, 'A careful clear can protect the route back to the dropped spike, though the three attackers must avoid stretching into separate fights.', '慎重なクリアで落下地点への帰路を確保できる。3人が個別戦に分断されないようにする。'),
      choice('sell-rotate', 'Show A, shift through mid', 'Aを見せ中央へ移る', 'risky', 25, 'A pressure might draw rotations, but leaving the dropped spike open risks a pickup while the attackers are already outnumbered.', 'Aへの圧力でローテートを誘えるが、落下地点を空けると人数不利のまま回収される危険がある。'),
      choice('split-lurk', 'Lurk away from the drop', '落下地点を離れて別行動', 'blunder', 0, 'Leaving the dropped spike without support risks a pickup, and the 3v5 numbers deficit makes a rescue trade difficult.', '落下地点を支援なしで離れると回収される恐れがある。3対5の人数不利では救援トレードも難しい。'),
    ],
    matchMeta: { matchLabel: 'NRG vs Cloud9', mapName: 'Fracture', roundNumber: 8, timestamp: '2025-01-18T00:25:49.371Z', decisionAt: '2025-01-18T00:25:49.371Z', followupEn: 'At the decision timestamp, mitch dropped the spike after Verno eliminated him. Xeppaa recovered it and eliminated Verno, FNS, Ethan and mada, but NRG eliminated the last Cloud9 players and won the round.', followupJa: '判断時刻にVernoがmitchを倒し、スパイクが落下した。その後Xeppaaが回収してVerno、FNS、Ethan、madaを倒したが、最後はNRGがCloud9を倒して勝利した。', winner: 'NRG', roundOutcomeEn: 'NRG won by eliminating the opponents.', roundOutcomeJa: 'NRGが相手を全滅させて勝利。' },
  },
]