# 💩 KACKROYALE – THE LAST SHIT

Ein vollständig spielbares 3D-Browsergame (Vite + Three.js, alles prozedural, keine Asset-Dateien).

## Starten

```bash
npm install
npm run dev      # Entwicklungsserver, http://localhost:5173
npm run build    # Produktions-Build nach dist/
npm test         # Logik-Tests (Datenbanken, Save-System, Produktion, Evolution, Fusion, Shop, Aufgaben, Arena-Biome)
```

`dist/` ist bereits gebaut und läuft auf jedem statischen Webserver (z. B. `npx vite preview`).

## Der Kreislauf

1. **Mensch** in der Lobby customizen (Kopf, Gesicht, Augen, Nase, Mund, Haare, Bart, Kleidung, Schuhe, Accessoire, Größe, Bauch, 6 Farben)
2. **Füttern**: Essen in die Futterplätze legen. Elemente bestimmen die Art, Essen gibt Werteboni, Mutationschancen und zufällige Eigenschaften
3. **PRODUZIEREN**: animierte Sequenz (essen → aufblähen → Klo → PLOPP)
4. **Arena**: Wellen von Hygiene-Monstern, alle 5 Wellen ein Boss
5. Beute (Essen, Material, Mutagene, Kackcoins, Mutationskristalle) wandert ins Inventar
6. **Shop**, **Fusionslabor**, **Evolutionslabor**: kaufen, verschmelzen, entwickeln, mutieren
7. **Aufgaben** abholen, **Upgrades** kaufen, Kackdex füllen, Erfolge sammeln, und von vorn

## Steuerung (Arena)

| Taste | Aktion |
|---|---|
| WASD | Bewegen |
| Maus | Umsehen (Klick fängt die Maus, sonst rechte Maustaste halten) |
| Linksklick | Angriff, jeder 3. Treffer ist ein Slam |
| Leertaste | Furz-Jump, in der Luft nochmal = Doppel-Furz, harte Landung = Stampfer |
| Shift | Sprint |
| C | Ausweichrolle (kurz unverwundbar, kostet Ausdauer) |
| 1 / 2 / 3 | Kreatur im Arena-Team wechseln (8 s Abklingzeit) |
| Q | Aktive Fähigkeit aus dem Fähigkeitenbaum |
| E | Spezialfähigkeit (Element, Spezialform oder Salmonellen/Hämorrhoiden; Kombi-Arten feuern zwei) |
| Mausrad | Zoom |
| Esc / P | Pause |

## Inhalt (THE ULTIMATE FUSION UPDATE)

- **99 Kreaturen** mit echten Modellunterschieden (15 Körperformen, viele Anbauteile) und Idle-Animationen, 6 geheime Arten
- **Dynamische Fusionsnamen** (`src/creatures/NameGenerator.js`): Wortbanken für Element, Mutation, Humor, Dämonen, Wissenschaft und Memes; je seltener, desto epischer (mythisch = Name mit Titel); jeder Name ist einmalig, wird gespeichert und kann umbenannt werden
- **11 Mutationen** inkl. Salmonellen und Hämorrhoiden, **22 Mutationskombinationen** mit eigenen Arten
- **Fusionslabor**: 2 Slots, 5 Fusionsstufen (45/30/15/8/2 %, verbesserbar durch Level, Kristalle, Material, Upgrade), 12 Rezepte, Duplikat-Varianten, Historie, 9-stufige Animation
- **KACKROYALE MARKET** mit zwei Währungen (Kackcoins 🪙, Mutationskristalle 💠): 11 Kategorien, Kaufbestätigung, Vorrat, Ausverkauft, Tages-, Sonder- und Wochenangebote, Gratis-Belohnung, Verkaufen
- **Seltenheit = Größe**: 8 Stufen (Common → Uncommon → Rare → Epic → Legendary → Mythical → Divine → Secret); die Größe jeder Kackwurst ergibt sich nur aus ihrer Seltenheit (Futter und Level geben höchstens +0,2, weniger als der Abstand zwischen zwei Stufen). Jede Stufe hat eigene Effekte am Modell (grünes Leuchten, blaue Partikel, violette Energieringe, Goldfunken, magische Aura, Lichtstrahlen mit Heiligenschein, dunkle Aura). Die Produktion zeigt die Seltenheit sofort; ab Epic mit Kamerafahrt, Sound und Schriftzug
- **Kackdex = Arena-Team**: Kreatur im Kackdex anklicken → großes 3D-Modell, alle Werte, Mutationen, Spezialfähigkeiten, Skin und Accessoire; „ALS ARENA-KREATUR AUSWÄHLEN“ speichert sie dauerhaft (goldener Rahmen, ★ AKTIVE ARENA-KREATUR), die Arena startet genau mit ihr. Filter nach Seltenheit (inkl. Divine = mythische Endstufen, Secret), Element, Mutation, Sortierung nach Level/Angriff und Namenssuche
- **Arena 2.0 – Kanalisation**: 5 Kanalisations-Biome (Der alte Hauptkanal, Die Giftgrube, Die Industrie-Kanalisation, Der vergessene Untergrund, Der Königsschacht) mit eigener Beleuchtung, Musik, Gegnern und Abwasserkanal; bewegliche Plattformen, Gitter-Falltüren, Explosionsfässer, Kisten, Rotations-Feger, Teleporter, Dampfventile, versteckte Kristalle, Boss-Portale
- **Kanalisations-Umgebung** (`src/arena/SewerKit.js`, `SewerEnvironment.js`): Backstein-Gewölbe, Rohre mit Flanschen, Laufstege, Leitern, Seitentunnel, Schachtdeckel, Risse und Moos; Kanal mit Wellen, Schaum und Strömung; Wasserfälle aus Lecks, Treibmüll, flackernde Käfiglampen, Warnleuchten, Lichtschächte; berstende Rohre (Abwasserstrahl schiebt und schadet), Funken aus kaputter Elektrik, einstürzende Decke, Schleusen-Schalter (Hebel schlagen: Kanal wird 20 s trockengelegt und mit Gittern abgedeckt), Biom-Requisiten (Maschinen, Zahnräder, Ruinen, Runen, Pilze, Riesenrohre) und Übergangstunnel zum nächsten Biom
- **8 Bosse** mit zwei Phasen (5 neue: Kloakenkönig, Lava-Darmzerstörer, Salmonellen-Satan, Hämorrhoiden-Colossus, Galaktischer Abortgott), **10 Gegnertypen**, Elite-Gegner
- **7 Arena-Events** (Goldregen, Elite-Invasion, Gefahrenzone, Meteore, Schatzkammer, Doppelte Punkte, Kristallregen)
- **60+ Gegenstände** mit Preis, Stapelgröße und Verwendung, darunter Fusionskern, DNA-Probe, Kosmischer Kristall, Legendäre Toilettenessenz
- **30 Erfolge mit Belohnungen**, Tages- und Wochenaufgaben, Spielerlevel, Skins und Accessoires
- Synthetisierte Sounds (Kauf, Fusion, legendäre Fusion, Entdeckung, Mutation, Boss, Events) und 5 Biom-Musikstücke
- Versioniertes Save-System (v3) mit Prüfsumme, Backup und Migration alter Spielstände

## Gameplay-Erweiterung (Phase 1)

- **Element-System** (`src/creatures/ElementSystem.js`): 14 Elemente im Ring (Wasser, Feuer, Eis, Erde, Elektrizität, Schleim, Gift, Licht, Schatten, Seuche, Gold, Dämon, Kosmos, Radioaktiv). Jedes schlägt zwei andere (×1,4) und ist gegen zwei schwach (×0,7). Kreaturen haben bis zu 3 Elemente (Grundelement, Seltenheit, Mutationen), Gegner tragen ihr Element als Symbol über dem Kopf. Treffer zeigen „SEHR EFFEKTIV“ oder „resistent“
- **Arena-Team mit 3 Kreaturen**: im Kackdex Platz 1 (Anführer) bis 3 belegen. Im Kampf mit 1/2/3 wechseln; fällt eine Kreatur, springt automatisch die nächste ein. Team-Synergien (gleiches Element, Vielfalt, Kreislauf, Feuerwall, Licht & Schatten …) geben Boni. Die Arena-Auswahl zeigt Vorteil/Nachteil gegen das Biom-Element. Mitkämpfer erhalten 70 % der XP
- **Trainingszentrum**: 4 Stationen (Angriff, Leben, Tempo, Verteidigung), 3 Intensitäten (1/5/20 min), 2 Trainingsplätze, Echtzeit-Training mit 3D-Animation; max. 40 Punkte pro Wert, seltene Kreaturen trainieren besser. Trainingsitems: Kack-Protein (doppelter Ertrag), Turbo-Pflaume (sofort fertig)
- **Brutstation**: 4 Eiertypen (Kanal-, Seltenes, Episches, Mythisches Ei), 2 Brutkästen, Lager für 20 Eier; Eier aus Login, Glücksrad oder Kauf. Geheime Kreaturen schlüpfen nie
- **Login-Kalender** (7 Tage, Serie, Jackpot jede 4. Woche) und **Glücksrad** (1× gratis + 5× für 150 🪙 pro Tag). Geschützt gegen Neustart (Tag wird gespeichert, Gewinn vor der Animation) und gegen zurückgestellte Uhr
- **Sperren** (🔒 in der Kollektion): gesperrte und trainierende Kreaturen können nicht gespült oder fusioniert werden

## Gameplay-Erweiterung (Phase 2)

- **Fähigkeitenbaum** (`src/creatures/SkillTree.js`, Tab „Fähigkeiten“): 1 Punkt pro 3 Level plus Entwicklungs-Kerne. Zweige Kraft (Angriff, Krit, Berserker), Zähigkeit (Leben, Panzer, Regeneration), Tempo (Tempo, Abklingzeit, Ausweichen). Dazu ein aktiver Elementarschlag pro Element der Kreatur (auch Wasser-Flutwelle, Heiliges Licht, Schattenstoß, Seuchenwolke), ein Mutationsangriff pro Mutation, ein Kombi-Angriff bei Mutationskombinationen und Seltenheits-Fähigkeiten ab Episch (bis zum „Letzten Atem“ für Göttlich/Geheim). Aktive Fähigkeit liegt auf Q. Zurücksetzen kostet 250 🪙
- **Dungeon** (Tab „Dungeon“): 4 Stufen (Leicht 5 Räume bis Albtraum 10 Räume), zufällige Räume (Kampf, Fallen, Elite-Wache, Schatzkammer, Ereignis), Boss am Ende, Gegner werden mit jedem Raum stärker. Nach jedem Raum eine Truhe (Kackcoins, Items, Mutagene, Eier, Entwicklungs-Kerne) und die Wahl: tiefer oder Beute sichern. Wer fällt, behält die Hälfte der Truhen-Coins und -Items. Tages- und Wochen-Herausforderung mit Modifikator (Horde, Elite-Nest, Glaskanone). Alle 5 Kanalisations-Umgebungen
- **Boss-Raid** (Tab „Boss-Raid“, ab Spielerlevel 3): alle 8 Bosse einzeln auf Normal, Heroisch, Legendär, mit Verstärkungswellen, Zielzeit, Bestzeiten und Versuchen. Sieg: Ei (selten bis mythisch), Mutagen, Entwicklungs-Kern, Kristalle einmal pro Boss und Tag. Der erste Sieg auf Heroisch schaltet einen von 8 exklusiven Raid-Skins frei

## Gameplay-Erweiterung (Phase 3)

- **Kreaturenbasis** (Tab „Basis“): eigenes 3D-Gelände, in dem deine Kreaturen herumlaufen, sich ausruhen und einander begrüßen. 5 Ausbaustufen (mehr Platz, größere Fläche, mehr Deko-Plätze), Gebäude mit echter Wirkung: Produktionsmaschine (Kackcoins pro Stunde, max. 12 h Vorrat), Prunk-Gehege und Heiligtum (eigene Bereiche für epische bis geheime Kreaturen), Brutstation-Anbau (+1 Brutkasten), Mutationslabor (1 Mutagen pro Tag), Trainingsplatz (+1 Trainingsplatz). 8 Dekorationen und 4 Böden
- **Geheimnisse**: geheime Produktionsrezepte, Easter Eggs in der Lobby, ein Codewort, Opa Ratte (seltener NPC in der Arena mit Auftrag), Geheimräume in allen 5 Biomen, ein versteckter Raid-Boss und eine Kreatur, die es nur durch ihn gibt. Nur ein Teil der Hinweise wird im Profil angezeigt
- **Meisterschaften**: Arena, Produktion, Fusion, Dungeon und Boss mit je 10 Stufen, Belohnungen, Titeln (in der Topleiste wählbar) und Trophäen. Kreaturen-Meisterschaft: Sterne durch Kills (+2 % Angriff pro Stern, 5 Sterne = goldene Aura)
- **Prestige** ab Spielerlevel 30: nur nach Eintippen von „PRESTIGE“. Setzt ausschließlich das Spielerlevel zurück und gibt dauerhaft +5 % Kackcoins und XP. Kreaturen, Inventar, Währung, Kackdex und Erfolge bleiben
- **Profil** (Tab „Profil“): Arena-Siege und Niederlagen, Bosskämpfe, Produktion, Kackdex, Fusionen, Mutationen, seltenste Kreatur, höchster Level, verursachter Schaden, beste Arena-Kreatur, Dungeon-Rekorde, Erfolge, Meisterschaften, Geheimnisse

## Gameplay-Erweiterung (Phase 4)
- **Inventar**: Suche, Filter nach Kategorie, Seltenheit und Element, Sortierung nach Seltenheit, Typ, Element, Name, Menge, Wert. Favoriten (immer oben) und Sperren (gesperrte Gegenstände sind unverkäuflich). Mehrfachauswahl: zusammen verkaufen (mit Bestätigung), an die aktive Kreatur verfüttern oder in die Futterplätze legen. Lagerübersicht und „Herkunft“ für jeden Gegenstand.
- **Kollektion**: Suche und Sortierung nach Level, Seltenheit, Element, Art. Wertvolle Kreaturen (episch und höher, ab Level 20, im Team, mehrfach fusioniert, viele Fähigkeiten) lassen sich nur nach Eintippen von „SPÜLEN“ bzw. „FUSION“ spülen oder fusionieren.
- **Aufgaben**: neue Tages- und Wochenaufgaben (Training, Eier, Dungeon, Raid, Mutationen, Arena-Siege), Set-Bonus für komplette Sets, alle 14 Tage ein Event mit eigenem Set-Bonus, 3 Questreihen mit je 4 Schritten.
- **Optionen**: Soundeffekte, Musik, Grafikqualität, Schatten (Arena), FPS-Limit, Partikeldichte, PS1-Look, Vollbild, Leistungsmodus, Kamera-Empfindlichkeit und -Abstand, Y-Invertierung, Steuerungsübersicht.
- **Speichern**: Autosave jede Minute, bei jeder Aktion und beim Verlassen; „Jetzt speichern“; alle 15 Minuten eine Sicherung (die letzten 5), auch manuell; Wiederherstellen; Export als Text oder Datei. Ist der Spielstand beschädigt, lädt das Spiel automatisch die letzte funktionierende Sicherung und sagt Bescheid.
- **Tutorial**: 10 Schritte, die nur durch echtes Benutzen zählen. Überspringbar, unter Optionen jederzeit neu startbar. Belohnung pro Schritt nur einmal.

## Feinschliff-Update
- **Pixel-Bilder:** Alle Emojis in der Oberfläche werden automatisch als 16×16-Pixelgrafik gezeichnet (`src/ui/PixelEmoji.js`).
- **Sound und Musik:** Hall, kräftigere Treffer-Sounds, 8-Takt-Song mit Bass, Flächen, Melodie-Variationen und Snare.
- **Handy/Tablet:** Stick links, Umsehen rechts, Knöpfe HAU/SPRUNG/ROLLE/SPRINT/E/Q/1-3/Pause; eigenes Layout für kleine Bildschirme.
- **Kampfgefühl:** Trefferstopp, Combo-Zähler (+2 % Punkte pro Treffer, max. +100 %), Ausweichrolle auf C.
- **Neue Gegner:** Kakerlaken-Panzer (blockt Treffer von vorn, Combo-Schlag betäubt ihn), Kloakenfliegen (Vierer-Schwarm, kreist und sticht), Schleim-Mörser (markiert den Boden, Schleim schlägt ein und hinterlässt eine Pfütze).
- **Boss-Phase 3:** unter 25 % Leben rast der Boss, greift schneller an und ruft 3 Helfer.
- **Balancing:** Upgrades kosten mehr und steigen pro Stufe stärker.
- **Intro:** Beim ersten Start bringt Mama Essen, danach machst du deine erste Kackwurst selbst. Der erste Arena-Kampf erklärt Schritt für Schritt Bewegen, Hauen, Rolle, Combo, Spezial und die erste Welle.

## Menü-Aufbau
Linke Leiste mit 10 Bereichen, zusammengehörige Seiten liegen als Unter-Tabs oben im Panel: Mensch (Füttern, Aussehen) · Basis (Basis, Brutstation) · Shop (Shop, Upgrades) · Inventar · Kackdex (Arten, Meine Kreaturen) · Labor (Fusionslabor, Evolution, Fähigkeiten) · Kämpfen (Arena, Training, Dungeon, Boss-Raid) · Belohnungen (Tägliche Belohnung, Aufgaben) · Profil (Profil, Erfolge) · Optionen. Oberfläche im Pixel-Stil (Schrift Pixelify Sans, eckige Kanten, keine Verläufe, keine sichtbaren Scrollbalken).

## Struktur

```
src/
  main.js
  game/       Game, Arena, Player, Enemy, CombatSystem, Camera, Input
  arena/      ArenaBiomeDatabase, SewerKit, SewerEnvironment, ArenaHazards, ArenaEvents, BossSystem, BiomeEnemies
  fusion/     FusionDatabase, FusionSystem, FusionAnimation, FusionUI
  shop/       ShopDatabase, Shop, ShopUI
  progression/ DailyQuestSystem
  lobby/      Lobby, HumanModel, HumanCustomizer, FeedingSystem, ProductionAnimation
  creatures/  CreatureDatabase, ExpandedCreatureDatabase, NameGenerator, Cosmetics, Creature, CreatureModel, EvolutionSystem, MutationSystem, Kackdex
  inventory/  Inventory, FoodDatabase
  ui/         UI, HUD, MainMenu, LobbyUI, FeedPanel, InventoryUI, KackdexUI, CollectionUI, EvolutionUI, MiscPanels, Thumbnailer
  systems/    SaveSystem, ProgressionSystem, Audio
  render/     ps1 (Materialien, Texturen), Particles, Tween
  styles/     main.css
tests/        logic.test.js
```

Debug: Im Browser ist das Spielobjekt als `window.__kackroyale` erreichbar.
