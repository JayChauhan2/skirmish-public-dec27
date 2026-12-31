import { frontierIds, frontiers } from "../server/frontiers"
import { frontierPortraits } from "./frontierPortraits"
import "./components/practice-guide.css"
import { Rowan, markSessionLesson, pendingLobbyTour, sessionLessonSeen, type LobbyTourStage } from './components/BattleGuide'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react'
import { burstSpendGems, spendGemCount } from './gemSpendFx'
import battleIcon from './assets/battle.png'
import battleLoadingImage from './assets/battle-loading.webp'
import emberforgeOpponent from './assets/emberforge-clean.png'
import frostpineOpponent from './assets/frostpine-clean.png'
import friendsIcon from './assets/friends.png'
import leaderboardIcon from './assets/leaderboard.png'
import rubyOpponent from './assets/ruby-clean.png'
import shopIcon from './assets/shop.png'
import sunstoneOpponent from './assets/sunstone-clean.png'
import troopsIcon from './assets/troops.png'
import { LOBBY_ARRIVAL_KEY } from './components/LobbyArrival'
import { ClashVillageMap } from './components/ClashVillageMap'
import { getActiveLandmark, getBuilderMap } from './builderMapSession'
import { BUILDING_PURPOSE, landmarkKey, landmarkCost, landmarkTroops, landmarkTarget, BuilderMonumentPreview, decorBuilderItems, type BuilderMonument } from './components/BuilderMonumentPreview'
import { CourtProgress } from "./components/CourtProgress"
import { IdentitySetup } from './components/IdentitySetup'
import { prepareBattleArt, RubyBattleMap } from './components/RubyBattleMap'
import { RivalBattleMap } from './components/RivalBattleMap'
import {
  hasPlayerProfile,
  readPlayerProfile,
  recordPlayerVictory,
  type PlayerProfile,
} from './playerProfile'
import './components/identity-setup.css'
import { musicAvailable, musicAwaitingGesture, musicGestureUnlocked, primeMusic, readMusicState, stopMusic, toggleMusic } from './music'
import { playLobbySfx, readSfxEnabled, toggleSfx } from './sfx'
import { SfxMark } from './components/SfxMark'
import { DragonLab } from './components/DragonLab'
import { FilmControls, FilmHub } from './film/FilmHub'
import { isAnticipationDemo } from './demo/anticipationDemo'
import {
  isFilmHash,
  readFilmShot,
  type FilmShot,
} from './film/shots'
import {
  isSovereignUnlocked,
  unlockHint,
  loadCampaignProgress,
  campaignResults,
  standingDescription,
  standingTone,
  SOVEREIGN_CHAIN,
} from './campaignProgress'
import { GAME_DATA } from '../server/game-data'
import { formatArmySummary, trainedArmyCount } from '../server/battle-army'
import { sessionOutcomeMeta } from '../server/session-outcome'
import { gemUses, gemRewards } from './gemHelp'
import { BATTLE_GEMS, canBuild, canTrain, type CurrencyBalances, type CurrencyKind, type KingdomEconomy, type MatchResult, type MatchRewardMods } from '../server/kingdom-economy'
import { Icon3D } from './components/Icon3D'
import { isPotionName, potionIconKind } from './icons3d'
import type { OpponentId } from '../server/rival-profiles'
import { useKingdomEconomy } from './useKingdomEconomy'
import {
  downloadPlaytestLedger,
  logFeatureUsed,
  logOnboardingStep,
  playtestQuotaApplies,
  playtestQuotaExhausted,
  playtestTesterId,
} from './playtestLedger'
import {
  attachPlaytestFeedbackLeaveGuard,
  shouldAskPlaytestFeedback,
} from './playtestFeedback'
import { PlaytestFeedbackForm } from './components/PlaytestFeedbackForm'
import './kingdom-home.css'
import './icon-overrides.css'
import './battle-picker.css'
import './ruby-battle-map.css'
import './leaderboard.css'
import './loading-reveal.css'

type Notice = string | null
type IrisPhase = 'idle' | 'closing' | 'closed' | 'opening'
type HomePanel = 'shop' | 'troops' | 'friends' | 'leaderboard' | 'dragon' | null
type ShopItem = { icon: string; name: string; detail: string; currency: CurrencyKind; cost: number }

const landmarkStart = (item: typeof decorBuilderItems[number]) =>
  `${landmarkTarget(item.site)} starts each battle with ${landmarkTroops(item) === 1 ? 'one extra troop' : 'two extra troops'}.`
const landmarkBonus = (item: typeof decorBuilderItems[number]) =>
  item.ward ? `${landmarkStart(item)} Fire and Freeze cannot hit it while you hold it.` : landmarkStart(item)

const KINGDOM_TOUR = {
  builder: { step: 0, title: 'This is Map Builder.' },
  gems: { step: 0, title: 'These are gems.', target: '.kh-currency.gems', panel: 'troops', next: 'record' },
  record: { step: 3, title: 'This is your battle record.', target: '.kh-record', panel: 'leaderboard', next: 'battle' },
  battle: { step: 4, title: 'This is where you start a battle.', target: '.kh-battle', panel: null, next: undefined },
} as const

// The HUD and dock scale independently. Measure the rendered control only on layout changes.
function LobbySpotlight({ target }: { target: string }) {
  const frame = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const ring = frame.current!
    const home = ring.closest('.kingdom-home')
    const control = home?.querySelector<HTMLElement>(target)
    if (!control) return
    control.classList.add('kh-spotlit-control')
    const surface = control.querySelector<HTMLElement>('.kh-dock-icon') ?? control
    const align = () => {
      const box = control.getBoundingClientRect()
      const origin = ring.parentElement!.getBoundingClientRect()
      const face = surface.getBoundingClientRect()
      const scale = face.width / surface.offsetWidth
      const radius = parseFloat(getComputedStyle(surface).borderTopLeftRadius) * scale
      ring.style.setProperty('--face-radius', radius + 2 + 'px')
      ring.style.setProperty('--face-inset', [
        face.top - box.top, box.right - face.right, box.bottom - face.bottom, face.left - box.left,
      ].map(distance => distance + 2 + 'px').join(' '))
      Object.assign(ring.style, {
        left: box.left - origin.left - 4 + 'px', top: box.top - origin.top - 4 + 'px',
        width: box.width + 8 + 'px', height: box.height + 8 + 'px',
      })
    }
    control.focus({ preventScroll: true })
    align()
    const frameId = requestAnimationFrame(align)
    const observer = new ResizeObserver(align)
    observer.observe(control)
    if (surface !== control) observer.observe(surface)
    observer.observe(ring.parentElement!)
    home?.addEventListener('scroll', align, true)
    window.addEventListener('resize', align)
    return () => {
      cancelAnimationFrame(frameId)
      control.classList.remove('kh-spotlit-control')
      observer.disconnect()
      home?.removeEventListener('scroll', align, true)
      window.removeEventListener('resize', align)
    }
  }, [target])
  return <div ref={frame} className="kh-spotlight" aria-hidden="true" />
}

const HUDButton = ({ label, icon, image, notice, onClick, className, inert }: { label: string; icon?: string; image?: string; notice?: string; onClick: () => void; className?: string; inert?: boolean }) => (
  <button className={`kh-dock-item${className ? ` ${className}` : ''}`} inert={inert} onClick={onClick} aria-label={label}>
    <span className="kh-dock-icon">{image ? <img src={image} alt="" /> : icon}</span>
    <b>{label}</b>
    {notice && <i>{notice}</i>}
  </button>
)

export const BattleLoading = ({ court = false }: {court?: boolean}) => (
  <section className="battle-loading" aria-label={court ? "Court loading screen" : "Battle loading screen"}>
    <img className="battle-loading-art" src={battleLoadingImage} alt="Two armies face each other in Ruby's realm" />
    <div className="battle-loading-copy">
      {court ? <CourtProgress /> : <>
      <h2 aria-live="polite">Preparing your kingdom…</h2>
      <div className="battle-loading-progress" role="progressbar" aria-label="Preparing your kingdom">
        <span />
      </div>
      </>}
    </div>
  </section>
)


const opponents: Array<{ name: OpponentId; realm: string; story: string; tendency: string; tip: string; image: string }> = [
  { name: 'Empress Ruby', realm: 'CRIMSON JEWEL', image: rubyOpponent,
    story: 'Ruby lost her brother in a flood when a lord closed the only bridge. Now she sends spies ahead of her army to find out who controls every crossing.',
    tendency: 'She watches where you send troops. Repeat a move and she may be waiting for you.',
    tip: 'Try a different route if she keeps blocking you.',
  },
  { name: 'Queen Marigold', realm: 'SUNSTONE KINGDOM', image: sunstoneOpponent,
    story: 'When an army surrounded Sunstone, Marigold opened the palace gates to every family in the valley. She slept by the entrance until the last cart arrived.',
    tendency: 'She often sends troops to a threatened site before she attacks.',
    tip: 'Watch which site she leaves with fewer guards.',
  },
  { name: 'Duke Bramble', realm: 'FROSTPINE REALM', image: frostpineOpponent,
    story: 'Bramble once spent three nights watching the guards at a mountain pass. On the fourth, he walked his army through while both patrols were at supper.',
    tendency: 'He looks for sites you leave unguarded when you attack.',
    tip: 'Check how many troops will stay behind before you move.',
  },
  { name: 'Lord Cinder', realm: 'EMBERFORGE EMPIRE', image: emberforgeOpponent,
    story: 'Cinder won his first battle at dawn. By the time a messenger reached the next town with the news, Cinder was already at its gates.',
    tendency: 'He often attacks again before you can rebuild your defenses.',
    tip: 'Keep pikemen close enough to defend a second site.',
  },
  ...frontierIds.map(name=>{
    const f=frontiers[name]
    return {name,realm:f.realm.toUpperCase(),story:f.story,tendency:f.weather+' · '+f.doctrine,tip:f.tip,image:frontierPortraits[name]}
  }),
]

const BattlePicker = ({
  onEquip,
  onClose,
  onChoose,
  onLocked,
}: {
  onClose: () => void
  onChoose: (name: OpponentId) => void
  onEquip?: () => void
  onLocked: (name: OpponentId) => void
}) => {
  const progress = loadCampaignProgress()
  const scroll = useRef<HTMLDialogElement>(null)
  const [ruler, setRuler] = useState<typeof opponents[number]>()
  useLayoutEffect(() => {
    if (ruler) scroll.current?.showModal()
  }, [ruler])
  return (
    <section className="battle-picker" aria-label="Choose a game mode" onClick={onClose}>
      <div className="battle-picker-panel" onClick={(event) => event.stopPropagation()}>
        <button className="battle-picker-close" onClick={onClose} aria-label="Close battle menu">×</button>
        <h2>CHOOSE YOUR OPPONENT</h2>
        <p>{onEquip ? <>You have no potions. Your rival can still use theirs. <button type="button" style={{color: 'inherit', font: 'inherit', textDecoration: 'underline', background: 'none', border: 0, cursor: 'pointer'}} onClick={onEquip}>Shop before battle</button></>
          : "Win or lose, finish the battle to face the next ruler. Surrendering doesn’t count."}</p>
        <div className="battle-opponents">
          {opponents.map((opponent, index) => {
            const playable = isSovereignUnlocked(opponent.name, progress)
            return (
              <div className="ruler-card" key={opponent.name}>
                <button
                  className={`battle-opponent${index === 0 ? ' ruby' : ''}${playable ? '' : ' locked'}`}
                  type="button"
                  title={playable ? opponent.realm : unlockHint(opponent.name)}
                  onClick={() => playable ? onChoose(opponent.name) : onLocked(opponent.name)}
                >
                  <figure><img src={opponent.image} alt="" /></figure>
                  <b>{opponent.name}</b>
                  <small>{opponent.realm}</small>
                  {!playable && <small>Face {opponents[index - 1].name.split(' ')[1]} first</small>}
                </button>
                <button type="button" className="ruler-about" aria-haspopup="dialog" onClick={() => setRuler(opponent)}>About {opponent.name}</button>
              </div>
            )
          })}
        </div>
        {ruler && <dialog ref={scroll} onClose={() => setRuler(undefined)} className="ruler-scroll" aria-labelledby="ruler-name">
          <form method="dialog">
            <h3 id="ruler-name">{ruler.name}</h3>
            <p>{ruler.story}</p>
            <h4>How {ruler.name.split(' ')[1]} fights</h4>
            <p>{ruler.tendency}</p>
            <p><strong>Rowan’s advice</strong> {ruler.tip}</p>
            <button type="submit">Back to opponents</button>
          </form>
        </dialog>}
      </div>
    </section>
  )
}

const Leaderboard = ({
  onClose,
  touring,
  youName,
  youKingdom,
}: {
  onClose: () => void
  touring: boolean
  youName: string
  youKingdom: string
}) => {
  const matches = campaignResults()
  const progress = loadCampaignProgress()
  return (
    <section className="leaderboard home-panel-overlay" aria-label="Battle record" onClick={onClose} onKeyDown={event => { if (event.key === 'Escape') onClose() }}><div className="leaderboard-card" onClick={event => event.stopPropagation()}>
      <button className="leaderboard-close" autoFocus={touring} onClick={onClose} aria-label="Close record">×</button>
      <header><span>♜</span><div><h2>BATTLE RECORD</h2><p>{youName} · {youKingdom}</p></div></header>
      <div className="leaderboard-list">{SOVEREIGN_CHAIN.map((rival, index) => {
        const results = matches.filter(m => m.opponent === rival).map(m => sessionOutcomeMeta(m.outcome).side)
        const prior = SOVEREIGN_CHAIN[index - 1]
        const count = (side: MatchResult) => results.filter(result => result === side).length
        const items = decorBuilderItems.filter(item => item.after === rival).map(item => item.label.toLowerCase()).join(' and ')
        const locked = prior && !progress.faced.includes(prior)
        return <div className="leaderboard-row" key={rival}>
          <span className="leaderboard-player"><b>{rival}</b><small>{locked ? 'Finish your battle with ' + prior + ' first.' : !items ? opponents[index].tendency : progress.faced.includes(rival) ? 'You can buy the ' + items + '.' : 'Finish this battle to buy the ' + items + ' in Map Builder.'}</small></span>
          <span className="leaderboard-player">{results.length ? count('victory') + ' won · ' + count('defeat') + ' lost · ' + count('draw') + ' drawn' : locked ? 'Locked' : 'No battles yet'}{results.length > 0 && <small>{standingDescription(standingTone(progress.standing[rival]))}</small>}</span>
        </div>
      })}</div>
      <footer className="leaderboard-foot">Wins improve your standing with each ruler. Losses and surrenders lower it. Draws and practice leave it unchanged.</footer>
    </div></section>
  )
}

const roleIcon: Record<string, string> = {
  infantry: '🛡',
  ranged: '🏹',
  cavalry: '♞',
  siege: '🔨',
  support: '🩹',
}

const siteIcon: Record<string, string> = {
  home: '🏠',
  outpost: '⛩',
  castle: '🏰',
}

const troopNameById = (id: string) =>
  GAME_DATA.troops.find((troop) => troop.id === id)?.name ?? id

const unlockHintForTroop = (troopId: string, standing: string[]) => {
  const trainers = GAME_DATA.buildings.filter((building) => building.trains.includes(troopId))
  if (!trainers.length) return 'Unavailable'
  const missing = trainers.find((building) => !standing.includes(building.id))
  if (missing) return `Needs ${missing.name}`
  return null
}

const UPGRADE_POTIONS: ShopItem[] = [
  { icon: '🧪', name: 'HEALING POTION', detail: 'Start with 2 extra castle troops. Add up to 2 pikemen later.', currency: 'gems', cost: 120 },
  { icon: '🏹', name: 'RAPID FIRE POTION', detail: 'Reload all blue archers and speed up future shots.', currency: 'gems', cost: 150 },
  { icon: '🔥', name: 'FIRE POTION', detail: 'Remove up to 2 defenders. Send pikemen to take the site.', currency: 'gems', cost: 180 },
  { icon: '❄️', name: 'FREEZE POTION', detail: 'Stop one enemy site from moving troops or firing next turn.', currency: 'gems', cost: 240 },
]

const ownsBattlePotion = (shopOwned: string[]) =>
  UPGRADE_POTIONS.some((potion) => shopOwned.includes(potion.name))

const PotionWarnModal = ({
  equipped,
  onBuyPotions,
  onPlayAnyway,
  onClose,
}: {
  equipped: boolean
  onBuyPotions: () => void
  onPlayAnyway: () => void
  onClose: () => void
}) => (
  <section
    className="potion-warn-overlay"
    aria-label={equipped ? 'Ready for Ruby' : 'No potions warning'}
    role="dialog"
    aria-modal="true"
    onClick={onClose}
  >
    <div className="potion-warn-card" onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        className="potion-warn-close"
        onClick={onClose}
        aria-label="Close"
      >
        ×
      </button>
      <header>
        <span aria-hidden="true">🧪</span>
        <div>
          <h2>{equipped ? 'READY FOR RUBY' : 'NO POTIONS YET'}</h2>
          <p>OPTIONAL FOR EVERY BATTLE</p>
        </div>
      </header>
      <div className="potion-warn-body">
        {equipped ? <p>Tap a potion, then a highlighted site, before you move. The Shrine restores one spent potion every other turn.</p> : <>
        <p>Practice potions stay in the Vale. Your rival brings potions, but you can win without them.</p>
        <p>Fire removes up to 2 defenders before you attack. Hold the Shrine to refill your potions.</p>
        </>}
      </div>
      <div className="potion-warn-actions">
        <button type="button" className="potion-warn-buy" onClick={onBuyPotions}>
          {equipped ? 'Buy more' : 'Buy Potions'}
        </button>
        <button type="button" className="potion-warn-play" onClick={onPlayAnyway}>
          {equipped ? 'Play Ruby' : 'Play Anyway'}
        </button>
      </div>
    </div>
  </section>
)

const UpgradesCatalog = ({
  economy,
  onBuy,
  onNotice,
}: {
  economy: KingdomEconomy
  onBuy: (item: ShopItem, event?: ReactMouseEvent) => string | null
  onNotice: (message: string) => void
}) => {

  return <div className="home-shop home-troop-catalog">
    <section>
      <p className="home-shop-earn"><strong>{economy.balances.gems.toLocaleString()} gems · {UPGRADE_POTIONS.filter(p => economy.shopOwned.includes(p.name)).length} equipped</strong> · Buy a potion once to use it in every battle. Paid landmarks in Map Builder add 2 troops at one site.</p>
      <details className="home-shop-earn"><summary style={{cursor:"pointer"}}>How do I earn gems?</summary>{gemRewards}</details>
      <div className="home-panel-cards">
      {UPGRADE_POTIONS.map((potion) => {
        const owned = economy.shopOwned.includes(potion.name)
        const canAfford = economy.balances[potion.currency] >= potion.cost
        return <article key={potion.name} className={owned ? 'shop-item-bought' : ''}>
          <i><Icon3D kind={potionIconKind(potion.name)} size={54} /></i>
          <b>{potion.name}</b>
          <small>{potion.detail} · <Icon3D kind="gem" size={16} /> {potion.cost.toLocaleString()}</small>
          <button
            disabled={owned || !canAfford}
            onClick={(event) => {
              const reason = onBuy(potion, event)
              if (reason) onNotice(reason)
            }}
          >{owned ? 'BOUGHT' : canAfford ? 'BUY' : 'NEED MORE'}</button>
        </article>
      })}
    </div></section>
  </div>
}

const ShopCatalog = ({
  balances,
  bought,
  onBuy,
}: {
  balances: CurrencyBalances
  bought: string[]
  onBuy: (item: ShopItem, event?: ReactMouseEvent) => string | null
}) => {
  const categories: Array<[string, ShopItem[]]> = [
    // Everything is priced in gems. A fresh session purse holds 500 — still
    // session-only, never persisted.
    ['WEAPONS', [
      { icon: '🏹', name: 'LONG BOW', detail: '+1 attack power next battle', currency: 'gems', cost: 220 },
      { icon: '⚔', name: 'RUBY SPEAR', detail: 'Keepsake (no battle effect yet)', currency: 'gems', cost: 45 },
      { icon: '🔨', name: 'SIEGE HAMMER', detail: 'Keepsake (no battle effect yet)', currency: 'gems', cost: 380 },
      { icon: '🗡', name: 'MOONLIT DAGGER', detail: 'Keepsake (no battle effect yet)', currency: 'gems', cost: 80 },
    ]],
    ['RESOURCES & POTIONS', [
      { icon: '🧪', name: 'HEALING POTION', detail: 'Start with 2 extra castle troops. Add up to 2 pikemen later.', currency: 'gems', cost: 120 },
      { icon: '💎', name: 'GEM POUCH', detail: 'Keepsake (no battle effect yet)', currency: 'gems', cost: 60 },
    ]],
    ['BOOSTS', [
      { icon: '⚡', name: 'HASTE ELIXIR', detail: 'Faster marches next battle', currency: 'gems', cost: 55 },
      { icon: '🛡', name: 'WARDING TONIC', detail: 'First defense +1 next battle', currency: 'gems', cost: 300 },
      { icon: '🔥', name: 'EMBER OIL', detail: 'Keepsake (no battle effect yet)', currency: 'gems', cost: 100 },
      { icon: '🍀', name: 'FORTUNE CHARM', detail: 'Keepsake (no battle effect yet)', currency: 'gems', cost: 40 },
    ]],
    ['BUILDINGS & DECOR', [
      { icon: '🏰', name: 'CASTLE KIT', detail: 'Royal decorations', currency: 'gems', cost: 450 },
      { icon: '⛲', name: 'ROYAL FOUNTAIN', detail: 'Kingdom landmark', currency: 'gems', cost: 70 },
      { icon: '🏮', name: 'CRIMSON LANTERNS', detail: 'Light your paths', currency: 'gems', cost: 120 },
      { icon: '🚩', name: 'BANNER SET', detail: 'Fly your colors', currency: 'gems', cost: 180 },
    ]],
  ]
  return <div className="home-shop home-shop-purchasable">
    {categories.map(([category, items]) => <section key={category}><h3>{category}</h3><div className="home-panel-cards">
      {items.map((item) => {
        const owned = bought.includes(item.name)
        // Healing adds castle troops. Haste shortens a march. The rest do not
        // change a fight, so they stay on the shelf.
        const usable = item.name === 'HEALING POTION' || item.name === 'HASTE ELIXIR'
        const canBuy = usable && balances[item.currency] >= item.cost
        return <article className={owned ? 'shop-item-bought' : ''} key={item.name}>
          <i>{isPotionName(item.name) ? <Icon3D kind={potionIconKind(item.name)} size={54} /> : item.name === 'GEM POUCH' ? <Icon3D kind="gem" size={54} /> : item.icon}</i>
          <b>{item.name}</b>
          <small>{usable ? item.detail : 'Coming Soon'} · <Icon3D kind="gem" size={16} /> {item.cost.toLocaleString()}</small>
          <button
            disabled={owned || !canBuy}
            onClick={(event) => { if (usable) onBuy(item, event) }}
          >{owned ? 'BOUGHT' : usable ? (canBuy ? 'BUY' : 'NEED MORE') : 'COMING SOON'}</button>
        </article>
      })}
    </div></section>)}
  </div>
}

const HomePanel = ({
  panel,
  touring,
  onClose,
  economy,
  onBuy,
  onTrain,
  onBuild,
  onNotice,
  youName,
  youKingdom,
}: {
  touring: boolean
  panel: Exclude<HomePanel, null>
  onClose: () => void
  economy: KingdomEconomy
  onBuy: (item: ShopItem, event?: ReactMouseEvent) => string | null
  onTrain: (troopId: string) => string | null
  onBuild: (buildingId: string) => string | null
  onNotice: (message: string) => void
  youName: string
  youKingdom: string
}) => {
  if (panel === 'leaderboard') {
    return <Leaderboard onClose={onClose} touring={touring} youName={youName} youKingdom={youKingdom} />
  }
  if (panel === 'dragon') {
    return <DragonLab onClose={onClose} />
  }
  const healing = UPGRADE_POTIONS[0]
  const equipped = economy.shopOwned.includes(healing.name)
  const recommend = touring && !equipped && economy.balances.gems >= healing.cost
  const panels = {
    shop: {
      title: 'ROYAL SHOP',
      subtitle: 'EVERYTHING IS BOUGHT WITH GEMS',
      crest: '✦',
      content: (
        <>
          <p className="home-shop-earn">
            <Icon3D kind="gem" size={18} /> Win or draw to keep the {BATTLE_GEMS.capture} gems you earn per capture. Your gems and purchases are saved in this browser.
          </p>
          <ShopCatalog balances={economy.balances} bought={economy.shopOwned} onBuy={onBuy} />
        </>
      ),
    },
    troops: {
      title: 'UPGRADES',
      subtitle: !touring ? 'POTIONS FOR BATTLE' : equipped
        ? 'Healing equipped! Use it before moving to keep your turn. Close to continue.'
        : recommend ? `Buy Healing for ${healing.cost} gems or close to save your gems.` : 'Win or draw to earn more gems. Close to continue.',
      crest: touring ? <Rowan className="kh-shop-rowan" /> : '🧪',
      content: <UpgradesCatalog economy={economy} onBuy={onBuy} onNotice={onNotice} />,
    },
    friends: {
      title: 'ALLIES', subtitle: 'COMING SOON', crest: '♛',
      content: <p className="home-shop-earn">Allies are not live in this playtest build.</p>,
    },
  } as const
  const current = panels[panel]
  return <section className={`home-panel-overlay ${panel}`} data-recommend-healing={recommend || undefined} aria-label={current.title} onClick={onClose} onKeyDown={event => { if (event.key === 'Escape') onClose() }}><div className="home-panel-card" onClick={(event) => event.stopPropagation()}>
    <button className="home-panel-close" autoFocus={touring} onClick={onClose} aria-label={`Close ${current.title.toLowerCase()}`}>×</button>
    <header><span>{current.crest}</span><div><h2>{current.title}</h2><p aria-live="polite">{current.subtitle}</p></div></header>
    {current.content}
  </div></section>
}


const isLegacyRubyHash = () =>
  typeof window !== 'undefined' && window.location.hash.replace(/^#/, '').trim() === 'ruby'

if (isLegacyRubyHash()) prepareBattleArt(true)

const readBootFilmShot = (): FilmShot | undefined =>
  typeof window !== 'undefined' && isFilmHash() ? readFilmShot() : undefined

export default function KingdomHome({ visualPreview = false, bootLoaded = false, entryReady = true, lobbyMusicReady = true }: {
  visualPreview?: boolean
  bootLoaded?: boolean
  entryReady?: boolean
  lobbyMusicReady?: boolean
}) {
  // src/demo/anticipationDemo.ts call site 1 of 3.
  const rubyPreview = isLegacyRubyHash() || isAnticipationDemo()
  const bootFilm = readBootFilmShot()
  const filmSkipChrome = Boolean(bootFilm)
  const playtest = playtestQuotaApplies()
  const skipBootLoading = bootLoaded || rubyPreview || filmSkipChrome || playtest
  const [notice, setNotice] = useState<Notice>(null)
  const [noticeVisible, setNoticeVisible] = useState(false)
  const [homePanel, setHomePanel] = useState<HomePanel>(() =>
    bootFilm?.boot.kind === 'dragon' ? 'dragon' : null,
  )
  const { economy, buy, train, build, grantMatch } = useKingdomEconomy()
  const [builderOpen, setBuilderOpen] = useState(false)
  const [lobbyRendered, setLobbyRendered] = useState(false)
  const onLobbyFirstFrame = useCallback(() => setLobbyRendered(true), [])
  const [placed, setPlaced] = useState<string[]>([])
  const [activeLandmark, setActiveLandmark] = useState(() => getActiveLandmark())
  const [info, setInfo] = useState<typeof decorBuilderItems[number]>()
  const infoScroll = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (info) infoScroll.current?.showModal()
  }, [info])
  const [purchase, setPurchase] = useState<string>()
  const [faced, setFaced] = useState<string[]>(() => loadCampaignProgress().faced)
  const guide = useRef<HTMLDialogElement>(null)
  const remaining = SOVEREIGN_CHAIN.filter(name => !faced.includes(name))
  const [next, following] = remaining
  const guard = decorBuilderItems.find(item => item.type === activeLandmark && (!item.ward || economy.shopOwned.includes(landmarkKey(item.type))))
  const shopItem = decorBuilderItems.find(item => item.type === purchase)
  const price = shopItem ? landmarkCost(shopItem) : 0
  const chooseLandmark = (type: string) => {
    setPurchase(undefined)
    if (decorBuilderItems.some(item => item.type === type && item.ward)) return setActiveLandmark(type)
    window.dispatchEvent(new CustomEvent('skirmish-builder-choose', { detail:type }))
  }
  const isLocalhost =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname.endsWith('.localhost'))
  const [profile, setProfile] = useState<PlayerProfile>(() => readPlayerProfile())
  const [needsIdentity, setNeedsIdentity] = useState(
    () => !rubyPreview && !filmSkipChrome && !hasPlayerProfile(),
  )
  const [tutorialStep, setTutorialStep] = useState<LobbyTourStage | null>(null)
  const [draggingBuilderItem, setDraggingBuilderItem] = useState<BuilderMonument | null>(null)
  const noticeHideTimer = useRef<number | null>(null)
  const noticeClearTimer = useRef<number | null>(null)
  const gemCounterRef = useRef<HTMLButtonElement>(null)
  const [gemSpend, setGemSpend] = useState<{ amount: number; key: number } | null>(null)
  const gemSpendKey = useRef(0)
  const playSpendFx = (cost: number, event?: ReactMouseEvent) => {
    const x = event?.clientX ?? window.innerWidth * 0.5
    const y = event?.clientY ?? window.innerHeight * 0.55
    burstSpendGems(gemCounterRef.current, x, y, spendGemCount(cost))
    setGemSpend({ amount: cost, key: ++gemSpendKey.current })
  }
  useEffect(() => {
    if (!gemSpend) return
    const timer = window.setTimeout(() => setGemSpend(null), 900)
    return () => window.clearTimeout(timer)
  }, [gemSpend])
  const [battleLoading, setBattleLoading] = useState(!skipBootLoading)
  const [gameEntering, setGameEntering] = useState(skipBootLoading)
  const [battlePicker, setBattlePicker] = useState(false)
  const [potionWarnOpen, setPotionWarnOpen] = useState(false)
  const potionWarningSeen = useRef(false)
  const previewRuler = import.meta.env.DEV && rubyPreview
    ? opponents.find(o=>o.name.split(' ')[1].toLowerCase()===new URLSearchParams(location.search).get('realm'))?.name : undefined
  const bootIntoRuby =
    rubyPreview ||
    bootFilm?.boot.kind === 'guided' ||
    bootFilm?.boot.kind === 'live'
  const [battleOpponent, setBattleOpponent] = useState<string | null>(
    bootIntoRuby ? previewRuler ?? 'Empress Ruby' : null,
  )
  const [activeBattleMap, setActiveBattleMap] = useState<string | null>(
    bootIntoRuby ? previewRuler ?? 'Empress Ruby' : null,
  )
  const [rubyIntroStarted, setRubyIntroStarted] = useState(() => bootIntoRuby)
  const challenger = battleOpponent !== 'Empress Ruby' && opponents.find(o => o.name === battleOpponent)
  const [irisPhase, setIrisPhase] = useState<IrisPhase>('idle')
  const [testerId] = useState(() => playtestTesterId())
  const [quotaUsed, setQuotaUsed] = useState(() => playtestQuotaExhausted())
  const [feedbackOpen, setFeedbackOpen] = useState(() => shouldAskPlaytestFeedback())
  const [guidedBattle, setGuidedBattle] = useState(() => bootFilm?.boot.kind === 'guided')
  const [filmGuideStart, setFilmGuideStart] = useState(
    () =>
      bootFilm?.boot.kind === 'guided' ? bootFilm.boot.guideStart ?? 0 : 0,
  )
  const [filmSidePanel, setFilmSidePanel] = useState<'record' | undefined>(
    () => (bootFilm?.boot.kind === 'live' ? bootFilm.boot.sidePanel : undefined),
  )
  const [filmSidePanelOpen, setFilmSidePanelOpen] = useState<boolean | undefined>(
    () =>
      bootFilm?.boot.kind === 'live' ? bootFilm.boot.sidePanelOpen : undefined,
  )
  const [filmChatOpen, setFilmChatOpen] = useState<boolean | undefined>(
    () => (bootFilm?.boot.kind === 'live' ? bootFilm.boot.chatOpen : undefined),
  )
  const [filmTurnsLeft, setFilmTurnsLeft] = useState<number | undefined>(
    () => (bootFilm?.boot.kind === 'live' ? bootFilm.boot.turnsLeft : undefined),
  )
  const [filmRubyDragon, setFilmRubyDragon] = useState(
    () => (bootFilm?.boot.kind === 'live' ? Boolean(bootFilm.boot.rubyDragon) : false),
  )
  const [filmMontage, setFilmMontage] = useState(
    () => (bootFilm?.boot.kind === 'live' ? Boolean(bootFilm.boot.montage) : false),
  )
  const [filmSeedChat, setFilmSeedChat] = useState(
    () => (bootFilm?.boot.kind === 'live' ? Boolean(bootFilm.boot.seedChat) : false),
  )
  const [filmMapKey, setFilmMapKey] = useState(0)
  const [showFilmHub, setShowFilmHub] = useState(
    () => bootFilm?.boot.kind === 'hub',
  )
  const [lessonDone, setLessonDone] = useState(true)
  const [musicOn, setMusicOn] = useState(() => readMusicState().on)
  const [sfxOn, setSfxOn] = useState(() => readSfxEnabled())
  const [musicBlocked, setMusicBlocked] = useState(() => musicAwaitingGesture())
  // Browsers will not start audio until the page has been touched, so this tries
  // now and again on the first gesture.
  useEffect(() => {
    const updateMusicStatus = (event: Event) =>
      setMusicBlocked(
        Boolean(
          (event as CustomEvent<{ awaitingGesture?: boolean }>).detail
            ?.awaitingGesture,
        ),
      )
    window.addEventListener('skirmish-music-status', updateMusicStatus)
    return () =>
      window.removeEventListener('skirmish-music-status', updateMusicStatus)
  }, [])
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest('button') : null
      if (!(target instanceof HTMLButtonElement) || target.closest('.ruby-battle-map')) return
      if (target.classList.contains('kh-builder-toggle')) playLobbySfx('panel-open')
      else if (target.classList.contains('kh-dock-item')) playLobbySfx('click')
      else if (target.closest('.kh-builder-tabs')) playLobbySfx('tab-switch')
      else if (target.closest('.kh-builder-actions')) {
        const action = target.closest('button')?.textContent?.trim().toUpperCase()
        playLobbySfx(action === 'SAVE' ? 'save-confirm' : action === 'CANCEL' ? 'panel-open' : 'click')
      }
      else if (target.closest('.home-panel-close')) playLobbySfx('click')
      else playLobbySfx('click')
    }
    const handleDragStart = (event: DragEvent) => {
      const target = event.target instanceof Element ? event.target.closest('[draggable="true"]') : null
      if (target?.closest('.kh-builder')) playLobbySfx('click')
    }
    const handleMonumentPlaced = (event: Event) => {
      const type = (event as CustomEvent<string>).detail
      setPlaced(items => items.includes(type) ? items : [...items,type])
      setActiveLandmark(type)
      setPurchase(undefined)
      playLobbySfx('monument-place')
    }
    window.addEventListener('click', handleClick, true)
    window.addEventListener('dragstart', handleDragStart, true)
    window.addEventListener('skirmish-builder-monument-placed', handleMonumentPlaced)
    return () => {
      window.removeEventListener('click', handleClick, true)
      window.removeEventListener('dragstart', handleDragStart, true)
      window.removeEventListener('skirmish-builder-monument-placed', handleMonumentPlaced)
    }
  }, [])
  useEffect(() => {
    if (!lobbyMusicReady) return
    const lobbyVisible =
      !battleLoading && activeBattleMap === null && irisPhase === 'idle'
    if (!lobbyVisible) {
      stopMusic()
      return
    }
    if (!musicGestureUnlocked()) setMusicBlocked(true)
    return primeMusic()
  }, [battleLoading, activeBattleMap, irisPhase, lobbyMusicReady])
  useEffect(() => {
    if (skipBootLoading) return
    let active = true
    const art = new Image()
    art.src = battleIcon
    void art.decode().catch(() => undefined).then(() => {
      if (!active) return
      setGameEntering(true)
      setBattleLoading(false)
    })
    return () => { active = false }
  }, [skipBootLoading])
  const startBuilderDrag = (dataTransfer: DataTransfer, type: string) => {
    setDraggingBuilderItem(type as BuilderMonument)
    dataTransfer.setData('application/x-skirmish-monument', type)
    dataTransfer.effectAllowed = 'copy'
    window.dispatchEvent(new CustomEvent('skirmish-builder-drag-start', { detail: type }))
    // The map supplies the placement preview; suppress the browser's large
    // default drag image of the Builder card so it cannot cover that preview.
    const transparentDragImage = document.createElement('div')
    transparentDragImage.style.cssText = 'position:fixed;left:-100px;top:-100px;width:1px;height:1px;opacity:0;pointer-events:none'
    document.body.appendChild(transparentDragImage)
    dataTransfer.setDragImage(transparentDragImage, 0, 0)
    window.setTimeout(() => transparentDragImage.remove(), 0)
  }
  const show = (message: string) => {
    if (noticeHideTimer.current) window.clearTimeout(noticeHideTimer.current)
    if (noticeClearTimer.current) window.clearTimeout(noticeClearTimer.current)
    setNotice(message)
    setNoticeVisible(true)
    playLobbySfx('notification')
    noticeHideTimer.current = window.setTimeout(() => setNoticeVisible(false), 1900)
    noticeClearTimer.current = window.setTimeout(() => setNotice(null), 2160)
  }
  const saveBuilderMap = () => {
    window.dispatchEvent(new CustomEvent('skirmish-builder-map-save', {detail:guard?.type}))
    setBuilderOpen(false)
    if (tutorialStep === 'builder') {
      markSessionLesson('gems')
      setTutorialStep('gems')
      return
    }
    show((guard ? landmarkBonus(guard) + ' ' : 'Map saved. ') + (playtest ? 'Select Play Ruby to begin.' : 'Select Battle! to choose a rival.'))
  }
  const openBuilder = () => {
    logFeatureUsed('map_builder')
    const saved = getBuilderMap()
    setPlaced(saved.map(item => item.type))
    setActiveLandmark(getActiveLandmark())
    setPurchase(undefined)
    setFaced(loadCampaignProgress().faced)
    setBuilderOpen(true)
  }
  useEffect(() => {
    if (builderOpen) window.dispatchEvent(new Event('skirmish-builder-edit-start'))
  }, [builderOpen])
  const cancelBuilder = () => {
    setActiveLandmark(getActiveLandmark())
    window.dispatchEvent(new Event('skirmish-builder-edit-cancel'))
    setBuilderOpen(false)
  }
  const openHomePanel = (panel: Exclude<HomePanel, null>) => {
    logFeatureUsed(panel)
    setHomePanel(panel)
  }
  const tourStep = tutorialStep && tutorialStep !== 'builder' ? KINGDOM_TOUR[tutorialStep] : null
  const readyToBattle = tutorialStep === 'battle'
  const builderTour = tutorialStep === 'builder' && builderOpen
  const advanceTutorial = () => {
    if (!tourStep) return
    markSessionLesson(tourStep.next)
    logOnboardingStep(tourStep.step, tourStep.next ? 'next' : 'complete', tourStep.title)
    setHomePanel(null)
    setTutorialStep(tourStep.next ?? null)
  }
  const skipTutorial = () => {
    if (tutorialStep !== null) {
      const step = KINGDOM_TOUR[tutorialStep]
      markSessionLesson()
      logOnboardingStep(step.step, 'skip', step.title)
    }
    setHomePanel(null)
    setTutorialStep(null)
  }
  const [valeLoading, setValeLoading] = useState(false)
  const autoLesson = useRef(false)
  const startLobbyTour = (stage: LobbyTourStage = 'builder') => {
    markSessionLesson(stage)
    setTutorialStep(stage)
    if (stage === 'builder') openBuilder()
  }
  const [resumeTour, setResumeTour] = useState(pendingLobbyTour)
  useEffect(() => {
    if (!resumeTour || rubyPreview || filmSkipChrome || battleLoading ||
        needsIdentity || feedbackOpen || activeBattleMap || quotaUsed) return
    setResumeTour(undefined)
    startLobbyTour(resumeTour)
  }, [resumeTour, rubyPreview, filmSkipChrome, battleLoading, needsIdentity, feedbackOpen, activeBattleMap, quotaUsed])
  const leaveBattle = () => {
    if (autoLesson.current && guidedBattle && !playtestQuotaExhausted()) startLobbyTour()
    if (guidedBattle) {
      try { sessionStorage.setItem(LOBBY_ARRIVAL_KEY, '1') } catch { /* Storage may be unavailable. */ }
    }
    autoLesson.current = false
    setValeLoading(false)
    setActiveBattleMap(null)
    setRubyIntroStarted(false)
    setBattleOpponent(null)
    setGuidedBattle(false)
    setQuotaUsed(playtestQuotaExhausted())
    if (shouldAskPlaytestFeedback()) setFeedbackOpen(true)
  }
  useEffect(() => attachPlaytestFeedbackLeaveGuard(() => setFeedbackOpen(true)), [])
  const warmBattle = () => {
    void import('./components/battle-renderer').catch(() => {})
    prepareBattleArt()
  }
  useEffect(() => {
    if (!builderOpen || !window.requestIdleCallback) return
    const idle = window.requestIdleCallback(warmBattle)
    return () => window.cancelIdleCallback(idle)
  }, [builderOpen])
  const openBattlePicker = () => {
    warmBattle()
    setBattlePicker(true)
  }
  const revealBattle = () => {
    setValeLoading(false)
    setIrisPhase(phase => phase === 'closed' ? 'opening' : phase)
  }
  const beginMarch = (name: OpponentId, lesson = false) => {
    setGuidedBattle(lesson)
    setBattlePicker(false)
    setPotionWarnOpen(false)
    setBattleOpponent(name)
    if (playtest || autoLesson.current) {
      setActiveBattleMap(name)
      setRubyIntroStarted(true)
      return
    }
    setActiveBattleMap(null)
    setRubyIntroStarted(false)
    setIrisPhase('closing')
    show(lesson ? "Entering Rowan’s Vale" : `Marching to face ${name}`)
  }
  useEffect(() => {
    if (rubyPreview || filmSkipChrome || battleLoading || !lobbyMusicReady || needsIdentity ||
        feedbackOpen || activeBattleMap || irisPhase !== 'idle' || sessionLessonSeen()) return
    autoLesson.current = true
    setValeLoading(true)
    markSessionLesson('builder')
    prepareBattleArt(true)
    beginMarch('Empress Ruby', true)
  }, [rubyPreview, filmSkipChrome, battleLoading, lobbyMusicReady, needsIdentity, feedbackOpen, activeBattleMap, irisPhase])

  const chooseOpponent = (name: OpponentId) => {
    if (playtestQuotaExhausted()) {
      setQuotaUsed(true)
      show('You already played your one match — thanks for playtesting!')
      setBattlePicker(false)
      return
    }
    if (!playtest && name === 'Empress Ruby' && !ownsBattlePotion(economy.shopOwned) && !potionWarningSeen.current) {
      potionWarningSeen.current = true
      setBattlePicker(false)
      setPotionWarnOpen(true)
      return
    }
    beginMarch(name)
  }
  const noteMatchFaced = (result: MatchResult, mods?: MatchRewardMods) => {
    setQuotaUsed(playtestQuotaExhausted())
    setFaced(loadCampaignProgress().faced)
    grantMatch(result, mods)
    if (result !== 'victory') return profile.victories
    const updated = recordPlayerVictory()
    setProfile(updated)
    return updated.victories
  }
  useEffect(() => {
    if (irisPhase !== 'closing') return
    prepareBattleArt(true)
    const closeTimer = window.setTimeout(() => setIrisPhase('closed'), 310)
    return () => window.clearTimeout(closeTimer)
  }, [irisPhase])
  useEffect(() => {
    if (irisPhase !== 'closed') return
    const mountTimer = window.setTimeout(() => {
      // The player already chose a battle. Arm the clock with the map.
      if (battleOpponent) {
        setActiveBattleMap(battleOpponent)
        setRubyIntroStarted(true)
      }
    }, 0)
    return () => window.clearTimeout(mountTimer)
  }, [battleOpponent, irisPhase])
  useEffect(() => {
    if (irisPhase !== 'opening') return
    const timer = window.setTimeout(() => setIrisPhase('idle'), 360)
    return () => window.clearTimeout(timer)
  }, [irisPhase])

  useEffect(() => {
    const applyFilmHash = () => {
      if (!isFilmHash()) {
        setShowFilmHub(false)
        return
      }
      const shot = readFilmShot()
      if (!shot) return
      setNeedsIdentity(false)
      setTutorialStep(null)
      setBattleLoading(false)
      setGameEntering(true)
      setBattlePicker(false)
      setIrisPhase('idle')

      if (shot.boot.kind === 'hub') {
        setShowFilmHub(true)
        setActiveBattleMap(null)
        setBattleOpponent(null)
        setRubyIntroStarted(false)
        setGuidedBattle(false)
        setHomePanel(null)
        setFilmGuideStart(0)
        setFilmSidePanel(undefined)
        setFilmSidePanelOpen(undefined)
        setFilmChatOpen(undefined)
        setFilmTurnsLeft(undefined)
        setFilmRubyDragon(false)
        setFilmMontage(false)
        setFilmSeedChat(false)
        return
      }

      setShowFilmHub(false)

      if (shot.boot.kind === 'kingdom') {
        setActiveBattleMap(null)
        setBattleOpponent(null)
        setRubyIntroStarted(false)
        setGuidedBattle(false)
        setHomePanel(null)
        setFilmGuideStart(0)
        setFilmSidePanel(undefined)
        setFilmSidePanelOpen(undefined)
        setFilmChatOpen(undefined)
        setFilmTurnsLeft(undefined)
        setFilmRubyDragon(false)
        setFilmMontage(false)
        setFilmSeedChat(false)
        return
      }

      if (shot.boot.kind === 'dragon') {
        // Legacy hash — same live dragon strike as film/dragon live boot.
        setHomePanel(null)
        setGuidedBattle(false)
        setLessonDone(true)
        setFilmGuideStart(0)
        setFilmSidePanel('record')
        setFilmSidePanelOpen(false)
        setFilmChatOpen(false)
        setFilmTurnsLeft(4)
        setFilmRubyDragon(true)
        setFilmMontage(false)
        setFilmSeedChat(false)
        setBattleOpponent('Empress Ruby')
        setActiveBattleMap(null)
        setRubyIntroStarted(false)
        window.setTimeout(() => {
          setActiveBattleMap('Empress Ruby')
          setRubyIntroStarted(true)
          setFilmMapKey((key) => key + 1)
        }, 0)
        return
      }

      if (shot.boot.kind === 'guided') {
        setHomePanel(null)
        setGuidedBattle(true)
        setFilmGuideStart(shot.boot.guideStart ?? 0)
        setFilmSidePanel(undefined)
        setFilmSidePanelOpen(undefined)
        setFilmChatOpen(undefined)
        setFilmTurnsLeft(undefined)
        setFilmRubyDragon(false)
        setFilmMontage(false)
        setFilmSeedChat(false)
        setBattleOpponent('Empress Ruby')
        setActiveBattleMap(null)
        setRubyIntroStarted(false)
        window.setTimeout(() => {
          setActiveBattleMap('Empress Ruby')
          setRubyIntroStarted(true)
          setFilmMapKey((key) => key + 1)
        }, 0)
        return
      }

      if (shot.boot.kind === 'live') {
        setHomePanel(null)
        setGuidedBattle(false)
        setLessonDone(true)
        setFilmGuideStart(0)
        setFilmSidePanel(shot.boot.sidePanel)
        setFilmSidePanelOpen(shot.boot.sidePanelOpen)
        setFilmChatOpen(shot.boot.chatOpen)
        setFilmTurnsLeft(shot.boot.turnsLeft)
        setFilmRubyDragon(Boolean(shot.boot.rubyDragon))
        setFilmMontage(Boolean(shot.boot.montage))
        setFilmSeedChat(Boolean(shot.boot.seedChat))
        setBattleOpponent('Empress Ruby')
        setActiveBattleMap(null)
        setRubyIntroStarted(false)
        window.setTimeout(() => {
          setActiveBattleMap('Empress Ruby')
          setRubyIntroStarted(true)
          setFilmMapKey((key) => key + 1)
        }, 0)
      }
    }

    // Initial boot already came from URL in useState — only re-apply on hops.
    window.addEventListener('hashchange', applyFilmHash)
    return () => window.removeEventListener('hashchange', applyFilmHash)
  }, [])

  const startPractice = () => {
    prepareBattleArt(true)
    beginMarch('Empress Ruby', true)
    setFilmGuideStart(0)
  }

  // Keep the village renderer and HUD unmounted through first-session practice.
  const enteringLesson = !rubyPreview && !filmSkipChrome && !feedbackOpen && !sessionLessonSeen()
  const directPlaytest = enteringLesson || autoLesson.current || (playtest && (needsIdentity || activeBattleMap !== null))
  return (
    <main className={`kingdom-home${gameEntering ? ' entering' : ''}${directPlaytest ? ' direct-playtest' : ''}`} data-guided={tutorialStep !== null || undefined} aria-label="Kingdom game home">
      <div className="kh-orientation-lock" role="alert" aria-live="polite">
        <strong>ROTATE YOUR PHONE</strong>
        <span>SKIRMISH IS DESIGNED TO BE PLAYED HORIZONTALLY</span>
      </div>
      {!directPlaytest && <div inert={activeBattleMap !== null || (!!tourStep && !builderOpen)} className="kh-map" aria-label="Interactive kingdom map"><ClashVillageMap onFirstFrame={onLobbyFirstFrame} paused={activeBattleMap !== null} revealed={!battleLoading && activeBattleMap === null && irisPhase === 'idle' && !needsIdentity && !feedbackOpen && !battlePicker && !homePanel} />
      </div>}
      <div className="kh-map-vignette" />

      <header inert={activeBattleMap !== null || !!homePanel} className="kh-top-hud">
        <button
          className="kh-player"
          inert={tutorialStep !== null}
          onClick={() => guide.current?.showModal()}
        >
          <span className="kh-crown">♛</span>
          <span>
            <b>{profile.victories} win{profile.victories === 1 ? '' : 's'}</b>
            <em>{profile.username || 'SOVERIN'}</em>
          </span>
        </button>
        <div className="kh-currencies">
          <button
            disabled={builderOpen || (tutorialStep !== null && tutorialStep !== 'gems')}
            onClick={() => openHomePanel('troops')}
            aria-label={`Spend gems · ${economy.balances.gems} available`}
            ref={gemCounterRef}
            className="kh-currency gems kh-currency-3d"
            title="Spend gems on potions here or buy landmarks in Map Builder."
          >
            <Icon3D kind="gem" size={46} />
            <b>{economy.balances.gems.toLocaleString()}</b>
            <strong>Spend gems</strong>
            {gemSpend && (
              <em className="kh-gem-spend-flash" key={gemSpend.key}>
                −{gemSpend.amount}
              </em>
            )}
          </button>
        </div>
        <div className="kh-header-actions" inert={tutorialStep !== null}>
          <button
            type="button"
            className={sfxOn ? undefined : 'sfx-off'}
            onClick={() => {
              const on = toggleSfx()
              setSfxOn(on)
              show(on ? 'Sound effects on' : 'Sound effects off')
            }}
            aria-label={sfxOn ? 'Mute sound effects' : 'Unmute sound effects'}
            aria-pressed={sfxOn}
          ><SfxMark on={sfxOn} /></button>
          <button
            type="button"
            className={`${(!musicGestureUnlocked() || musicBlocked) && !battleLoading && activeBattleMap === null && irisPhase === 'idle' ? 'music-awaiting-gesture ' : ''}${musicOn ? '' : 'music-off'}`}
            onClick={() => {
              const lobbyVisible = !battleLoading && activeBattleMap === null && irisPhase === 'idle'
              const { on } = toggleMusic(lobbyVisible)
              setMusicOn(on)
              show(musicAvailable() === false ? 'No music file — add public/music/lobby.mp3' : on ? 'Music on' : 'Music off')
            }}
            aria-label="Toggle music"
            aria-pressed={musicOn}
          >
            <span className={musicOn ? undefined : 'music-off-icon'} aria-hidden="true">♫</span>
          </button>
          <button
            type="button"
            title={`Playtest ${testerId} — download ledger`}
            onClick={() => {
              downloadPlaytestLedger()
              show(`Ledger saved · tester ${testerId}`)
            }}
            aria-label="Download playtest ledger"
          >📊</button>
          <button onClick={() => guide.current?.showModal()} aria-label="Kingdom guide">?</button>
        </div>
      </header>

      <dialog ref={guide} className="kh-guide" aria-label="Kingdom guide">
        <form method="dialog"><button>Close</button></form>
        <h2>Your kingdom</h2>
        {!builderOpen && <button type="button" onClick={() => { guide.current?.close(); startLobbyTour() }}>Show me around</button>}
        <p><b>Wins.</b> The number by your name counts victories. Open Record to see your results against each rival. Practice never changes your record or gems.</p>
        <p><b>Standing.</b> Your standing tells you how each ruler sees you. It rises when you win and falls when you lose. A draw leaves it unchanged.</p>
        <p><b>Rivals.</b> {playtest ? 'This playtest includes one battle against Ruby.' : 'Finish a battle to face the next ruler, even if you lose. Surrendering doesn’t count as finishing.'}</p>
        <p><b>Gems.</b> {gemUses}</p><p>{gemRewards}</p>
        <p><b>Map Builder.</b> Your Banner is free. Tap the info button on any landmark to see how it helps. Only the active landmark helps in battle. Iron Gate and Sun Spire also block Fire and Freeze at the named site while you hold it.</p>
        <p><b>Upgrades.</b> Buy a potion once and start every battle with it. Use it before moving to keep your turn.</p>
      </dialog>
      <aside inert={activeBattleMap !== null} className="kh-quest">
        <p>{playtest ? 'YOUR PLAYTEST' : (SOVEREIGN_CHAIN.length - remaining.length) + ' OF ' + SOVEREIGN_CHAIN.length + ' RIVALS COMPLETE'}</p>
        <div><span>⚔</span><section><b>{playtest ? 'Empress Ruby' : next ? 'Face ' + next.split(' ').pop() : 'All rivals unlocked'}</b><small>{playtest ? (quotaUsed ? 'You finished your battle.' : 'You have one battle.') : following ? 'Finish this battle to face ' + following + ' next.' : next ? 'Finish this battle to complete the campaign.' : 'Replay battles to earn gems.'}</small></section></div>
        <div><span>♛</span><section><b>Map Builder</b><small>{guard ? landmarkBonus(guard) : 'Your free Banner sends one extra troop to Bridge A.'}</small></section></div>
        {!playtest && <footer><i style={{ width: (1 - remaining.length / SOVEREIGN_CHAIN.length) * 100 + '%' }} /></footer>}
      </aside>

      <section inert={activeBattleMap !== null} className="kh-kingdom-card">
        <span className="kh-flag">★</span>
        <p>MY KINGDOM</p>
        <h1>
          {(profile.kingdomName || 'YOUR REALM').split(' ')[0]}
          <br />
          {(profile.kingdomName || 'YOUR REALM').split(' ').slice(1).join(' ')}
        </h1>
      </section>

      {builderOpen ? (!builderTour || lobbyRendered) && <aside inert={activeBattleMap !== null} className="kh-builder" aria-label="Builder monument menu">
        <header><b>MAP BUILDER</b><small>{economy.balances.gems} gems</small></header>
        {(!builderTour || shopItem) && <p className="kh-builder-flair-note" aria-live="polite">
          {shopItem ? `Buy the ${shopItem.label.toLowerCase()} for ${price} gems? ${landmarkBonus(shopItem)} Canceling edits won’t refund gems.`
            : guard ? `${landmarkBonus(guard)} Tap Save. Only the active landmark counts.`
            : 'Choose a landmark, then tap Save. Tap ⓘ to see how each one helps in battle.'}
        </p>}
        <div className="kh-builder-list">
          {decorBuilderItems.map(item => {
            const built = placed.includes(item.type)
            const cost = landmarkCost(item)
            const owned = !cost || (!item.ward && built) || economy.shopOwned.includes(landmarkKey(item.type))
            const campaignLocked = !owned && !!item.after && !faced.includes(item.after)
            const shortfall = owned ? 0 : Math.max(0, cost - economy.balances.gems)
            const locked = campaignLocked || shortfall > 0
            const selected = guard?.type === item.type
            const select = () => owned ? chooseLandmark(item.type) : !locked && setPurchase(item.type)
            return <article className="kh-landmark" key={item.type}>
              <div role="button" tabIndex={locked ? -1 : 0}
                aria-disabled={locked} aria-pressed={selected} data-landmark={item.type}
                className={locked ? 'locked' : draggingBuilderItem === item.type ? 'dragging' : ''}
                draggable={owned && !item.ward}
                onClick={select}
                onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select() } }}
                onDragStart={event => owned && !item.ward && startBuilderDrag(event.dataTransfer, item.type)}
                onDragEnd={() => setDraggingBuilderItem(null)}>
                <BuilderMonumentPreview type={item.type} />
                <b>{item.label}</b>
                <em className="kh-builder-blurb">
                  {campaignLocked ? 'Face ' + item.after!.split(' ').pop() : !owned ? cost + ' gems' : selected ? '✓ Active' : item.ward ? 'Activate' : built ? 'Placed' : landmarkTroops(item) > 1 ? 'Owned' : 'Free'}
                  {!campaignLocked && shortfall > 0 && <span className="kh-shortfall">Need {shortfall} more</span>}
                </em>
              </div>
              <button type="button" className="kh-landmark-info" aria-haspopup="dialog"
                aria-label={`About the ${item.label.toLowerCase()}`} onClick={() => setInfo(item)}>i</button>
            </article>
          })}
        </div>
        {info && <dialog ref={infoScroll} className="ruler-scroll kh-landmark-scroll"
          aria-labelledby="landmark-title" aria-describedby="landmark-details" onClose={() => setInfo(undefined)}>
          <form method="dialog">
            <h3 id="landmark-title">{info.label}</h3>
            <p id="landmark-details">{BUILDING_PURPOSE[info.type]} {landmarkStart(info)}</p>
            <button type="submit">Got it</button>
          </form>
        </dialog>}
        <footer className="kh-builder-actions">{shopItem ? <>
          <button onClick={() => setPurchase(undefined)}>BACK</button>
          <button className="kh-builder-buy" disabled={economy.balances.gems < price} onClick={() => {
            const reason = buy({name:landmarkKey(shopItem.type),currency:'gems',cost:price})
            if (reason) show(reason)
            else chooseLandmark(shopItem.type)
          }}>{economy.balances.gems < price ? 'Need ' + (price - economy.balances.gems) + ' more' : 'BUY'}</button>
        </> : <>{builderTour ? <button onClick={() => { cancelBuilder(); skipTutorial(); show('You can battle without a landmark.') }}>Skip tour</button> : <button onClick={cancelBuilder}>CANCEL</button>}<button className="kh-builder-save" onClick={saveBuilderMap}>SAVE</button></>}</footer>
      </aside> : <button inert={activeBattleMap !== null || tutorialStep !== null} className="kh-builder-toggle" onClick={openBuilder}>MAP BUILDER</button>}

      <nav inert={builderOpen || activeBattleMap !== null || !!homePanel} className="kh-dock" aria-label="Game actions">
        <HUDButton inert={tutorialStep !== null} label="UPGRADES" image={troopsIcon} onClick={() => openHomePanel('troops')} />
        <button
          className="kh-battle"
          disabled={tutorialStep !== null && !readyToBattle}
          type="button"
          onClick={() => {
            if (readyToBattle) {
              potionWarningSeen.current = true
              advanceTutorial()
            }
            if (playtest) chooseOpponent('Empress Ruby')
            else openBattlePicker()
          }}
        >
          <img className="kh-battle-icon" src={battleIcon} alt="" />
          <b>{playtest ? 'PLAY RUBY' : 'BATTLE!'}</b>
        </button>
        <HUDButton inert={tutorialStep !== null} label="PRACTICE" icon="◎" onClick={startPractice} />
        <HUDButton className="kh-record" inert={tutorialStep !== null && tutorialStep !== 'record'} label="RECORD" image={leaderboardIcon} onClick={() => openHomePanel('leaderboard')} />
      </nav>
      <div className={`kh-toast${noticeVisible ? ' visible' : ''}`} role="status">{notice}</div>
      {!battleLoading && !needsIdentity && activeBattleMap === null && !feedbackOpen && (
        <p className="playtest-feedback-nudge kh-playtest-nudge">Playtest build: please fill out the 1-minute feedback form after your match (or anytime via the Feedback button on the right).</p>
      )}
      {valeLoading && <div role="status" className="vale-loading"><span>Preparing the battlefield…</span></div>}
      {needsIdentity && !battleLoading && (
        <IdentitySetup
          ready={entryReady}
          practice={enteringLesson}
          playtest={playtest && !quotaUsed}
          onDone={(next) => {
            setProfile({ ...readPlayerProfile(), ...next })
            setNeedsIdentity(false)
            if (playtest && !quotaUsed && sessionLessonSeen() && !resumeTour) chooseOpponent('Empress Ruby')
          }}
        />
      )}
      {battlePicker && (
        <BattlePicker
          onEquip={ownsBattlePotion(economy.shopOwned) ? undefined : () => {
            setBattlePicker(false)
            setHomePanel('troops')
          }}
          onClose={() => setBattlePicker(false)}
          onChoose={chooseOpponent}
          onLocked={(name) => show(unlockHint(name))}
        />
      )}
      {potionWarnOpen && !homePanel && (
        <PotionWarnModal
          equipped={ownsBattlePotion(economy.shopOwned)}
          onClose={() => setPotionWarnOpen(false)}
          onBuyPotions={() => {
            setHomePanel('troops')
          }}
          onPlayAnyway={() => beginMarch('Empress Ruby')}
        />
      )}
      {homePanel && <HomePanel
        panel={homePanel}
        touring={tourStep?.panel === homePanel}
        onClose={() => tourStep?.panel === homePanel ? advanceTutorial() : setHomePanel(null)}
        economy={economy}
        youName={profile.username}
        youKingdom={profile.kingdomName}
        onBuy={(item, event) => {
          const reason = buy(item)
          if (reason) show(reason)
          else {
            playSpendFx(item.cost, event)
            show(`Bought ${item.name}`)
          }
          return reason
        }}
        onTrain={(troopId) => {
          const reason = train(troopId)
          if (reason) show(reason)
          else show('Training started')
          return reason
        }}
        onBuild={(buildingId) => {
          const reason = build(buildingId)
          if (reason) show(reason)
          else show('Construction started')
          return reason
        }}
        onNotice={show}
      />}
      {battleLoading && <BattleLoading />}
      {activeBattleMap === 'Empress Ruby' && (
        <RubyBattleMap
          key={filmMapKey || 'ruby'}
          visualPreview={visualPreview}
          homeRealm={profile.kingdomName}
          guided={guidedBattle}
          firstRunPractice={guidedBattle && autoLesson.current}
          returnToKingdom
          shopOwned={economy.shopOwned}
          boughtPotions={economy.shopOwned.filter(name => !name.startsWith("Landmark: "))}
          gemBalance={economy.balances.gems}
          filmGuideStart={filmGuideStart}
          filmSidePanel={filmSidePanel}
          filmSidePanelOpen={filmSidePanelOpen}
          filmChatOpen={filmChatOpen}
          filmTurnsLeft={filmTurnsLeft}
          filmRubyDragon={filmRubyDragon}
          filmMontage={filmMontage}
          filmSeedChat={filmSeedChat}
          startIntro={rubyIntroStarted}
          onFirstFrame={revealBattle}
          onBack={leaveBattle}
          onStartRealMatch={() => {
            setLessonDone(true)
            setFilmGuideStart(0)
            leaveBattle()
          }}
          onRematch={!playtest && !guidedBattle ? () => beginMarch('Empress Ruby') : undefined}
          onMatchComplete={noteMatchFaced}
        />
      )}
      {showFilmHub && <FilmHub />}
      <FilmControls />
      {activeBattleMap !== null && activeBattleMap !== 'Empress Ruby' && (
        <RivalBattleMap
          homeRealm={profile.kingdomName}
          shopOwned={economy.shopOwned}
          boughtPotions={economy.shopOwned.filter(name => !name.startsWith("Landmark: "))}
          gemBalance={economy.balances.gems}
          rival={activeBattleMap as Exclude<OpponentId,'Empress Ruby'>}
          startIntro={rubyIntroStarted}
          onFirstFrame={revealBattle}
          onBack={leaveBattle}
          onRematch={!playtest ? () => beginMarch(activeBattleMap as OpponentId) : undefined}
          onMatchComplete={noteMatchFaced}
        />
      )}
      {irisPhase !== 'idle' && <div className={`battle-iris ${irisPhase}`} style={challenger ? undefined : { backgroundImage: `url(${battleLoadingImage})` }} aria-hidden="true">
        {challenger && <div className="battle-challenger"><img src={challenger.image} alt="" /><strong>{challenger.name}</strong><span>{challenger.tendency}</span></div>}
      </div>}
      {feedbackOpen && (
        <PlaytestFeedbackForm
          onDone={() => setFeedbackOpen(false)}
          onDefer={() => setFeedbackOpen(false)}
        />
      )}
      {((builderTour && lobbyRendered) || tourStep) && !homePanel && !battlePicker && !potionWarnOpen && !battleLoading && !needsIdentity && activeBattleMap === null && (
        <aside className="kh-tutorial" aria-label="Kingdom tutorial" data-builder={builderTour || undefined} data-dock={tutorialStep === 'record' || readyToBattle || undefined}>
          <LobbySpotlight target={tourStep?.target ?? (shopItem ? '.kh-builder-buy' : guard ? '.kh-builder-save' : '[data-landmark="bannerpost"]')} />
          <div className="practice-guide kh-coach">
            <Rowan className="practice-rowan-portrait" card={{title: tourStep?.title ?? 'Map Builder', gesture: 'point'}} />
            <div aria-live="polite">
              <span>Rowan</span>
              <p><strong>{tourStep?.title ?? KINGDOM_TOUR.builder.title}</strong>{' '}
                {builderTour
                  ? shopItem ? 'Buy once, then tap Save to activate it. Only one landmark bonus counts.'
                    : guard ? `${landmarkBonus(guard)} Tap Save to keep this bonus every battle. Only one landmark counts.`
                    : 'Choose the free Banner to place it. Save it for one extra troop at Bridge A each battle.'
                  : tutorialStep === 'gems'
                  ? `Tap your ${economy.balances.gems} gems to see potions. Win or draw to earn more.`
                  : tutorialStep === 'record'
                  ? 'Open Record to see your wins and standing with each ruler.'
                  : (guard ? landmarkBonus(guard) + ' ' : 'You can play without a landmark. ') +
                    (playtest ? 'Select Play Ruby for your one real battle.' : next ? `Select Battle! and choose ${next}.` : 'Select Battle! to face any ruler again.')}
              </p>
              {!builderTour && <div className="practice-guide-actions">
                <button className="quiet" onClick={skipTutorial}>Skip tour</button>
                {tutorialStep === 'record' && <button onClick={advanceTutorial}>Continue to battle</button>}
              </div>}
            </div>
          </div>
        </aside>
      )}
    </main>
  )
}
