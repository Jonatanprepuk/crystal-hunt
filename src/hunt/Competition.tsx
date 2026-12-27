import { Icon } from './Art'

export function Competition() {
  return <section className="ch-competition">
    <h3><Icon name="cup"/>Så går tävlingen till</h3>
    <p>Alla bottar möter varandra <strong>tre gånger</strong>. Varje match spelas i <strong>bäst av 10</strong>.</p>
    <dl aria-label="Tävlingspoäng per match">
      <div><dt>Vinst</dt><dd>+3 poäng</dd></div>
      <div><dt>Oavgjort</dt><dd>1 poäng</dd></div>
      <div><dt>Förlust</dt><dd>0 poäng</dd></div>
    </dl>
    <p>Den som får flest tävlingspoäng vinner ett <strong>presentkort på Inet värt 200 kr</strong>.</p>
    <p>Du får tävla med <strong>en bot</strong>. Skickar du in flera versioner gäller bara den sista.</p>
  </section>
}
