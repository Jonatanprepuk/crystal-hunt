import { Icon, Landscape, Bolt } from './Art'
import { Competition } from './Competition'
import { bots } from './runtime'

const examples = [
  ['StraightBot', 'Gå åt höger', 'Roboten går åt höger så länge vägen är fri. När den inte kommer längre står den still.'],
  ['RandomBot', 'Välj ett drag på måfå', 'random.choice väljer ett av de tillåtna dragen. Även ”stay” kan väljas.'],
  ['GreedyBot', 'Gå mot närmaste kristall', 'Roboten letar upp den närmaste kristallen den kan nå och tar ett steg mot den. Finns ingen står den still.']
]
const basics = [
  ['nearest_crystal()', 'Hittar närmaste kristall som går att nå. Ger None om ingen finns.'],
  ['move_towards(target)', 'Ger nästa drag längs en kortaste väg. Ger "stay" om målet är None eller ingen väg finns.'],
  ['distance_to(target)', 'Räknar steg till en kristall eller en ruta (x, y). Om vägen är blockerad blir avståndet oändligt.']
]
const helpers = [
  ['nearest_gold()', 'Närmaste nåbara guldkristall, annars None.'],
  ['is_valid_move(direction)', 'True om draget är giltigt.'],
  ['position_after_move(direction)', 'Din position efter draget om ni inte krockar.'],
  ['crystals_within(distance)', 'Alla kristaller inom så många steg.'],
  ['get_crystal_at(position)', 'Kristallen på (x, y), annars None.']
]
const properties = [
  ['crystals', 'Alla kristaller. Varje kristall har en position (.position) och ett värde (.value).'],
  ['valid_moves', 'Lista med dina giltiga drag.'],
  ['my_position, opponent_position', 'Era koordinater som (x, y). (0, 0) är överst till vänster. x ökar åt höger och y nedåt.'],
  ['my_score, opponent_score', 'Dina och motståndarens poäng.'],
  ['turn, max_turns', 'Aktuell runda (från 1) och antal rundor.'],
  ['obstacles', 'Lista med hindrens positioner.'],
  ['powerups', 'Lista med koordinater (x, y) för alla blixtar på spelplanen.'],
  ['powerup_turns, opponent_powerup_turns', 'Antal rundor med dubbelsteg kvar för dig och motståndaren, inklusive den här rundan. 0 betyder att effekten är slut.'],
  ['board', 'Läs game.board[y][x]. Punkt betyder tom ruta, # hinder, M du, O motståndare, P blixt, 1 och 3 kristaller.'],
  ['width, height', 'Bredd och höjd i rutor.']
]

function Reference({ items }: { items: string[][] }) {
  return <dl className="ch-reference">{items.map(([name, text]) =>
    <div key={name}>
      <dt><code>{name.split(', ').map(part => 'game.' + part).join(', ')}</code></dt>
      <dd>{text}</dd>
    </div>
  )}</dl>
}

export function Help({ api, onWelcome }: { api: boolean; onWelcome: () => void }) {
  if (api) return <>
    <h3>Tre funktioner att börja med</h3>
    <Reference items={basics}/>
    <details>
      <summary>Spelplan, poäng och giltiga drag<Icon name="chevron"/></summary>
      <Reference items={properties}/>
    </details>
    <details>
      <summary>Fler hjälpfunktioner<Icon name="chevron"/></summary>
      <Reference items={helpers}/>
    </details>
  </>
  return <>
    <div className="ch-mission">
      <Landscape/>
      <h3>Samla flest poäng på 50 rundor</h3>
      <p>Du styr den blå roboten med Python. Välj en motståndare och klicka på <strong>Testa robot</strong> för att se en match.</p>
      <button className="plain" onClick={onWelcome}><Icon name="book"/>Visa introduktionen</button>
    </div>
    <div className="ch-rules">
      <h3>Så spelar du</h3>
      <p>Varje runda körs <code>make_move(game)</code> en gång. Din kod väljer ett drag med <code>return</code>. Välj <code>"up"</code>, <code>"down"</code>, <code>"left"</code> eller <code>"right"</code> för att gå en ruta. Med <code>"stay"</code> står roboten still.</p>
      <p>Båda väljer samtidigt. Du kan inte gå genom hinder, utanför banan eller in på motståndarens ruta. Om båda går till samma ruta står båda kvar.</p>
      <p>Gå till en kristall för att plocka upp den. En grön ger <strong>1 poäng</strong> och en gul ger <strong>3 poäng</strong>. Nya kristaller kan dyka upp. Flest poäng vinner. Lika poäng ger oavgjort.</p>
    </div>
    <details className="ch-power-rule">
      <summary><Bolt/>Dubbelsteg i fyra rundor<Icon name="chevron"/></summary>
      <p>Inför varje runda är det 5 % chans att en lila blixt dyker upp. Gå till blixten så får du ta upp till två steg per runda under de <strong>fyra följande rundorna</strong>. Tiden räknas ner även om du står still. Plockar du upp en ny blixt får du fyra rundor igen.</p>
      <p>Med <code>return "right"</code> tar du ett steg. Med <code>return "right", "down"</code> går du först åt höger och sedan nedåt. Utan aktiv blixt räknas bara första steget.</p>
      <p>Varje steg räknas för sig. Du kan plocka upp en kristall på vägen. Om du fastnar eller krockar stannar du där du är resten av rundan.</p>
      <p>Prova med <strong>seed 21</strong>. Då ligger en blixt direkt till höger om dig. <code>game.powerup_turns</code> visar hur många rundor du har kvar.</p>
    </details>
    <h3 className="ch-examples-title">Tre exempel att prova</h3>
    {examples.map(([name, title, text]) => <details key={name}>
      <summary><span>{name}</span>{title}<Icon name="chevron"/></summary>
      <p>{text}</p><pre>{bots[name].trim()}</pre>
    </details>)}
    <details>
      <summary><Icon name="chart"/>Testa din bot<Icon name="chevron"/></summary>
      <p>Ändra koden under <strong>Kod</strong> och kör igen. Samma seed ger samma startbana. Med <strong>Testa flera</strong> kan du spela på flera banor och se statistiken under <strong>Resultat</strong>.</p>
      <p>Koden körs lokalt. Öppna bara kod du litar på.</p>
    </details>
    <Competition/>
    <h3>Så lämnar du in</h3>
    <p>Ge din bot ett namn och klicka på <strong>Ladda ner min robot</strong>. Skicka sedan din <code>.py</code>-fil till <strong>@Jonatan</strong> eller <strong>@Sami</strong> på CSA:s Discord-server.</p>
  </>
}
