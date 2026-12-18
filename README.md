# 💩 KACKROYALE – THE LAST SHIT

Ein vollständig spielbares 3D-Browsergame (Vite + Three.js, alles prozedural, keine Asset-Dateien).

## Starten

```bash
npm install
npm run dev      # Entwicklungsserver, http://localhost:5173
npm run build    # Produktions-Build nach dist/
npm test         # Logik-Tests (Datenbanken, Save-System, Produktion, Evolution, Fusion)
```

`dist/` ist bereits gebaut und läuft auf jedem statischen Webserver (z. B. `npx vite preview`).

## Der Kreislauf

1. **Mensch** in der Lobby customizen (Kopf, Gesicht, Augen, Nase, Mund, Haare, Bart, Kleidung, Schuhe, Accessoire, Größe, Bauch, 6 Farben)
2. **Füttern**: Essen in die Futterplätze legen. Elemente bestimmen die Art, Essen gibt Werteboni, Mutationschancen und zufällige Eigenschaften
3. **PRODUZIEREN**: animierte Sequenz (essen → aufblähen → Klo → PLOPP)
4. **Arena**: Wellen von Hygiene-Monstern, alle 5 Wellen ein Boss
5. Beute (Essen, Material, Mutagene, Klopapier) wandert ins Inventar
6. **Labor**: entwickeln, füttern, mutieren, fusionieren, vergleichen
7. **Upgrades** kaufen, Kackdex füllen, Erfolge sammeln, und von vorn

## Steuerung (Arena)

| Taste | Aktion |
|---|---|
| WASD | Bewegen |
| Maus | Umsehen (Klick fängt die Maus, sonst rechte Maustaste halten) |
| Linksklick | Angriff, jeder 3. Treffer ist ein Slam |
| Leertaste | Furz-Jump, in der Luft nochmal = Doppel-Furz, harte Landung = Stampfer |
| Shift | Sprint |
| E | Spezialfähigkeit (abhängig vom Element) |
| Mausrad | Zoom |
| Esc / P | Pause |

## Inhalt

- 43 Kreaturen in 12 Evolutionslinien mit alternativen Wegen, 5 geheime Spezialformen durch Mutationskombinationen
- 9 Mutationen mit eigenen Werten, Effekten im Kampf, Modellteilen und Partikeln
- 49 Gegenstände (Lebensmittel, Evolutionsmaterialien, Mutagene) in 6 Seltenheiten
- 5 Gegnertypen mit eigener KI, 3 Bosse mit je 3 Spezialangriffen
- Arena mit Schleimpfützen, Stachelfallen, Klo-Geysiren, Geheimraum mit Schatztruhe und Abfluss-Portal
- 10 Element-Spezialfähigkeiten, Statuseffekte (Brand, Gift, Verlangsamung, Betäubung)
- 7 Upgrades, 18 Erfolge, Top-10-Highscores, Statistik
- Synthetisierte Sounds und Musik (Web Audio)
- Versioniertes Save-System mit Prüfsumme, Backup, Migration, Export/Import

## Struktur

```
src/
  main.js
  game/       Game, Arena, Player, Enemy, CombatSystem, Camera, Input
  lobby/      Lobby, HumanModel, HumanCustomizer, FeedingSystem, ProductionAnimation
  creatures/  CreatureDatabase, Creature, CreatureModel, EvolutionSystem, MutationSystem, Kackdex
  inventory/  Inventory, FoodDatabase
  ui/         UI, HUD, MainMenu, LobbyUI, FeedPanel, InventoryUI, KackdexUI, CollectionUI, EvolutionUI, MiscPanels, Thumbnailer
  systems/    SaveSystem, ProgressionSystem, Audio
  render/     ps1 (Materialien, Texturen), Particles, Tween
  styles/     main.css
tests/        logic.test.js
```

Debug: Im Browser ist das Spielobjekt als `window.__kackroyale` erreichbar.
