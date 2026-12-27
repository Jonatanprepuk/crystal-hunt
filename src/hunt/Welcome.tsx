import { useLayoutEffect, useRef } from 'react'
import { Bolt, GemIcon, Icon, Landscape, Robot, Rock } from './Art'
import { Competition } from './Competition'

const welcomeKey = 'csa:crystal-hunt:welcome'

export function firstVisit() {
  try { return localStorage.getItem(welcomeKey) !== 'seen' }
  catch { return true }
}

export function Welcome({ onDismiss }: { onDismiss: (tab?: 'Kod' | 'Guide') => void }) {
  const dialog = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    dialog.current!.showModal()
    try { localStorage.setItem(welcomeKey, 'seen') } catch { /* Storage is optional. */ }
  }, [])

  return <dialog ref={dialog} className="ch-welcome" aria-labelledby="welcome-title"
    aria-describedby="welcome-goal" onClose={event => {
      const tab = event.currentTarget.returnValue
      onDismiss(tab === 'Kod' || tab === 'Guide' ? tab : undefined)
    }}>
    <header>
      <Landscape/>
      <h2 id="welcome-title"><small>Välkommen till</small>Crystal <span>Hunt</span></h2>
      <button className="plain" aria-label="Stäng introduktionen" onClick={() => dialog.current?.close()}>
        <Icon name="close"/>
      </button>
    </header>
    <div className="ch-welcome-body" tabIndex={0} role="region" aria-label="Spelregler">
      <p id="welcome-goal">Du programmerar den blå roboten i Python. Samla fler poäng än den röda roboten på <strong>50 rundor</strong>. Lika poäng ger oavgjort.</p>
      <ul>
        <li><Robot side={0}/><p><strong>Din kod väljer draget.</strong> Varje runda körs <code>make_move(game)</code> en gång. Gå en ruta uppåt, nedåt, åt vänster eller höger, eller stå still.</p></li>
        <li><span><GemIcon/><GemIcon gold/></span><p><strong>Samla kristaller.</strong> Gå till rutan med kristallen. En grön ger 1 poäng och en gul ger 3 poäng.</p></li>
        <li><Rock/><p><strong>Båda rör sig samtidigt.</strong> Stenar och motståndarens ruta är blockerade. Väljer ni samma ruta står båda kvar.</p></li>
        <li><Bolt/><p><strong>Få dubbelsteg.</strong> Varje runda är det 5 % chans att en blixt dyker upp. Plocka upp den så får du ta ett extra steg om du vill under de fyra följande rundorna.</p></li>
      </ul>
      <Competition/>
      <p>Prova startkoden med <strong>Testa robot</strong>. Under <strong>Guide</strong> hittar du tre kodexempel och instruktioner för hur du lämnar in din bot.</p>
    </div>
    <footer>
      <button onClick={() => dialog.current?.close('Guide')}><Icon name="book"/>Öppna guiden</button>
      <button className="primary" onClick={() => dialog.current?.close('Kod')}><Icon name="code"/>Till koden</button>
    </footer>
  </dialog>
}
