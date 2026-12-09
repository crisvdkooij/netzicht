# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primaire doelgroep**: Bedrijven, projectontwikkelaars en opwek- & opslag-initiatiefnemers in Nederland die concreet willen bepalen waar, wanneer en met welke contract- of flexvorm zij een elektrische aansluiting (afname of invoeding) kunnen realiseren.
- **Secundaire doelgroepen** (elk met een eigen weergave):
  - **Thuis & Kleinzakelijk**: huishoudens en kleinverbruikers (≤ 3×80A) met vragen over warmtepomp, laadpaal, zonnepanelen of aansluitverzwaring op het lokale straat- en wijknet.
  - **Regio & Beleid**: gemeenten, provincies en RES-regio’s die woningbouw, bedrijventerreinen en gebiedsontwikkeling plannen langs netknelpunten en uitbreidingstijdlijnen.
  - **Netexpert & Regie**: netbeheerders en energiespecialisten die alle 7 schakels, exacte MVA-capaciteiten, wachtrijen en 24-uurs belasting over heel Nederland analyseren.

## Product Purpose

**Netzicht** is een interactief visie-prototype en demonstrator van een betere Capaciteitskaart van Nederland. Het laat netbeheerders, overheden en energiepartners concreet zien hoe netcapaciteit transparanter, actiegerichter en begrijpelijker kan worden gepresenteerd dan de huidige statische, grotendeels rode capaciteitskaart.

Succes betekent dat een stakeholder in één oogopslag ziet:
1. **Op welk spanningsniveau** een knelpunt werkelijk ontstaat (in plaats van een onverklaard rood vlak);
2. **Wat er wél mogelijk is** via tijdgebonden ruimte, batterijen, afregelbare contracten of aansluiting delen;
3. **Wanneer** geplande netuitbreidingen ruimte vrijspelen — inclusief het effect van mogelijke vertraging.

## Positioning

Waar de bestaande Capaciteitskaart van Nederland vooral statisch toont waar geen vaste transportcapaciteit is, draait **Netzicht** het perspectief om naar **zicht op alle 7 schakels én concrete handelingsperspectieven**:
- Het gevraagde vermogen bepaalt automatisch het juiste aansluitpunt (van `0,4 kV` straatnet tot `380 kV` landelijk net) en welke schakels in de keten meetellen.
- Eén centrale schakelaar toont direct het landelijke verschil tussen alleen vaste contracten en slimme/flexibele oplossingen (*stroom buiten piekuren*, *soms tijdelijk dimmen*, *piek opvangen met batterij*, *aansluiting delen*).
- Een expliciet `+2 jaar vertraging`-scenario op de tijdlijn (2026–2035) maakt planningsonzekerheid direct zichtbaar.

## Operating Context

- **Gebruikssituaties**: live demonstraties en gesprekken met netbeheerders (TenneT, Liander, Enexis, Stedin, Westland Infra, Coteq, Rendo), gemeenten, ontwikkelaars en energiepartners, plus zelfstandig verkennen via de publieke GitHub Pages-link (`https://crisvdkooij.github.io/netzicht/`).
- **Kernworkflows**:
  - Doelgroep kiezen en eigen vraag of vermogen instellen;
  - Plaats, wijk of station opzoeken via de zoekbalk, kaartklik of landelijke sorteerbare tabel;
  - Door de 7-schakel keten, 10-jaars vooruitblik, 24-uurs belasting (winter/zomer) en flex-opties klikken;
  - Alternatief nabijgelegen station verkennen (*"Kijk X km verderop"*);
  - Scenario delen via volledige URL-state of exporteren als printbaar HTML-locatierapport.
- **Apparaten**: moet volledig bruikbaar zijn op zowel desktop als mobiel en tablet.

## Capabilities and Constraints

- **Bevestigde kernfunctionaliteit**:
  - 5 doelgroepweergaven (*Thuis*, *Bedrijf*, *Opwek*, *Regio*, *Expert*);
  - 7-schakel verticale keten (`EHS`, `Koppelstation`, `HS`, `Onderstation`, `MS`, `Wijkstation`, `LS`) over 58 aaneengesloten Nederlandse verzorgingsgebieden en 16 koppelstations;
  - 5 kaartkleur-modi (*Status*, *Knelpunt-netvlak*, *Jaar met ruimte*, *Wachtrij*, *Belasting per uur* met 24-uurs animatie);
  - Centrale schakelaar voor vast vs. flexibel/slim aansluiten en contractvergelijker per locatie;
  - Tijdlijn 2026–2035 met *Basisplan* vs. *+2j vertraagd* onzekerheidsscenario;
  - Automatische `Klare taal` ↔ `Vaktermen`-stand, `? Uitleg`-begrippenmodal, inline term-uitleg en vertaling van MW/MVA naar herkenbare mensenmaten;
  - Volledige URL-hash state en 1-klik HTML-locatierapport.
- **Harde randvoorwaarden**:
  - **Volledig Nederlandstalig**: geen Engelse UI-termen of Engels jargon waar goed Nederlands bestaat (`Klare taal` is de standaard buiten *Expert*);
  - **Expliciete datadisclaimer**: alle netcijfers, wachtrijen en projectjaren zijn synthetische voorbeelddata en mogen nooit als officiële netbeheerdata worden gepresenteerd;
  - **Responsive gebruik**: desktop, tablet en mobiel moeten alle kernflows ondersteunen (huidige 3-koloms desktop-layout moet voor mobiel/tablet nog worden aangepast);
  - **Geen koppeling aan één netbeheerder**: neutrale, overkoepelende weergave over heel Nederland.
- **Nog openstaande productkeuzes**:
  - Eventuele toekomstige aansluiting op echte open databronnen (Netbeheer Nederland, TenneT, RVO, PDOK) is nog niet besloten.

## Brand Commitments

- **Productnaam**: **Netzicht** (vervangt expliciet het statische begrip *Capaciteitskaart*).
- **Toon & stem**: onafhankelijk, helder, feitelijk en oplossingsgericht — neutraal ten opzichte van individuele netbeheerders en vrij van onnodig vakjargon.

## Evidence on Hand

- Werkend web-prototype in deze repository (`src/`, live op `https://crisvdkooij.github.io/netzicht/`) met 6 geautomatiseerde Vitest unit tests (`src/engine/__tests__/gridEngine.test.ts`).
- Synthetische Nederlandse dataset (`src/data/nlGridData.ts`, `src/data/profiles.ts`, `src/data/glossary.ts`).
- Promo walkthrough-video in de repository (`promo-walkthrough-capaciteitskaart-nl.mp4`, nog opgenomen onder de eerdere werktitel).
- **Afwezig (niet verzinnen)**: geen echte/officiële actuele netbeheerdata, geen echte klantcases, geen officiële goedkeuring van TenneT of regionale netbeheerders.

## Product Principles

1. **Laat zien wat wél kan, niet alleen wat rood is** — koppel elk knelpunt aan tijdgebonden ruimte, flexopties, alternatieve locaties of oplossingsjaren.
2. **Maak de keten inzichtelijk** — verberg nooit op welk spanningsniveau een beperking ontstaat; toon doorwerking vanuit hogere netvlakken expliciet.
3. **Spreek de taal van de gebruiker** — gewone Nederlandse taal en herkenbare mensenmaten standaard; technische diepgang (MVA, exacte afkortingen) op afroep voor experts.
4. **Wees eerlijk over onzekerheid en fictieve data** — toon planningsrisico’s (+2 jaar vertraging) en houd de synthetische voorbeeldstatus altijd transparant.
5. **Eén instrument voor alle schermen** — elk inzicht moet net zo helder werken op een telefoon of tablet tijdens een overleg als op een breed scherm.

## Accessibility & Inclusion

- Ingebouwde **patronen voor kleurenblinden** op de kaartvlakken en klikbare legenda-filtering.
- `Klare taal`-stand en `? Uitleg`-begrippenlijst verlagen de drempel voor niet-technische bezoekers.
- Formele WCAG-certificering is niet als aparte eis vastgelegd; leesbaarheid en kleur-onafhankelijke statusoverdracht blijven wel uitgangspunt.
