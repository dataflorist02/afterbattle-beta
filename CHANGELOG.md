# Changelog

## 1.1.0-rc.1

23.12.2026. Pierwsza wersja kandydata na 1.1 („Afterbattle 1.1 RC”): nowy układ wszystkich ekranów, żywe tło, Przebieg bitwy, odznaki biegłości i klinga roku. Baza danych przechodzi na schemat 11: najpierw powstaje jej kopia `afterbattle.v10.bak`, a wersje 1.0 nie otworzą już nowej bazy. Zawiera też wszystkie poprawki z niewydanego rc.6. Instalator bez podpisu Authenticode (pre-release). / 2026-12-23. First build of the 1.1 release candidate ("Afterbattle 1.1 RC"): a new layout of every screen, a live background, the timeline of a battle, Marks of Excellence and the blade of a year. The database moves to schema 11: it is first copied to `afterbattle.v10.bak`, and the 1.0 versions do not open the new one. It also has every fix of rc.6, which was not published. Installer without an Authenticode signature (pre-release).

### Po polsku — Afterbattle 1.1 (spec 38)

- **Nowy układ:** jedna ogromna liczba na ekranie, pod nią rząd liczb i kolumny faktów; bez kart i ramek. Jedna wypełniona akcja, reszta to tekst. Esc cofa z Bitwy.
- **Żywe tło:** całe okno pokazuje, czy grasz cieplej, czy chłodniej niż zwykle. Stoi w Ustawieniach, przy ukrytym oknie i przy ograniczonym ruchu; bez karty graficznej z WebGL2 są nieruchome obrazy.
- **Sesja:** w trakcie średnie obrażenia czytelne z drugiego monitora i wszystkie bitwy w jednym rzędzie, najlepsza rozżarzona. Po zakończeniu płyta Damastu na całej szerokości, a bitwy stoją pod swoimi strefami płyty.
- Z Sesji znikają kafle „Sesja bitwa po bitwie”, „Momenty sesji”, „Co wyróżnia tę sesję” i tabela bitew. Próby, konwersja i tempo bitew są pod „Więcej liczb”.
- **Przegląd:** ostatnie 100 bitew wobec poprzednich 100, ostatnia sesja (rząd bitew albo płyta) i trzy kolumny: cele tygodnia, najczęściej grane czołgi, najwyższe percentyle. Znikają wykresy trendów.
- **Cele:** trzy pasy stali z kreską celu, najbliższy niespełniony ma rozżarzony koniec. Wyzwanie na 5 bitew to pięć płytek. Znikają „Poprzedni tydzień” i „Poprzednie cele”.
- **Historia:** zakładki Sesje i Bitwy w tytule. Termogram 60 ostatnich sesji: słupki w górę to cieplej, w dół chłodniej. Pod nim płyty po cztery w rzędzie. Bitwy: filtr czołgu i mapy z wyszukiwaniem, liczby zmieniają się razem z filtrem, przy każdej bitwie czas życia.
- **Ustawienia:** zakładki Gra, Ty, Dane, Prywatność i O aplikacji, wiersze bez kart. Widać, ile bitew i sesji jest w bazie i ile zajmuje na dysku.
- **Poprawione:** „Koniec sesji” przyjmuje od 15 do 240 minut, tyle, ile aplikacja naprawdę zapisuje (pole przyjmowało od 5 do 720 i po cichu ucinało resztę). Wynik przeliczenia historii w Ustawieniach wreszcie się pokazuje.
- **Bitwa ma Przebieg:** 30 linii, Twoja drużyna nad osią, przeciwnicy pod nią, każda tak długa, jak długo żył czołg. Bez nazw i bez listy graczy. Przebieg odtwarza się raz w 6 sekund, potem przesuwasz czas suwakiem: wynik, żywe czołgi, Twoje zniszczenia i odsetek Twoich bitew wygranych z takiego stanu.
- Z Bitwy znikają obraz czołgu i tło mapy. Porównanie drużyn i mapa są pod „Więcej liczb”; są też „Poprzednia” i „Następna” bitwa sesji.
- **Czołgi:** tytuł to wybór czołgu z wyszukiwaniem. Pod nim średnia z ostatnich 20 bitew i różnica wobec Twojej średniej na tym czołgu, a niżej 60 ostatnich bitew jako słupki z linią średniej: najechanie albo strzałki czytają bitwę, klik ją otwiera.
- Czołgi, niżej: percentyl obrażeń na tle graczy (pasek środkowej połowy, mediana, Twoja kropka, legenda) i pięć map z najwyższą średnią. Mapa i „Wszystkie bitwy na …” otwierają Historię z gotowym filtrem. Znikają lista boczna, tabela bitew i kafle map.
- **Odznaki biegłości (nowe):** w Czołgach drugi widok wykresu, „Odznaka biegłości”: pełny procent i liczba odznak, które podaje gra, średnia, która utrzymuje procent, szacowana średnia do następnej odznaki, wykres 60 bitew i lista wszystkich czołgów od najbliższego kolejnej odznaki. W trakcie sesji pasek ostatnio granego czołgu, po niej największa zmiana procentu, w Bitwie zmiana średniej po tej bitwie. Wszystko z powtórek na tym komputerze, bez zewnętrznych serwisów.
- Dawne bitwy dostają procent, średnią i liczbę odznak po jednym kliknięciu „Odczytaj wszystkie powtórki”: dopóki pliki powtórek są na dysku, aplikacja czyta je jeszcze raz i dopisuje tylko te trzy liczby. Bez liczby z gry odznaki wynikają z procentu.
- **Klinga roku (nowe):** w Historii trzecia zakładka, „Rok 2026”, od 10 zakończonych sesji w roku. Wzór Damastu z tygodni zamiast bitew, linia hartowania z temperatury tygodni i rozżarzony punkt w tygodniu najlepszej bitwy; rok w toku ma na końcu surową stal. Pod klingą bitwy w tygodniach i miesiącach oraz cztery fakty. „Zapisz klingę” zapisuje PNG 1600×900 tam, gdzie wskażesz, bez nicku i ID.
- **Jedna temperatura czołgu:** Przegląd i Czołgi porównują ostatnie 20 bitew (było 10) z Twoją średnią na tym czołgu.
- **Liczba, która wędruje:** kliknięte obrażenia przechodzą na swoje miejsce w Bitwie i wracają, tak samo średnia i płyta zakończonej sesji. Powrót z Bitwy zastaje listę tak, jak ją zostawiłeś: przewinięcie, filtry i wczytane wiersze.
- **Start i stany puste, błędu i wczytywania** wyglądają jak reszta ekranów: tytuł, jedno zdanie, jedna akcja.

### In English — Afterbattle 1.1 (spec 38)

- **New layout:** one huge number on a screen, a row of numbers and columns of facts under it; no cards or frames. One filled action, the others are text. Esc goes back from Battle.
- **Live background:** the whole window shows whether you play warmer or cooler than usual. It stands still in Settings, while the window is hidden and with reduced motion; without WebGL2 on the graphics card there are still pictures.
- **Session:** while it runs, the average damage is readable from a second screen and all battles stand in one row, the best one glowing. Once it has ended, the Damast plate takes the full width and the battles stand under their zones.
- Gone from Session: the battle tiles, the moments, the highlights and the table of battles. Attempts, conversion and battle pace are under "More numbers".
- **Overview:** the last 100 battles against the 100 before, the last session (a row of battles or the plate) and three columns: the week's goals, the most played tanks, the highest percentiles. The trend charts are gone.
- **Goals:** three bars of steel with a line at the target; the closest one still open has a glowing end. The 5-battle challenge is five plates. "Previous week" and "Previous goals" are gone.
- **History:** Sessions and Battles as the title. A thermogram of the last 60 sessions: bars up are warmer, bars down cooler; the plates stand four in a row under it. Battles: a tank and a map filter with search, numbers that follow the filter, and the time you lived in every battle.
- **Settings:** Game, You, Data, Privacy and About as the title, rows without cards. You see how many battles and sessions are stored and how much room they take on the disk.
- **Fixed:** "End of a session" takes 15 to 240 minutes, what the app really stores (the field used to take 5 to 720 and cut the rest without a word). The result of the history rebuild shows in Settings at last.
- **Battle has a timeline:** 30 lines, your team over the axis and the enemy under it, each as long as its tank lived. No names and no list of players. It plays once in 6 seconds, then you move the time with a slider: the score, the tanks alive, your kills and the share of your own battles won from such a state.
- Gone from Battle: the tank's picture and the map behind it. The comparison of the teams and the map are under "More numbers"; the previous and the next battle of the session are one click away.
- **Tanks:** the title chooses the tank, with search. Under it the average of the last 20 battles and the difference from your own average in this tank, then the last 60 battles as bars with a line at the average: the pointer or the arrows read a battle, a click opens it.
- Tanks, further down: your damage percentile among other players (a bar of the middle half, the median, your dot, a legend) and the five maps with the highest average. A map and "All battles in …" open History with the filter set. The side list, the table of battles and the map tiles are gone.
- **Marks of Excellence (new):** a second view of the chart in Tanks, "Mark of Excellence": the whole percent and the number of marks the game gives, the average that holds the percent, the estimated average for the next mark, a chart of 60 battles and a list of all tanks from the closest to its next mark. A running session has a strip for the last played tank, an ended one its largest change of the percent, Battle the change of the average after it. All of it from the replays on this computer, with no outside service.
- Older battles get their percent, average and number of marks after one click on "Read all replays": while the replay files are on the disk, the app reads them once more and adds only these three numbers. Without the number from the game the marks follow from the percent.
- **The blade of a year (new):** a third view of History, "Year 2026", from 10 ended sessions in a year. The Damast pattern made of weeks instead of battles, a line of hardening from the temperature of the weeks and a glowing point in the week of the best battle; a running year ends in raw steel. Under it the battles by week and month and four facts. "Save blade" writes a 1600×900 PNG where you choose, without a nickname or an ID.
- **One temperature of a tank:** Overview and Tanks compare the last 20 battles (it was 10) with your own average in that tank.
- **The number that travels:** the damage you click goes to its place in Battle and comes back, and so do the average and the plate of an ended session. Going back from Battle finds the list as you left it: its scroll, filters and loaded rows.
- **The first start and the empty, error and loading states** look like the other screens: a title, one sentence, one action.

### Internal (1.1)

- `src/features/live/`: the background's engine, one canvas and one WebGL2 context for the whole app; the GPU path is in the diagnostics.
- `src/components/layout.tsx`: the skeleton every screen is put together from.
- `SteelCard`, its seven pictures and `tools/steel` are gone. A test keeps texts that nothing shows out of `ui.ts`.
- `tools/screens/layout.mjs`: Session with 0–30 battles, cut numbers and the height of the page; every view and state of Overview, Goals, History, Settings and the first start.
- `get_recent_totals` and `get_history_totals` give the heads of Overview and History; `BattleHistoryItem.lifeTimeSeconds` comes from a column the database already had.
- `battle_timeline.rs`: `get_battle_timeline` and `get_state_odds` from tables the database already had; the answer has no vehicle, slot, platoon or damage of other players (a test keeps the list of fields).
- `get_vehicle_form`: the last 20 battles of a tank, its own average and the last 60 battles, from tables the database already had.
- `moe.rs`: `get_moe`, `get_moe_vehicle`, `get_moe_session` and `get_moe_battle`. `damageRating` is a whole percent, 0–100. `REPLAY_PARSER_VERSION` 11 also keeps `marksOnGun`; "Read all replays" reads files of an older parser once more.
- `SCHEMA_VERSION` 11: one new column, `battles.marks_on_gun` (0–3 or empty), added in place after a copy of the database. Schema 10 is migrated without reading the replays again.
- `year_blade.rs`: `get_blade_years` and `get_year_blade` from tables the database already had; `export_year_blade` strips text chunks from the PNG as the card's export does. The pattern has its own `BLADE_VERSION`.
- `useBars` makes a chart of bars one stop of the Tab key, with arrows inside. The parts only the old Tanks screen used are gone; the reader of the game's pictures stays.
- `lib/viewTransition.ts` is the one helper around `startViewTransition`; the screen under a battle stays mounted in React's `Activity`.
- The code, styles and 447 texts of the old screens are gone (`lib/recap` and the reader of the game's pictures stay).
- `tools/screens/screens.mjs` is the one list of screens for `layout.mjs` (now five window sizes and English), `review.mjs` (contrast, keyboard, reduced motion), `capture.mjs`, `readme.mjs` and `timing.mjs`. `recap.mjs` and `compare.mjs` are gone.
- `first_display.rs` measures the database's part of the first look at every screen on 2,000 synthetic battles. A page of Damast plates reads the history once instead of once per plate.
- `Combobox`, `TitleTabs`, `Setting` and `DamastTile` are shared parts; `src/test/backend.ts` is the synthetic backend of the new screen tests.

## 1.0.0-rc.6

Bez osobnego wydania: poprawki weszły do 1.1.0-rc.1. Szósta wersja kandydata na 1.0 („Afterbattle 1.0 RC 6”): same poprawki błędów po teście rc.5, bez nowych funkcji. **Układ:** godzina w tabelach nie wchodzi pod strzałkę, nagłówki stoją nad swoimi kolumnami, zwinięte „Jak to działa” nie zostawia uciętego tekstu, Czołgi mieszczą się w oknie 960×640. **Przegląd:** wczytywanie, błąd i brak danych to trzy różne rzeczy. **Kolor:** „cieplej niż zwykle” jest ciepłe, nie różowe. Instalator bez podpisu Authenticode (pre-release). / Not published on its own: the fixes are in 1.1.0-rc.1. Sixth build of the 1.0 release candidate ("Afterbattle 1.0 RC 6"): bug fixes after the rc.5 test only, no new features. **Layout:** the time in a table no longer runs under the arrow, column heads stand over their columns, a closed "How it works" entry leaves no cut-off text, Tanks fits a 960×640 window. **Overview:** loading, an error and no data are three different things. **Colour:** "warmer than usual" is warm, not pink. Installer without an Authenticode signature (pre-release).

### Po polsku — poprawki po teście rc.5 (spec 37)

- **Tabele bitew** (Sesja, Czołgi): godzina nie nachodzi na strzałkę, a nagłówki stoją dokładnie nad kolumnami.
- **„Jak to działa”:** zwinięte hasło jest naprawdę zwinięte.
- **Przegląd mówi prawdę:** przy wczytywaniu szkielet, przy błędzie jeden komunikat z „Spróbuj ponownie” na blok; „WN8 wyłączone” tylko wtedy, gdy dane WN8 są wyłączone. „Najlepsza bitwa” na karcie sesji bez prostokątnej plamy pod liczbą.
- **Ciepło jest ciepłe:** kolor „cieplej niż zwykle” i pasek postępu na Celach nie wpadają w róż.
- **Małe okno (960×640):** Czołgi bez przewijania w bok, okrągłe ikony menu, menu przewija się samo, gdy się nie mieści.
- **„Jak się do Ciebie zwracać?” usunięte** ze startu, z Sesji i z Ustawień: od rc.5 niczego nie zmieniało.
- **Teksty:** „Średnie i temperatura porównują Cię tylko z Twoimi wcześniejszymi bitwami. Innych graczy pokazuje tylko sekcja Na tle graczy z Twoich bitew.”; etykiety przy liczbach zgadzają się z liczbą („1 trafienie eksplozją”, „0 konfliktów”).
- **Na tle graczy:** legenda ma widoczne podpisy („środkowa połowa graczy”, „mediana graczy”, „Ty”, „90% graczy”).

### In English — fixes after the rc.5 test (spec 37)

- **Battle tables** (Session, Tanks): the time does not run under the arrow, and the heads stand exactly over their columns.
- **"How it works":** a closed entry is really closed.
- **Overview tells the truth:** a skeleton while loading, one message with "Try again" per block after an error; "WN8 off" only when WN8 data is off. The best battle on the session card has no rectangular stain under its number.
- **Warm is warm:** the colour of "warmer than usual" and the progress bar on Goals no longer turn pink.
- **Small window (960×640):** Tanks without sideways scrolling, round menu icons, a menu that scrolls when it does not fit.
- **"How should the app address you?" is gone** from the start, Session and Settings; since rc.5 it changed nothing.
- **Texts:** who the averages compare you with, and labels that agree with their number ("1 hit", "0 conflicts").
- **Against the players in your battles:** the legend has visible words.

### Internal (rc.6)

- `tools/screens/layout.mjs`: every screen in a real browser at 960×640, 1240×800 and 1920×1080; it fails on a page wider than the window, text under an arrow, a head more than 1 px off its cells, a closed entry with a height, a menu icon that is not a circle.
- Temperature colours are mixed in `oklab` (`base.css`), with a test of the hue of every warm step (30–100° in OKLCH).
- `scripts/release.ps1` refuses release notes that still say the version is unreleased.
- `src-tauri/src/golden_diagnoses.rs`: two `#[ignore]` tests for the author's replays, `golden_moe_fields` and `golden_battle_timeline`, numbers only, each with a synthetic version that always runs.

## 1.0.0-rc.5

3.12.2026. Piąta wersja kandydata na 1.0 („Afterbattle 1.0 RC 5”), ostatnia runda przed 1.0.0: poprawki po teście rc.4. **Błędy:** płyta Damastu znów się wykuwa; nowa bitwa jest na ekranie kilka sekund po bitwie, a w trakcie bitwy aplikacja nie czyta powtórki; „Próby i konwersja” odświeża się sama. **Karta sesji:** płyta stali w siedmiu stanach temperatury zamiast iskier. **Teksty:** liczba i krótka etykieta zamiast zdań. **Bez „Otwórz”:** klikasz całą kartę albo kafel. Instalator bez podpisu Authenticode (pre-release). / 2026-12-03. Fifth build of the 1.0 release candidate ("Afterbattle 1.0 RC 5"), the last round before 1.0.0: fixes after the rc.4 test. **Bugs:** the Damast plate is forged again; a new battle is on screen a few seconds after the battle, and during a battle the app does not read the replay; "Attempts and conversion" refreshes by itself. **Session card:** a plate of steel in seven states of temperature instead of sparks. **Texts:** a number and a short label instead of sentences. **No "Open":** the whole card or tile is the target. Installer without an Authenticode signature (pre-release).

### Po polsku — poprawki po teście rc.4 (spec 36)

- **Damast znów się wykuwa:** od rc.4 płyta zakończonej sesji pojawiała się od razu gotowa. Animacja kucia była przerywana przy pierwszym ułożeniu ekranu i liczona jako skończona. Teraz kucie trwa dalej także przy zmianie rozmiaru okna; przerwane wyjściem z ekranu dalej liczy się jako wykute.
- **Nowa bitwa po kilku sekundach:** wynik bitwy pojawia się w kilka sekund po tym, jak gra po bitwie nada powtórce jej nazwę (wcześniej bywało 30–60 s, zależnie od tego, czy coś jeszcze działo się w folderze gry).
- **W trakcie bitwy aplikacja nie czyta powtórki.** Pliku, do którego gra nagrywa bitwę (`temp.wotreplay`), aplikacja nie otwiera wcale, także gdy gra na chwilę przestaje do niego pisać; patrzy najwyżej na jego rozmiar i czas. Wyniki pojawiają się po zakończeniu bitwy.
- **„Próby i konwersja” odświeża się sama** po nowej bitwie, bez mignięcia „Wczytywanie”.
- **Diagnostyka** (Ustawienia → O aplikacji): przy raporcie widać, jak narysowano ostatnią płytę Damastu (ścieżka, czy kucie wystartowało, powód pominięcia), czasy etapów ostatnich importów i czas odświeżenia widoku. Te same liczby są w kopiowanym raporcie; bez nazw plików, map i czołgów.
- **Temperatura sesji dopiero od 3 bitew:** przy jednej albo dwóch bitwach nie ma etykiety temperatury, a karta jest czystą stalą (Sesja, Przegląd, płytki i termogram Historii). Wzór i barwa płytki Damastu bez zmian.
- **Karta sesji jako płyta stali:** siedem stanów (rozżarzona od +30%, rozgrzana od +15%, ciepła od +5%, czysta stal, chłodna od −5%, oszroniona od −15%, zmrożona od −30%). Ciepło rozgrzewa prawy koniec płyty wzdłuż szlifu, chłód pokrywa ją drobnym szronem od prawej. Zmiana stanu to dwusekundowe przenikanie; rozgrzana płyta łagodnie pulsuje poświatą, na oszronionej migają pojedyncze kryształki. Ruch trwa, gdy okno jest widoczne (także bez fokusu), staje, gdy jest zminimalizowane; przy ograniczonym ruchu zostaje sam stan. Iskry nad kartą zniknęły, iskra najlepszej bitwy pod płytką Damastu została. Na Przeglądzie ta sama karta w spokojniejszej wersji.
- **Nagłówek sesji:** tytuł to dzień sesji („Wczorajsza sesja”), pod nim osobno godziny („22:40–23:31”, przy jednej bitwie sama „22:40”), „6 bitew losowych” i kropka koloru z etykietą temperatury. Obrażenia wobec średniej jako „+18% wobec średniej”. Nagłówki oceniające („Mocna sesja…”) usunięte.
- **Teksty: liczba i krótka etykieta.** Cele: „9–15 listopada” i „39 bitew” osobno, kafle „12 z 39 bitew”, „96% celu”, „0 z 5 bitew”, poprzedni tydzień „2 z 3 celów · 46 bitew”; panel podsumowania tygodnia usunięty (powtarzał liczby z ekranu). Przegląd: pod wygranymi „52% w ostatnich 100”, „Najczęściej grane” z trzema pozycjami. Sesja: „+31% obrażenia Alpha” zamiast zdania. Karty podsumowań zdaniami zniknęły z Sesji i Bitwy (wrócą w 1.1 jako liczby z etykietami). Czołgi, Bitwa, Ustawienia, „Na tle graczy”, „Próby i konwersja”, „Tempo bitew”: bez przecinków łączących dwie informacje, bez dwukropków i nawiasów.
- **Koniec z „Otwórz”:** kafle map bez „Otwórz ›” (klikasz cały kafel), jedna etykieta „Najlepiej”, „Najniższe obrażenia” zamiast „Najsłabiej”, słupki w kolorze stali. Karty Przeglądu i karta „Ty na mapie” otwierają swój ekran całą powierzchnią (kursor, podświetlenie, obwódka fokusu z klawiatury, Enter i Spacja). „WN8 wyłączone” z jedną akcją „Włącz w Ustawieniach”.

### In English — fixes after the rc.4 test (spec 36)

- **Damast is forged again:** since rc.4 the plate of an ended session stood finished at once: the forging was cut off by the first layout of the screen and counted as done. It now goes on, also when the window is resized.
- **A new battle within seconds:** a battle shows within seconds of the game giving the replay its name after the battle (it could take 30–60 s).
- **During a battle the app does not read the replay.** The file the game records a battle into (`temp.wotreplay`) is never opened, also when the game pauses writing it; at most its size and time are looked at. The results appear after the battle ends.
- **"Attempts and conversion" refreshes by itself** after a new battle.
- **Diagnostics** (Settings → About): how the last Damast plate was drawn, the stage times of the last imports and of the last view refreshes, also in the copied report; no file, map or tank names.
- **A session has a temperature from 3 battles;** below, no word and clean steel. The Damast pattern and tint are unchanged.
- **The session card is a plate of steel** in seven states (glowing from +30%, hot from +15%, warm from +5%, clean steel, cool from −5%, frosted from −15%, frozen from −30%), with a 2 s cross-fade, a soft pulse on a hot plate and single glints on a frosted one; it moves while the window is visible, pauses when it is minimised, and stands still with reduced motion. The sparks over the card are gone. Overview shows the calmer version.
- **Session header:** the session's day as the title; the hours, the random battles and the temperature as separate elements; "+18% against your average".
- **Texts are a number and a short label,** on Goals, Overview, Session, Tanks, Battle, Settings and the smaller panels; the week's summary card on Goals is removed (it repeated numbers on the screen), and the summary cards in sentences left Session and Battle (to return in 1.1 as numbers with labels).
- **No more "Open":** map tiles and the cards of Overview are the click targets as a whole, with pointer, hover, a keyboard focus ring, Enter and Space.

### Internal (rc.5)

- `DamastPlate.tsx`: the forge keeps its start time across effect re-runs (first layout, resize, StrictMode); only a real unmount ends it early. `features/damast/diagnostics.ts` keeps the last plate's line.
- `local_tracker.rs`: `temp.wotreplay` (the battle being recorded) is never opened: the watcher, the live scan, the startup import and the one function that opens a replay all leave it out; a guard test counts content reads over pauses of 1, 3, 10 and 60 s. Every other changed replay file that is not read yet keeps the 1 s scans until it is read, at most 6 s (`NEW_FILE_SETTLE_WINDOW`; 30 s for a stored partial battle as before); stage times of the last five live imports (`recent_import_timings`, `DiagnosticImportTiming`, diagnostic schema 4). New `#[ignore]` test `golden_replay_fields`: per client version, the fields of the replay's JSON blocks with counts, names of fields only.
- `src/app/refresh.test.tsx`: every read of every screen is asked again after `data-changed`; every API method is listed as a read or an action. `src/lib/refreshLog.ts` times the refresh.
- `src/lib/ember.ts`: `steelState` (seven states), `MIN_TEMPERATURE_BATTLES` in `features/damast/stats.ts`. `tools/steel/textures.mjs` draws the seven pictures in `src/assets/steel/` (seeded, no dependencies); `steel.test.ts` checks them pixel by pixel, the reach of heat and frost, and a contrast of 4.5:1 for the card's text. `SteelCard.tsx`, `SessionFacts.tsx`, `Facts` and `CardOpen` in `ui.tsx`.
- `src/i18n/textRule.test.ts`: the rule of spec 36 B6 over every text key, exceptions as a list with reasons; 54 unused keys removed.

## 1.0.0-rc.4

25.11.2026. Czwarta i ostatnia wersja kandydata na 1.0 („Afterbattle 1.0 RC 4”); po niej tylko poprawki błędów. **Szybsze wyniki:** bitwa, z której wyszedłeś przed końcem, pokazuje pełne wyniki kilka sekund po końcu bitwy, a nie po minucie. **Szlif interfejsu:** klikalne karty i wiersze wyglądają na klikalne, filtr czołgu z wpisywaniem, dymki i przejścia płynniejsze, jedna wyraźna akcja na ekran, czytelniejsze teksty. **Poprawna odmiana i daty:** „1 bitwa, 2 bitwy, 5 bitew”, „dziś, wczoraj, przedwczoraj, 17 listopada”. **Aktualizacje bezpieczeństwa:** biblioteki `url` 2.5.9 (RUSTSEC-2026-0592) i `cookie` 0.18.3 (RUSTSEC-2026-0594). Instalator bez podpisu Authenticode (pre-release). / 2026-11-25. Fourth and last build of the 1.0 release candidate ("Afterbattle 1.0 RC 4"); after it, bug fixes only. **Faster results:** a battle you left before its end shows its full results a few seconds after the battle ends, not after a minute. **UI polish:** clickable cards and rows look clickable, a typeable tank filter, smoother popups and transitions, one clear action per screen, cleaner texts. **Correct plural forms and dates** in Polish and English. **Security updates:** the `url` library 2.5.9 (RUSTSEC-2026-0592) and `cookie` 0.18.3 (RUSTSEC-2026-0594). Installer without an Authenticode signature (pre-release).

### Po polsku — „Szlif UX” (E15, 25.11)

- **Szybsze wyniki bitew opuszczonych przed końcem:** gdy gra dopisze wyniki do powtórki bitwy, z której wyszedłeś wcześniej, pełne wyniki są na ekranie po kilku sekundach, a nie po około minucie. W trakcie bitwy aplikacja działa tak samo jak dotąd.
- **Poprawna odmiana i daty:** „1 bitwa”, „2 bitwy”, „5 bitew”, „22 bitwy”, „w 1 bitwie”, „1 sesję temu”, „1 z 6 bitew” we wszystkich tekstach i podsumowaniach (wcześniej wiele miejsc pisało „N bitew” przy każdej liczbie); liczba nie odrywa się od słowa na końcu wiersza. Daty słowami: „dziś”, „wczoraj”, „przedwczoraj”, dalej „17 listopada” (rok tylko, gdy inny niż bieżący — także na płytkach Historii, w termogramie i na ekranie Bitwy); tytuł Sesji mówi „Dzisiejsza / Wczorajsza sesja”, karta — „Sesja 21 listopada 2026” (karta zawsze z rokiem: zapisany obrazek zostaje na dłużej).
- **Szlif interfejsu:** cyfry jednej szerokości; miejsce na kropki czołgów i wykres zarezerwowane, w nim szkielet ładowania; klikalne karty, kafle i wiersze unoszą się przy najechaniu i mają „Otwórz ›” (płytki sesji w Historii tylko się unoszą i jaśnieją, bez napisu); pod płytką sesji data i liczba bitew w pierwszej linii, temperatura w drugiej, WN8 po prawej; filtr czołgu w Historii i na Czołgach z wpisywaniem i klawiaturą (ostatnio grane na górze); dymki rosną od miejsca, z którego je otwierasz, trzymają 16 px od krawędzi okna i można je zawrócić w połowie; kaskada kafli najwyżej 8 elementów; płytka z Historii przechodzi w płytkę Sesji; wykuwanie przerwane zmianą ekranu nie zaczyna się od nowa; jeden zestaw ikon; jedna wypełniona akcja na ekran („Zapisz kartę” na Sesji); bez plakietek F1, F2… i bez nagłówka nad jednym zdaniem podsumowania; karta Przeglądu zaczyna się faktem („Wczoraj wieczorem, 6 bitew”); bez ozdobnych poświat; kontrast każdego tekstu co najmniej 4,5:1.

### In English — UX polish (E15, 25.11)

- **Faster results of battles left early:** when the game appends the results to the replay of a battle you left before its end, the full results show within seconds, not after about a minute. Nothing works differently during a battle.
- **Plural forms and dates:** every number next to a noun agrees in Polish ("1 bitwa", "2 bitwy", "5 bitew") and in English ("1 battle"), in all texts and summaries, and never breaks from its word at a line end. Days in words: today, yesterday, (in Polish also the day before), then "17 November", the year only when it is not this year (also on the History plates, the thermogram and the Battle screen); the card always has the year ("Session 21 November 2026"), a saved picture outlives the year.
- **UI polish:** tabular digits; reserved places with skeletons; clickable cards, tiles and rows lift on hover and say "Open ›" (the History session plates only lift and get lighter, no word); under a session plate the date and the battles on the first line, the temperature on the second, WN8 on the right; a typeable tank filter with keyboard control, last played first; popups grow from where they open, keep 16 px from the window's edge and turn back half-way; cascades of at most 8 items; a History plate turns into the Session plate; one icon set; one filled action per screen; no F1/F2 badges; the Overview card opens with its fact; no decorative glows; every text at 4.5:1 or more.

### Internal (E15)

- `local_tracker.rs`: the watcher's pass is `worker_tick`; files last stored as partial battles are remembered and, once changed, scanned every 1 s until read, at most 30 s (`SETTLE_SCAN_WAIT`, `SETTLE_WINDOW`); otherwise the 30 s idle wait as before. Mutation testing of the new logic: 27 mutants, 25 caught, 2 unviable (100%).
- `src/lib/plural.ts` (one plural function, 13 nouns, four cases), `src/lib/dates.ts` (relative days, session days, parts of the day), `t()` markers `{name|noun:case}` and a scan test against hand-written counts; `src/components/Icon.tsx`, `TankCombobox.tsx`, `src/lib/viewTransition.ts`; tokens for line heights, spacing, nested radii, feedback flashes; OKLCH ember tokens; contrast test over all text colours and grounds.
- README: a picture of the Session screen with its Damast plate and the card, from synthetic data (`tools/screens/readme.mjs`).
- Security: `url` 2.5.8 → 2.5.9 with `form_urlencoded` 1.2.2 → 1.2.3, which it requires (RUSTSEC-2026-0592); `cookie` 0.18.1 → 0.18.3, through Tauri (RUSTSEC-2026-0594). `cargo audit`: 0 vulnerabilities.

## 1.0.0-rc.3

22.11.2026. Trzecia wersja kandydata na 1.0 („Afterbattle 1.0 RC 3”). **Żar:** jedna skala temperatury wyników w całej aplikacji, zawsze wobec Twojej własnej średniej. **Damast:** każda zakończona sesja dostaje płytkę stali wykutą z jej bitew, z kartą 1200×630 do zapisania. **Odczyt wykresów:** wykres „Obrażenia w czasie” odczytasz myszą, klawiaturą i czytnikiem ekranu, a ⓘ przy płytce mówi, jak ją czytać. **Mniej tekstu na ekranach:** zostają nazwy, liczby i jednostki, wyjaśnienia są w „Jak to działa”. Instalator bez podpisu Authenticode (pre-release). / 2026-11-22. Third build of the 1.0 release candidate ("Afterbattle 1.0 RC 3"). **Żar (ember):** one temperature scale for results across the app, always against your own average. **Damast:** every ended session gets a steel plate forged from its battles, with a 1200×630 card to save. **Reading charts:** the "Damage over time" chart can be read with the pointer, the keyboard and a screen reader, and an ⓘ by the plate explains how to read it. **Less text on screens:** names, numbers and units stay; the explanations live in "How it works". Installer without an Authenticode signature (pre-release).

### Internal (rc.3)

- Mutation testing before the release, decision logic of Żar and Damast: 119 mutants, 111 caught, 2 survived (a size constant and one equivalent mutant), 6 unviable — 98.2%. Tests added for the 11 other survivors (tank id 0, a page of exactly the last sessions, damaged or misplaced tile files, the card's size limit and signature, a non-date card name), each run red against its mutant first; the app's behaviour is unchanged.

### Po polsku — „Jak czytać tę płytkę” (22.11)

- **Sesja, Damast:** przy nagłówku sekcji mały przycisk ⓘ „Jak czytać tę płytkę”. Otwiera dymek o tej sesji, liczony z tych samych danych co płytka: ile bitew i w jakiej kolejności, przy których bitwach nalot jest najcieplejszy i najchłodniejszy (i wobec czego), ile oczek (wygranych), średni tier, fale, przy której bitwie stoi iskra (numer i mapa). Gdy brak Twojej średniej albo WN8, dymek mówi to wprost. Na dole odnośnik do hasła „Damast” w „Jak to działa”. Zamyka się klawiszem Esc, kliknięciem obok albo ponownym kliknięciem ⓘ. Karta PNG i Historia bez zmian.

### In English — "How to read this plate" (22.11)

- **Session, Damast:** a small ⓘ by the section's heading opens a popover about this session's plate, from the same numbers the plate is drawn from: the battles from left to right, where the tint is warmest and coolest (and against what), the eyes (wins), the average tier, the waves and the spark's battle with its map; a missing average or WN8 is said plainly. A link leads to "How it works" → Damast. Esc, a click outside or a second click close it. The card PNG and History are unchanged.

### Internal (E14 info)

- `src/features/damast/guide.ts` (`plateGuide`, `extremeRun`) builds the rows from `damastStats`; `DamastInfo.tsx` is the button and the non-modal popover (`role="dialog"`, `aria-modal="false"`, `fitPopover` keeps it inside the window). `SessionDamast` takes `mapOf` from the Session screen's battles.

### Po polsku — poprawki po drugim teście ręcznym E14 (22.11)

- **Gorący punkt bez ramki w całej aplikacji:** najważniejsze miejsce ekranu świeci treścią — jego główna liczba jest w kolorze żaru, z miękką poświatą w kształcie cyfr, która spokojnie oddycha (przy ograniczonym ruchu stoi); kafel albo wiersz dostaje najwyżej ciepłą poświatę od dołu. Dotyczy najlepszej bitwy w Przeglądzie i na Sesji, rekordu w Historii (wiersz i płytka rekordowej sesji), najlepszej mapy na Czołgach, wyniku na ekranie Bitwa i celu najbliżej ukończenia. Ramka zostaje tylko jako obwódka fokusu klawiatury.
- **Sesja, sekcja Damast:** płytka na całą szerokość, 360 px wysokości (niższy wycinek tego samego wzoru, nic nie jest rozciągnięte), pod nią pasek bitew, a pod nim jeden rząd: po lewej „Sesja DD.MM · N bitew”, WN8 sesji i trzy liczby, po prawej „Zapisz kartę” i „Do historii”; „Zapisano kartę.” pojawia się obok przycisków.
- **Karta 1200×630:** liczby (WN8 i trzy liczby) stoją w połowie wysokości między tytułem a logo.
- **Wykres „Obrażenia w czasie”:** „Twoja średnia N” jest w legendzie nad wykresem (z próbką kreskowanej linii), linia średniej na wykresie bez napisu. Wykres można odczytać: po najechaniu myszą pionowa linia, punkt i dymek z numerem bitwy, datą, obrażeniami, średnią kroczącą, mapą i czołgiem; klawiaturą — Tab na wykres, strzałki, Home/End, Esc chowa; czytnik ekranu ogłasza odczyt.

### In English — fixes after the second E14 manual test (22.11)

- The hot spot has no frame anywhere: its main number glows in ember with a soft breathing glow of its own shape (still with reduced motion); a tile or row gets at most a warm glow from the bottom. The only frame left is the keyboard focus ring.
- The Session's Damast section: the plate spans the section, 360 px tall (a lower cut of the same pattern, not stretched), the battle bar under it, then one row — the title, session WN8 and three figures on the left, "Save card" and "To history" on the right.
- The 1200×630 card: the numbers stand halfway between the title and the logo.
- The "Damage over time" chart names "Your average N" in a legend above it; the chart can be read with the pointer (a vertical line, a point and a tip with the battle's number, date, damage, rolling average, map and tank) or the keyboard (Tab, arrows, Home/End, Esc), and a screen reader announces the reading.

### Internal (E14 polish 2)

- `EmberNumber` / `EmberBreath text`: the hot spot's number in `--ember-core` with the same text in a transparent layer with a text shadow behind it; only the layer's opacity breathes (0.6 and still with reduced motion). `.ember-hot` has no border or ring shadow, only `--ember-floor` (a radial gradient from the bottom; over the map shade via `--ember-tint` on map backdrops); `.tile-best` lost its own frame. A style test checks that no hot-spot rule outside `:focus-visible` draws a border, an outline or a ring shadow.
- `DamastPlate` takes a CSS `height`: the field is cut at the width's scale (`fieldHeight = height × 940 / width`) on WebGL2 (new `uFieldHeight` uniform) and in the worker; `pattern.ts` computes one row under a lower image, so a lower field is the plate's top band pixel for pixel. Without a height nothing changes; `DAMAST_VERSION`, History's tiles and the reference images are unchanged.
- `PerformanceTrendPoint` carries its battle's `damage`, `mapName`, `vehicleKey` and `tankName` (no ids) for the chart's reading; `placeTip` keeps the tip beside its point and inside the plot.

### Po polsku — poprawki po teście ręcznym E14

- **Karta 1200×630:** prawdziwe logo aplikacji (ten sam znak co w nawigacji) z nazwą zamiast tymczasowego trójkąta; nowy układ: płytka z paskiem bitew po lewej, po prawej kolumna liczb dokładnie tej samej wysokości — u góry „Sesja DD.MM · N bitew” równo z płytką, WN8 sesji duże, pod nim obrażenia, wygrane i średni tier w trzech kolumnach, na dole logo równo z paskiem bitew; marginesy 48 px dookoła, bez pustych pasów: płytka z paskiem wypełnia całą wysokość karty jako dłuższy wycinek tego samego wzoru (nie rozciągnięty obraz).
- **Sesja, sekcja Damast:** ten sam układ — kolumna liczb (ok. 300 px) obok płytki, na dole „Zapisz kartę” i „Do historii” równo z paskiem bitew; „Zapisano kartę.” pojawia się obok przycisków na 4 s.
- **Iskra najlepszej bitwy** pod płytką: bez prostokątnej ramki — kropka w kolorze żaru z miękką poświatą, która spokojnie oddycha jak każdy gorący punkt (przy ograniczonym ruchu stoi), tier pod nią w jaśniejszym żarze.
- **Przegląd:** „najlepsza bitwa” na końcu karty ostatniej sesji jako mały blok — etykieta, pod nią obrażenia, pod nimi mapa — równo z dolną linią etykiet liczb karty.

### In English — fixes after the E14 manual test

- The 1200×630 card shows the app's real logo (the navigation's mark) and its name, in a new layout: the plate with its battle bar on the left, a column of numbers as tall as both on the right (title on the plate's top, session WN8, three figures, the logo on the bar's bottom line), 48 px margins.
- The Session's Damast section uses the same layout with "Save card" and "To history" at the bottom; "Card saved." shows next to them for 4 s.
- The best battle's spark has no frame: an ember dot whose soft glow breathes like every hot spot (still with reduced motion); Overview's best battle is a small block (label, damage, map).
- The card has no empty bands: the plate with its bar fills the card's inner height, a longer cut of the same pattern.

### Internal (E14 polish)

- `src/features/damast/logo.tsx`: the card's monogram is `BrandMark` (the rail's icon) rendered to SVG with `createRoot` + `flushSync` (no copy of the SVG, no `react-dom/server`), colour tokens resolved for the image; the name is `APP_NAME` in the brand's type.
- `CARD_PLATE`, `CARD_STRIP`, `CARD_COLUMN`, `CARD_MARGIN` describe the card's layout; tests check the title on the plate's top and the logo on the bar's bottom within 2 px.
- The reduced-motion style test reads only its own `@media` block.
- `pattern.ts` `fieldHeight` (default 440): a taller field is a longer cut of the same pattern (X and the zones unchanged, Y to `fieldHeight`); below 440 the tint's gradient and the heat's glow stop at their bottom value, and the edge smoothing turns upwards at the plate's bottom line (Y 440) wherever it lies, so the default plate is bit for bit as before and a taller field's top band equals it. `DAMAST_VERSION` unchanged; the card asks the worker for `CARD_FIELD_HEIGHT`; the shader keeps the default field.

### Po polsku — co się zmienia dla gracza (spec 34 „Damast”)

- **Płytka damastu po każdej sesji.** Zakończona sesja dostaje własną płytkę stali damasceńskiej, wykutą z jej bitew: bitwy od lewej, nalot strefy według wyniku bitwy wobec Twojej średniej (ciepły wyżej, błękitny niżej), oczko za wygraną, drobniejszy wzór na wyższym tierze, wyższa fala przy większych obrażeniach. Płytka nie ocenia: każda stal jest ładna, różni się barwą nalotu.
- **Wynik bitwy:** 60% WN8 wobec Twojej średniej WN8 i 40% obrażeń wobec Twojej średniej na tym samym tierze, z ostatnich 100 bitew przed sesją (przy mniej niż 10 bitwach na tierze: średnia ze wszystkich tierów). Sam tier nie podnosi wyniku.
- **Jedna temperatura sesji w całej aplikacji:** średni wynik bitew wobec Twojej średniej, z granicą ±5% — ta sama na karcie Sesji, w Przeglądzie, w termogramie Historii i na płytce. Temperatura pojedynczej bitwy (ekran Bitwa, wiersze Historii) bez zmian; „zwykle N” na Sesji zostaje jako odniesienie obrażeń.
- **Najlepsza bitwa sesji to wszędzie ta z najwyższym wynikiem:** iskra pod płytką, znacznik „najlepsza” na kaflu, mapa w tle karty liczb, moment „Najlepsza bitwa”, koniec karty ostatniej sesji w Przeglądzie i obwódka wyniku na ekranie Bitwa wskazują tę samą bitwę i jej obrażenia (od 2 bitew i tylko wobec Twojej średniej).
- **Podsumowanie sesji** dalej wybiera bitwę po obrażeniach, ale nazywa ją „najwięcej obrażeń”, nie „najlepsza bitwa”.
- **Historia → Sesje:** płytki reagują na kliknięcie i pokazują pierścień fokusu przy klawiaturze, jak dawne karty sesji.
- **Sesja:** po zamknięciu sesji płytka wykuwa się raz, ok. 4 s (bitwy wlewają się jak rozżarzony metal, wykuwa się wzór, stal stygnie), nigdy w trakcie sesji i tylko z oknem aplikacji na pierwszym planie; potem stoi gotowa. Pod nią pasek bitew (pełna kropka to wygrana, tier, iskra przy najlepszej bitwie), WN8 sesji, obrażenia, wygrane, średni tier oraz „Zapisz kartę” i „Do historii”.
- **Historia → Sesje:** siatka płytek zakończonych sesji (także sprzed aktualizacji), z paskiem bitew, datą, liczbą bitew, temperaturą i WN8; żarzy się tylko rekordowa sesja. „Pokaż kolejne” wczytuje starsze sesje.
- **Karta 1200×630:** „Zapisz kartę” zapisuje PNG tam, gdzie wskażesz w oknie zapisu. Na karcie tylko liczby i etykiety, bez nicku i ID konta; nic nie jest wysyłane.
- **Ograniczony ruch:** płytka od razu gotowa, bez wykuwania. Na słabszym komputerze (bez sprzętowego WebGL2) płytka pojawia się gotowa, bez animacji.
- **„Jak to działa”:** nowe hasło „Damast”.

### In English — what changes for the player (spec 34 "Damast")

- One session temperature across the app: the average result of its battles against your own average (±5% as usual), the same on the Session card, in Overview, in the History thermogram and on the plate. The best battle of a session is its highest result everywhere (spark, tile, the card's map, the moment, Overview, the Battle screen); the session summary names the battle it picks by damage "najwięcej obrażeń" (summaries are Polish only).
- Every ended session gets its own Damascus steel plate forged from its battles: battles from the left, the zone's tint from the battle's result against your own average, one eye per win, finer layers on higher tiers, a higher wave with more damage. A direction, not a judgement.
- A battle's result: 60% WN8 against your own average WN8 and 40% damage against your own average on the same tier, from the last 100 battles before the session (all tiers below 10 battles on a tier); the tier alone never raises it.
- Session: the plate is forged once after the session ends (about 4 s, never during a session, only with the window in front), with the battle bar, session WN8, damage, wins, average tier, "Save card" and "To history". History → Sessions shows the plates of all ended sessions; only the record one glows.
- "Save card" writes a 1200×630 PNG where you choose; no nickname or account ID, nothing is sent. Reduced motion or no hardware WebGL2: the plate appears finished.

### Internal (E14)

- Backend, read only: `get_damast_session`, `get_damast_sessions` (pages of ended sessions): per battle tier, damage, the battle's own WN8 and the result; the player's WN8 and damage from the last 100 battles before the session (the trends' window) and the same battles' damage per tier with their count. No statistic changes.
- Plates of History are cached as JPEG in the app's data folder (`damast/<DAMAST_VERSION>/<key>.jpg`), keyed by the algorithm version and the session's data; a new version removes the old folder, "delete all data" removes the cache. `get_damast_tile` / `put_damast_tile` check the key, the version, the format and the size.
- The card is saved by `export_damast_card`: the backend opens the save dialog, so the window gets no new permission (capabilities unchanged); it writes only a whole 1200×630 PNG, stripped to its image chunks.
- `src/features/damast/`: `stats.ts`, `pattern.ts` (the mockup's reference algorithm, identical pixel for pixel without the edge smoothing, low-resolution reference images in the repository), `shader.glsl` (WebGL2, full resolution × devicePixelRatio, fwidth-smoothed layer edges), `worker.ts` (the same algorithm in a Web Worker: the fallback when WebGL2 is missing or runs in software, the History tiles and the card's plate).
- The Session screen also opens sessions older than the 30 recent ones (from their plates in History).
- Session temperature: `damastHeat` (`src/features/damast/stats.ts`) replaces `sessionHeat` from the damage comparison on Session, Overview and the thermogram (author's decision after the E14 checkpoint); the thresholds stay in `src/lib/ember.ts`. Spec 34 approved.
- Removed the commands no screen calls since History shows Damast plates: `get_recent_sessions_wn8` and `get_session_maps` (with their helpers, the `HistoricalSessionWn8Presentation` and `SessionMaps` types and bindings, the storage read `battles_for_sessions`, the `api.ts` functions, mocks and tests).
- Line endings: `.gitattributes` has `* text=auto eol=lf`; every text file is LF in the working tree too.
- `damastBestBattleId` (`stats.ts`): the session's best battle is the highest r, from 2 battles and only against an own average (as the backend's `MIN_BEST_BATTLES`); the backend's choice (`session_story::best_battle`, most damage) is unchanged and feeds only the summary's fact.
- Removed the old History session list styles (`.session-cards`, `.session-card`, `.session-temp`, `.session-collage`, `.collage-tile`, `.session-card-text`); the Damast plate cards joined the shared press, focus ring and reduced-motion rules instead.

### Po polsku — co się zmienia dla gracza (spec 33 „Żar”)

- **Temperatura wyników.** Jedna skala na całą aplikację, zawsze wobec Twojej własnej średniej, nigdy wobec innych graczy: żar — cieplej, stal — jak zwykle, błękit — chłodniej. „Jak zwykle” to mniej niż ±5%, kolor nasyca się do ±30%. Kierunek, nie ocena: bez czerwieni i bez słów oceniających.
- **Sesja:** karta liczb żarzy się albo chłodnieje według temperatury sesji (od E14: średni wynik bitew, jak na płytce Damastu), z dopiskiem „cieplej niż zwykle” / „jak zwykle” / „chłodniej niż zwykle”; przy „cieplej” 3–18 iskier. Nowa bitwa wjeżdża z jedną smugą, a liczby po doliczeniu rozgrzewają się i stygną.
- **Przegląd:** karta ostatniej sesji w tej samej temperaturze, na jej końcu najlepsza bitwa sesji.
- **Historia:** termogram ostatnich 30 sesji nad listą (oś od „30 sesji temu” do „ostatnia sesja”, ta sama temperatura sesji co na Sesji), pasek temperatury przy każdej bitwie (obrażenia wobec Twojej średniej na tym czołgu); nowy wiersz z jedną smugą.
- **Czołgi:** kropka temperatury przy czołgu (ostatnie 10 bitew wobec średniej ze 100), linia „Obrażenia w czasie” żarzy się nad linią Twojej średniej.
- **Bitwa:** wynik raz rozgrzewa się albo schładza wobec Twojej średniej na tym czołgu; obok „zwykle N”.
- **Cele:** paski od stali do żaru według postępu; cel ukończony na Twoich oczach rozbłyska.
- **Jeden gorący punkt na ekranie:** spokojnie oddycha tylko najważniejsze miejsce (najlepsza bitwa sesji, rekord w Historii, najlepsza mapa czołgu, cel najbliżej ukończenia). W nawigacji kropka żaru przy „Sesja”, gdy sesja trwa. Ustawienia celowo chłodne, „Zapisano.” z krótkim rozbłyskiem.
- **Mniej tekstu na ekranach, „Jak to działa” w Ustawieniach:** na ekranach zostają nazwy, liczby i jednostki; wyjaśnienia (które bitwy się liczą, Twoja średnia, WN8 i XVM, na tle graczy, podsumowania, temperatura, prywatność i aktualizacje) są w Ustawienia → O aplikacji → „Jak to działa”. Znak „?” przy liczbie otwiera właściwe hasło.
- **Nic w trakcie bitwy i ograniczony ruch:** ruch wynika tylko z nowych bitew (po bitwie); gdy okno jest w tle, nic się nie rusza. Przy ograniczonym ruchu w systemie bez animacji i iskier, zostają same kolory i stała obwódka.

### In English — what changes for the player (spec 33 "Żar")

- **Temperature of results:** one scale across the app, always against your own average, never against other players: ember warmer, steel as usual, blue cooler ("as usual" within ±5%, full at ±30%); a direction, not a judgement.
- Session card warms or cools by the session's damage against your average on the same tanks, with 3–18 sparks when warmer; Overview's last session card in the same temperature; History gets a thermogram of the last 30 sessions (axis from "30 sessions ago" to "latest session") and a temperature bar by every session and battle; Tanks a temperature dot per tank and a chart line that glows above your average; Battle heats or cools its result once against your average on that tank; goal bars run from steel to ember.
- One hot spot per screen breathes calmly; a new battle, row or completed goal gets one sweep; Settings stay cool.
- Less text on the screens: explanations moved to Settings → About → "How it works"; a "?" by a number opens its entry.
- Nothing moves during a battle or with reduced motion (colors and a still outline stay).

### Internal

- Tokens `--ember-hot`, `--ember-core`, `--ember-glow`, `--steel`, `--frost` and times `--ember-heat`, `--ember-sweep`, `--ember-breathe`, `--ember-flash`, only in `tokens.css`; the temperature function and thresholds in `src/lib/ember.ts`; only `opacity` and `transform` move, on layers of their own; the one loop besides the loading pulse is the breath of the hot spot.
- No number changes: the temperature reads comparisons the app already makes.
- New read-only command `get_vehicle_temperatures`: the tank list's temperature dots in one call (every tank with at least 10 battles, the last 10 and last 100 average damage from the same `vehicle_baseline` as the tank header) instead of one baseline request per tank.
- The exhaustive check of every battle summary variant has its own 20 s time limit (it ran 4.3-4.6 s in the full suite and twice went over the default 5 s under load).

## 1.0.0-rc.2

Bezpieczeństwo: aktualizacja zip. Druga wersja kandydata na 1.0 („Afterbattle 1.0 RC 2”), bez zmian w tym, co widzi gracz; zegar do 1.0.0 biegnie dalej od rc.1. Instalator bez podpisu Authenticode (pre-release). / Security: zip update. Second build of the 1.0 release candidate ("Afterbattle 1.0 RC 2"), nothing changes for the player; the clock to 1.0.0 keeps running from rc.1. Installer without an Authenticode signature (pre-release).

### Internal

- Security: the updater no longer pulls `zip` 4.6.1 (RUSTSEC-2026-0367, -0368, -0369, -0429, -0545, -0548). `tauri-plugin-updater` 2.12.0, the latest 2.x, keeps TLS and the system proxy without its `zip` feature, which only unpacks zipped Windows updates to disk; our updates are the signed NSIS installer itself. Our own package reader uses `zip` 9.7.0 (was 9.5.0) and reads entries into memory. A test keeps every locked `zip` at 9.0.5 or newer; `cargo audit`: 0 vulnerabilities.
- Clippy clean on CI's Rust 1.89.0 (a constant `is_empty()` in a test) and on stable 1.100 (`as_chunks`, `?`); MSRV stays 1.89.
- The update public key was rotated before the first release (key id `112017D205DB8B09`); the old key never signed a release.
- The public snapshot check for names of excluded files also runs in `pnpm test`, over the tracked files the snapshot keeps.

## 1.0.0-rc.1

Kandydat na wersję 1.0 („Afterbattle 1.0 RC”): Przegląd jako pierwszy ekran, porównanie z graczami z Twoich bitew na ekranie Czołg, aktualizacje za zgodą i ostatnie szlify interfejsu. Instalator bez podpisu Authenticode (pre-release). / Release candidate for 1.0 ("Afterbattle 1.0 RC"): Overview as the first screen, a comparison with the players of your battles on the Tank screen, updates with consent, and the last interface polish. Installer without an Authenticode signature (pre-release).

### Po polsku — co się zmienia dla gracza

- **Przegląd.** Nowy pierwszy ekran: ostatnia sesja na całą szerokość z mapą najlepszej bitwy w tle, średnimi obrażeniami, wygranymi, WN8 sesji i pierwszym zdaniem podsumowania; trendy z ostatnich 100 bitew z małymi wykresami (obrażenia, WN8, wygrane — tylko kontekst); cele tygodnia; najlepsze czołgi i Twoja pozycja na tle graczy. Bez trwającej sesji aplikacja startuje na Przeglądzie, w trakcie sesji na Sesji.
- **Na tle graczy z Twoich bitew (ekran Czołg).** Dla tieru i klasy wybranego czołgu: rozkład wyników innych graczy z Twoich bitew (środkowa połowa, mediana, 90%) i Twoja mediana jako percentyl, dla obrażeń, asysty, wykryć, zniszczeń, zablokowanych i czasu życia; celność tylko jako tło. Liczone na tym komputerze z zapisanych składów, bez Ciebie i Twojego plutonu; wartości od 200 wyników, Twoja mediana od 10 bitew.
- **Najlepsze czołgi.** Na Przeglądzie trzy czołgi o najwyższym percentylu mediany obrażeń w swojej grupie tier × klasa (od 10 bitew), np. „88. w ciężkich X”, i najczęściej grane w jednej linii.
- **Aktualizacje za zgodą.** Przy pierwszym uruchomieniu (i raz po aktualizacji z bety) pytanie „Sprawdzać aktualizacje przy starcie?”. Po „tak” aplikacja raz przy starcie pyta GitHuba o numer najnowszej wersji i pokazuje „Dostępna wersja X” z notatkami; instaluje dopiero po kliknięciu „Zainstaluj i uruchom ponownie”, tylko z podpisem autora. Przełącznik w Ustawieniach → Prywatność i dane; adres strony wydań w „O aplikacji”. Wydania oznaczone jako pre-release (jak to RC) nie są proponowane automatycznie.
- **Szybsza reakcja na kliknięcie:** przyciski, kafelki i wiersze reagują na wciśnięcie od razu (wcześniej po ok. 60–100 ms); ekrany wchodzą krótszym przenikaniem z przesunięciem 8 px; szkielet ładowania pojawia się tylko, gdy dane idą dłużej niż 0,3 s; stopka nie przeskakuje przy wczytaniu ekranu.
- **Krótsze podsumowania:** karta podsumowania sesji, bitwy i tygodnia pokazuje najpierw pierwsze zdanie; reszta po kliknięciu „Pokaż więcej (N)”. Wybór jest zapamiętany dla wszystkich ekranów.
- **Nowy układ Ustawień:** grupy Gra, Ty, Dane, Prywatność i dane, O aplikacji z listą odnośników po lewej; przy każdej opcji jedno zdanie, co robi. Język, forma zwracania się i limit bezczynności zapisują się od razu (komunikat „Zapisano.”), bez przycisku „Zapisz”. Pobieranie WN8 z XVM to przełącznik.
- **Puste ekrany mówią, co zrobić:** Sesja, Czołgi i Historia mają jedno zdanie z następnym krokiem; pusta Historia ma przycisk „Odczytaj wszystkie powtórki”. Odstępy na wszystkich ekranach wyrównane do siatki 4 px.

### In English — what changes for the player

- **Overview.** A new first screen: the last session on the whole width with the best battle's map, average damage, wins, session WN8 and the first summary sentence; trends of the last 100 battles with small charts; the week's goals; the best tanks and your position among the players. Without a running session the app starts on Overview, during a session on Session.
- **Against the players in your battles (Tank screen).** For the selected tank's tier and class: the distribution of the other players in your battles (middle half, median, 90%) and your median as a percentile, for damage, assist, spotting, kills, blocked damage and lifetime; accuracy as background only. Counted on this computer from the stored rosters, without you and your platoon; values from 200 results, your median from 10 battles.
- **Best tanks.** On Overview, the three tanks with the highest percentile of median damage in their tier × class group (from 10 battles), and the most played in one line.
- **Updates with consent.** The first start (and once after updating from a beta) asks whether to check for updates at start. With a yes the app asks GitHub once per start for the newest version number and shows "Version X is available" with notes; it installs only after a click, and only with the author's signature. A switch in Settings → Privacy and data; the releases page address in About. Releases marked as pre-release (like this RC) are not offered automatically.
- **Snappier response to clicks:** buttons, tiles and rows react to a press at once (before: after about 60–100 ms); screens enter with a shorter fade and an 8 px rise; a loading skeleton shows only when data takes longer than 0.3 s; the footer no longer jumps while a screen loads.
- **Shorter summaries:** the session, battle and week summary cards show the first sentence; the rest opens with "Pokaż więcej (N)" (Show more). The choice is remembered for every screen.
- **New Settings layout:** the groups Game, You, Data, Privacy and data, About, with a list of links on the left; one sentence on what each option does. Language, address form and the inactivity limit save at once ("Saved."), without a Save button. WN8 from XVM is a switch.
- **Empty screens say what to do:** Session, Tanks and History have one sentence with the next step; the empty History has "Odczytaj wszystkie powtórki" (read all battle files). Spacing on every screen follows the 4 px grid.

### Internal

- A-1 reference tables (`get_reference_tables`): percentiles per tier × class from the stored rosters at read time, no derived values stored, no row data or identifiers in the answer; the player's own tanks with their damage percentile for the Overview. Mutations of `baseline.rs` window and reference functions: 96.2%.
- Updates: `tauri-plugin-updater` 2, all calls from Rust behind the consent gate (no updater or process permission in the window); the author's minisign public key in `tauri.conf.json`; `scripts/release.ps1` signs the update artifacts and writes `latest.json` only with `TAURI_SIGNING_PRIVATE_KEY` set, otherwise it refuses. PRIVACY (EN/PL) and THREAT_MODEL describe the new connection.
- A 1.0.0-beta.4 database opens in the RC unchanged (schema 10, no migration).
- Motion times and curves only from tokens (`tokens.css`), guarded by a test over CSS and TSX; `tools/screens/timing.mjs` measures the spec 31 §2 table (press, screen change, CLS) in a real browser.
- `tools/screens/recap.mjs` captures the summary cards closed and open and checks that opening moves nothing above the card.
- `tools/screens/compare.mjs` shoots every screen of any checkout at 1280 and 1920 px (before and after a change); Settings options are covered by characterization tests written before the new layout.
- `tools/screens/review.mjs` audits the rendered screens (text contrast, focus rings, Tab reach and order, spacing grid); a test keeps spacing on the 4 px grid and radii on tokens.
- The public snapshot tests that start PowerShell have an explicit 30 s timeout, because a cold start of pwsh on the CI runner exceeded the default 5 s.

## 1.0.0-beta.4

Czwarta publiczna beta: podsumowania sesji, bitwy i tygodnia prostą polszczyzną, składane z Twoich liczb według stałych reguł (bez modelu AI), i ustawienie formy zwracania się. Instalator bez podpisu (pre-release). / Fourth public beta: plain-Polish summaries of the session, battle and week, put together from your numbers by fixed rules (no AI model), and an address setting. Unsigned installer (pre-release).

### Po polsku — co się zmienia dla gracza

- **Podsumowanie sesji.** Pod liczbami sesji karta z 3–5 zdaniami: liczba bitew i wygrane wobec Twoich ostatnich 100 bitew, obrażenia wobec Twojej średniej na tych czołgach, najlepsza bitwa z mapą, WN8 wobec 30 dni przed sesją (z danymi XVM), przetrwanie (gdy różni się o 5 punktów lub więcej) i najczęściej grany czołg.
- **Podsumowanie bitwy.** Na ekranie policzonej bitwy: wynik z mapą, czołgiem i przetrwaniem, obrażenia wobec Twojej średniej na tym czołgu, a potem do trzech kolejnych faktów (zniszczone pojazdy z miejscem w drużynie, obrażenia sojuszników dzięki Twojemu wykrywaniu i zrywaniu gąsienic, pancerz, wykrycia, udział w obrażeniach drużyny, strzały) według stałych progów.
- **Podsumowanie tygodnia.** Na ekranie Celów, pod nagłówkiem tygodnia: liczba bitew i wygrane (tylko kontekst, nigdy cel), wskaźniki, które odbiegają od zwykłego poziomu o 5 punktów lub więcej, stan celów tygodnia, poprzedni tydzień i wyzwania na 5 bitew. Przy mniej niż 15 bitwach jedno zdanie: za mało bitew w tym tygodniu.
- **Odnośniki do liczb.** Każde zdanie kończy się odnośnikiem (F1, F2, …). Najechanie albo fokus podświetla tę liczbę na ekranie; gdy liczby nie ma na ekranie, podpowiedź mówi, czego dotyczy zdanie.
- **Bez oceniania i bez AI.** Teksty nie oceniają gry („dobrze”, „słabo”), nie podają przyczyn i nie mówią o „wpływie”. Powstają od razu z gotowych fraz, w kilku wariantach, żeby kolejne sesje nie brzmiały tak samo; ta sama sesja zawsze ma ten sam tekst. Nic nie jest zapisywane ani wysyłane.
- **Jak się do Ciebie zwracać.** Przy pierwszym uruchomieniu pytanie: on, ona albo bez formy; zmienisz to w Ustawieniach. Forma męska („zadałeś”), żeńska („zadałaś”) albo neutralna, bez czasownika („Wygrana na mapie …, czołg przetrwał do końca.”, „Coraz lepiej z każdą bitwą”) — domyślna, dopóki nie wybierzesz. Obejmuje podsumowania i dotychczasowe teksty w 2. osobie.
- **Liczby w zdaniach.** Jeden fakt w zdaniu. Zdanie z porównaniem ma zawsze ten sam układ: wartość, różnica, odniesienie w nawiasie („Średnio 3 414 obrażeń, o 13% więcej niż zwykle na tych czołgach (3 021).”, „Wygrałeś 7 z 12 bitew, czyli 58%, o 7 pkt proc. więcej niż w ostatnich 100 bitwach (51%).”). Zero: „0 obrażeń; zwykle na tym czołgu 2 900.”, „Czołg nie przetrwał do końca żadnej bitwy sesji; zwykle 38%.”. Podsumowanie bitwy zaczyna się od wyniku („Przegrana na Test Valley, czołg Synth 44 M zniszczony.”). Najczęściej grany czołg pojawia się tylko, gdy ma ponad połowę bitew sesji („Cała sesja na czołgu X.” przy wszystkich).
- **Tylko po polsku.** W wersji angielskiej karty podsumowań są ukryte.

### In English — what changes for the player

- **Summaries in Polish.** The Session, Battle and Goals screens show a short summary card in plain Polish: 3–5 sentences (one sentence for a week under 15 battles), each with a reference (F1, F2, …) that highlights its number on the screen. The text is built from your numbers by fixed rules and ready phrases — no AI model, no network, nothing stored. The cards are hidden in the English version.
- **Address setting.** The first run asks how the Polish texts should address you (he, she or no form); Settings keep the same choice. The neutral form, the default until you answer, uses no verb ("Wygrana na …, czołg przetrwał do końca."). It also covers the existing second-person texts.
- **Numbers in sentences.** One fact per sentence; every comparison reads value, difference, reference in brackets, with one name per reference; a zero reads "<zero>; zwykle <reference>"; the battle summary opens with the result; the most played tank appears only above half of the session's battles.

### Summaries (technical)

- `src-tauri/src/recap.rs`: the facts of each summary (spec 30 §4) with the selection rules and thresholds as constants; `get_recap(kind, id)` returns facts only (typed with ts-rs), computed on request like the weekly report. Kept facts are numbered in text order; the seed is FNV-1a of the session id, the battle's arena id or the week's start.
- `src/lib/recap/`: Polish phrases with 2–4 variants, numeral agreement from `Intl.PluralRules`, numbers from `format.ts`, the verb form from a stem (`-łeś`, `-łaś`; the neutral form skips variants with a verb, no impersonal `-no`/`-to`), deterministic variant choice without two sentences starting with the same word.
- Invariant tests (spec 30 §7) on 100 sessions, 200 battles and 50 weeks of synthetic data, every variant in all three forms: every number from a cited fact, directions with their sign, no contradiction with text facts, every word in the SJP.PL list or a game term (`WN8`, `XP`), no repeated or dropped fact, no judging words, 3–5 sentences of at most 25 words.
- Word list `src/lib/recap/words.pl.txt` (234 forms) from SJP.PL "odmiany słów" 2026-11-01 under CC BY 4.0 (NOTICE); `scripts/check-recap-words.py` checks it against a local `odm.txt` (SHA-256 of the edition), CI never downloads it.
- No new dependency, permission or network access.

### Internal (since 1.0.0-beta.3)

- **Internal:** spec 30 approved with the author's decisions of 2026-11-16; spec 20 §11.6 lists the tank lifetime field for the next schema change.
- **Internal:** mutation rule of 2026-11-16 (spec 20 §6.3): mutations only for decision logic with a function filter, threshold 85%, once before a release, in the background; phrases and variants are covered by the invariant tests.
- **Internal:** research notes of the local AI summaries study, iterations 3 and 4 (facts as ready phrases, fact selection rules, a dictionary check, an impersonal style, a template baseline); they stay in the private repository.
- **Internal:** spec 28 (local AI summaries) records the author's decision to postpone the language model, with the numbers behind it, and two checker rules for a possible return: a Polish dictionary (SJP.PL) and rejecting sentences that contradict a text fact.

## 1.0.0-beta.3

Trzecia publiczna beta: poprawka zgłoszenia testerów z 2026-11-16 (przy świeżej instalacji aplikacja nie znajdowała folderu gry), instalator bez podpisu (pre-release). / Third public beta: a fix for the testers' report of 2026-11-16 (on a fresh install the app did not find the game folder), unsigned installer (pre-release).

### Po polsku — co się zmienia dla gracza

- **Gra na dowolnym dysku.** „Znajdź grę” szuka World of Tanks we wpisach instalacji w rejestrze Windows, w typowych folderach na wszystkich dyskach stałych (`Games\World_of_Tanks_EU`, `_NA`, `_ASIA`, `World_of_Tanks`) i w bibliotekach Steam. Wcześniej sprawdzało tylko cztery ścieżki na dysku C:. Wykrywanie trwa najwyżej kilka sekund i nie przeszukuje całych dysków.
- **Ręczny wybór folderu.** Nowy przycisk „Wskaż folder gry” w Ustawieniach, obok „Znajdź grę”, otwiera systemowe okno wyboru folderu. Można wskazać folder gry albo folder z nagraniami bitew (`replays`) w nim — aplikacja sama przejdzie do folderu gry.
- **Pierwsze uruchomienie.** Bez wybranej gry Sesja od razu pokazuje „Wskaż folder gry” z przyciskami „Znajdź grę” i „Wskaż ręcznie”, zamiast odsyłać do Ustawień.
- **Konkretne komunikaty.** Przy złym folderze aplikacja mówi, czego brakuje: pliku WorldOfTanks.exe, folderu z nagraniami bitew (replays), samych nagrań (z podpowiedzią: w grze Ustawienia → Ogólne → Nagrywaj bitwy) albo uprawnień do odczytu. Gdy wykrywanie nic nie znajdzie, mówi to i proponuje wybór ręczny.

### In English — what changes for the player

- **The game on any drive.** "Find the game" looks for World of Tanks in the install entries of the Windows registry, in the usual folders on every fixed drive (`Games\World_of_Tanks_EU`, `_NA`, `_ASIA`, `World_of_Tanks`) and in Steam libraries. Before, it checked only four paths on drive C:. Detection takes a few seconds at most and never searches whole drives.
- **Choosing the folder by hand.** A new "Choose the game folder" button in Settings, next to "Find the game", opens the system folder picker. You can choose the game folder or the folder with battle recordings (`replays`) inside it — the app moves to the game folder by itself.
- **First start.** Without a chosen game, Session shows "Choose the game folder" with "Find the game" and "Choose manually" right away instead of pointing to Settings.
- **Specific messages.** For a wrong folder the app says what is missing: the WorldOfTanks.exe file, the battle recordings folder (replays), the recordings themselves (with a hint: in the game, Settings → General → Record battles) or the permission to read it. When detection finds nothing, it says so and offers the manual choice.

### Hotfix — game folder (technical)

- `src-tauri/src/game_folder.rs`: detection is a function of its sources (registry install locations, fixed drives, Steam roots from the registry) tested on temporary folders; it probes the uninstall entries (HKLM, HKLM WOW6432Node, HKCU) whose `InstallLocation` has `WorldOfTanks.exe`, the usual folders on every fixed drive, `steamapps\common\World of Tanks` in every Steam library (`libraryfolders.vdf`), returns canonical folders without duplicates and stops at a 4 s limit; no recursive scan, no network or removable drives.
- Validation of a folder (`validate_root`) gives four new error codes with Polish and English texts: `game_executable_missing`, `replays_folder_missing`, `replays_folder_empty` (only when choosing a folder), `game_folder_unreadable`. A chosen `replays` folder becomes its parent; a chosen `WorldOfTanks.exe` (also in `win64`/`win32`) its game folder.
- `tauri-plugin-dialog` 2.7.3 (official, the newest for Rust 1.89) and `@tauri-apps/plugin-dialog` ~2.7.3; the window capability gains `dialog:allow-open` only. Windows-only runtime crates for detection: `winreg` 0.55 and `windows-sys` 0.61 (both already in `Cargo.lock`).

### Internal (since 1.0.0-beta.2)

- **Internal:** the public snapshot script excludes one more folder (research trial code that never reaches the integration branch) and searches a one-segment excluded folder in public files as a path prefix instead of a bare word; tests cover both cases.
- **Internal:** research notes of the first discovery-sprint run (local AI summaries, reference tables, replay stream review); they stay in the private repository.
- **Internal:** spec 28 (local AI summaries, not in the app yet) records the author's decisions: model levels and VRAM thresholds, explicit choice of the discrete GPU, self-published Q4_K_M files, citation repair only when a number fits exactly one fact.
- **Internal:** spec 20 §11.1 lists reference tables per tier and class (a percentile comparison with the players of the author's own battles, computed locally, nothing sent) as a feature candidate; a mutation run of the reference-average module is the condition before it enters the app.

## 1.0.0-beta.2

Druga publiczna beta, instalator bez podpisu (pre-release). Wewnętrznie etap E9, spec 29. / Second public beta with an unsigned installer (pre-release). Internally stage E9, spec 29.

### Po polsku — co się zmienia dla gracza

- **Odświeżanie na żywo.** Nowa bitwa pojawia się sama na Sesji, w Historii, Czołgach i Celach, bez wychodzenia z ekranu; pasek „Odczyt powtórek” rośnie sam. Odświeżenie nie miga, nie gubi wybranego czołgu, filtrów ani doczytanych wierszy.
- **Poprawione animacje Czołgów i Historii.** Wybór czołgu nie miga już prawą stroną; łagodne wejście wierszy w Historii sięga do dołu okna także w dniu z jedną bitwą.
- **Nowe logo.** Litera A z rozgrzaną poprzeczką w ikonie aplikacji (pasek zadań, zasobnik, Alt+Tab, menu Start), w pasku nawigacji i w pasku tytułu; paleta granat–stal–żar.
- **Ekran ładowania.** Tylko gdy start naprawdę trwa: kontur znaku rozżarza się od podstawy razem z prawdziwym postępem. Zwykły start — od razu aplikacja.
- **Animacje nowych bitew i liczb.** Nowa bitwa wjeżdża na pasek Sesji i na górę Historii, liczby sesji liczą od starej do nowej wartości z krótkim kolorem kierunku (ciepły w górę, chłodny w dół). Wejście na ekran niczego nie porusza.
- **Pasek przewijania** w kolorach Afterbattle: cienki, jaśniejszy po najechaniu, pomarańczowy przy przeciąganiu.
- Wszystko to bez ruchu przy włączonym w Windows ograniczeniu animacji.

### In English — what changes for the player

- **Live refresh.** A new battle shows up by itself on Session, History, Tanks and Goals without leaving the screen; the "Reading battle files" bar moves by itself. A refresh never flashes and keeps the chosen tank, filters and loaded rows.
- **Fixed motion on Tanks and History.** Choosing a tank no longer flashes the right-hand side; the soft entrance of History rows reaches the bottom of the window also on a day with a single battle.
- **New logo.** An A with a glowing bar in the app icon (taskbar, tray, Alt+Tab, Start menu), the navigation rail and the title bar; a navy, steel and ember palette.
- **Loading screen.** Only when the start really takes time: the outline of the mark glows up from the base with the real progress. A normal start shows the app at once.
- **Motion of new battles and numbers.** A new battle slides onto the Session strip and onto the top of History; session numbers count from the old to the new value with a short tint of the direction (warm up, cool down). Entering a screen moves nothing.
- **Scrollbar** in the Afterbattle colors: thin, brighter on hover, orange while dragging.
- All of it without motion when Windows' reduce-animations setting is on.

### E9 stage 0 — Tanks and History motion in the installed app (spec 29 §1)

- Tanks: choosing another tank keeps the right-hand panel on screen; the old data stays until the new tank's data arrives, with no loading flash and no second entrance.
- History: the entrance wave reaches the bottom of the window also when the newest day has a single battle (a day header between the first rows no longer shortens it); measured after the fonts and the first frame.
- Map pictures that arrive after a tile is drawn fade in.

### E9 stage 1 — live refresh (spec 29 §2)

- The window now receives the backend's events (it was not allowed to listen, so they never arrived): a new battle shows up on Session, History, Tanks and Goals without leaving the screen, and the import progress bar moves by itself.
- A refresh keeps what is on screen until the new data is in: no loading flash, the chosen tank and filters stay, rows loaded with "Show more" stay, nothing scrolls or enters again.

### E9 stage 2 — brand (spec 29 §3, §4, §7)

- New Afterbattle mark: an A outline with a rising bar, in the app icon (taskbar, tray, Alt+Tab, Start), the navigation rail, the title bar and the README.
- The brand palette as tokens (navy, steel, ember; a cool blue for falling numbers); the title bar on the brand surface.
- A thin scrollbar in the brand colors everywhere, brighter on hover and orange while dragging.

### E9 stage 3 — loading screen (spec 29 §5)

- When the start really takes time (a slow cold start, or the first reading of your replays into empty data), the outline of the mark glows up from the base with the real progress, then fades. A normal start shows the app at once.

### E9 stage 4 — motion of a new battle (spec 29 §6)

- A battle that arrives while Session is open slides onto the strip; the session's numbers count from the old to the new value with a short warm (up) or cool (down) tint. Entering the screen moves nothing.
- A battle that arrives while History is open enters at the top and the list glides down; a scrolled list keeps its place.

## 1.0.0-beta.1

Pierwsze publiczne wydanie — beta, instalator bez podpisu. Wewnętrznie ta wersja to „v2” (etapy E0–E8 niżej). / First public release — a beta with an unsigned installer. Internally this version is "v2" (stages E0–E8 below).

### Po polsku — co się zmienia dla gracza

- **Nowy wygląd.** Ekrany Sesja, Czołgi, Cele, Historia, Bitwa i Ustawienia na grafikach map z Twojej gry, z własnym paskiem tytułu okna. Na dużych monitorach mapy są ostre: aplikacja bierze ekrany ładowania z gry i dopasowuje je do miejsca, w którym je pokazuje. Nazwy czołgów są takie jak w grze.
- **Sesja opowiada, jak poszło.** Jedno zdanie na górze („Mocna sesja: obrażenia o 18% wyżej niż zwykle”), bitwa po bitwie z najlepszą wyróżnioną i najciekawsze momenty sesji.
- **Cele na tydzień.** Dwa–trzy cele wyliczone z Twoich czterech poprzednich tygodni (przetrwanie, obrażenia z asystą na ulubionym czołgu, XP), postęp na bieżąco i ocena poprzedniego tygodnia. Procent wygranych nigdy nie jest celem.
- **Liczą się tylko bitwy losowe** z pełnym wynikiem; trening, turnieje i wydarzenia są zapisane, ale nie psują statystyk. Asysta to wykrycie + gąsienice, XP bez premium.
- **Nic nie ginie.** Cała historia powtórek wczytuje się w tle, bez limitu 500 plików i 90 dni. Przed każdą zmianą bazy powstaje kopia; uszkodzona baza jest odsuwana na bok i odtwarzana z powtórek.
- **Prywatność.** Aplikacja czyta tylko powtórki i pliki gry, nic nie wysyła; jedynym połączeniem są dane WN8 z XVM, i to dopiero po włączeniu. Usunięto Tomato.gg, klucz Wargaming i czytanie `python.log`.
- **Spokojniejsza praca.** Długie operacje nie blokują okna, odczyt powtórek można zatrzymać, a ruch na ekranie wyłącza ustawienie „ogranicz ruch” w Windows.

### In English — what changes for the player

- **New look.** Session, Tanks, Goals, History, Battle and Settings screens on map pictures from your own game, with the window's own title bar. On large monitors maps are sharp: the app uses the game's loading screens and fits them to where they are shown. Tank names are the game's own.
- **The session tells you how it went.** One sentence at the top ("Strong session: damage 18% above usual"), battle by battle with the best one framed, and the session's notable moments.
- **Goals for the week.** Two or three goals worked out from your four previous weeks (survival, damage with assist on your favourite tank, XP), live progress and a verdict on last week. Win rate is never a goal.
- **Only random battles count**, with full results; training, tournaments and events are stored but never skew your statistics. Assist is spotting + tracking, XP is without premium.
- **Nothing gets lost.** Your whole replay history is read in the background, without the 500-file and 90-day limits. Every database change makes a backup first; a damaged database is moved aside and rebuilt from replays.
- **Privacy.** The app only reads replays and game files and sends nothing; the one connection is the XVM WN8 data, and only after you turn it on. Tomato.gg, the Wargaming key and reading `python.log` are gone.
- **Smoother.** Long operations never freeze the window, reading replays can be stopped, and on-screen motion follows the Windows "reduce motion" setting.

### v2 stage public-docs — self-contained public documents

- Public documents and code comments no longer refer to files kept out of the public repository; the snapshot script stops when one does.
- The public snapshot is committed with the GitHub noreply address of the logged-in account, set only in that repository.

### v2 stage public-prep — public repository

- The public repository is the private tree minus whole excluded files (`scripts/make-public-snapshot.ps1`), scanned for secrets, personal data and game files before every commit; `docs/PUBLIC_RELEASE_REVIEW.md` lists what is left out and why.
- `NOTICE` with the font licenses next to Apache-2.0; README says the project is not affiliated with Wargaming.
- Test data: synthetic arena id and replay file names. CI keeps the unsigned installer and `SHA256SUMS.txt` as a build artifact.

### v2 stage E8-ui-fix — calmer motion

- Tanks: the screen no longer slides in over its loading state; map tiles, their bars and the chart enter once, after the data, at the History tempo; choosing another tank shows it still.
- History: the entrance wave covers all rows visible at first display (up to 20), not just the first 10.

### v2 stage E8 — release

- The version has one source, `src-tauri/Cargo.toml`: Tauri reads it there, the window gets it at build time, and a test keeps `package.json` equal. The first public release is `1.0.0-beta.1`; the title bar and window title read "Afterbattle beta 1.0"; the channel is "Public beta".
- `scripts/release.ps1` builds the installer from a clean tree and writes `SHA256SUMS.txt`; README explains the SmartScreen warning and checking the file with `Get-FileHash`.
- CI: actions pinned to commit SHAs, separate test, audit (`cargo audit`, `pnpm audit --prod`) and installer build jobs; Dependabot also updates the actions (in the private repository only).
- The alpha's manual data cleanup left the test suite (archived outside the public repository, not built).
- Documents match 2.0: README, privacy notice (EN/PL), SECURITY, THREAT_MODEL, KNOWN_ISSUES and `docs/RELEASE_CHECKLIST.md` (replaces the alpha checklist).

### v2.0 stage E5-maps-hd — sharp map pictures, own title bar

- Map pictures are sharp on large screens: headers, moment cards and history rows use the game's loading screens (2560 × 1600), decoded and scaled down in the app to the exact size shown. A picture is never stretched more than 1.25×; when the game has only a small picture, it sits on the right over a blurred copy of itself.
- Fixed pictures being scaled down and then stretched again in tall tiles.
- The window has its own title bar in the app's style: drag anywhere on it, double-click to maximize or restore, minimize, maximize/restore and close (to the tray, as before). The Windows 11 snap layouts flyout is not available.

### v2.0 stage E7 — weekly report

- The Goals screen opens with "Goals for this week": up to three goals set from your four previous weeks (survive your median share plus 5 points, damage with assist on your most played tank plus 10%, XP plus 10%), each with where it comes from and a progress bar. Win rate is never a goal; it appears only as context.
- "This week against the previous four": damage with assist, survival and XP against your own average on the same tanks, with the range of the four weeks before; WN8 with XVM data. Fewer than 15 battles in the week: "too few battles for a trend".
- Last week's goals judged in one line, and the 5-battle challenges finished this week. Weeks are ISO weeks (Monday to Sunday) in local time; when a clock change skips Monday midnight, the week starts at its first valid hour. New command `get_weekly_report`; nothing new is stored.

### v2.0 stage E5-flare-fix2 — sticky navigation, calmer History

- The navigation rail stays in the window on desktop: Settings is always visible at its bottom on every screen, however long; the rail scrolls on its own only when the window is lower than its content. In a narrow window the rail sits above the content and does not stick.
- History motion: the whole screen no longer slides in; only the first 10 rows of the first visit enter, softly (320 ms, 6 px, staggered within about 400 ms). Rows below, rows loaded later, a filter change, switching Battles/Sessions and coming back from a battle show no motion.

### v2.0 stage E5-flare-fix — damage trend numbers match the strip

- The "damage trend" session moment shows the damage of the first and the last battle of the session when every battle had more (less) damage than the one before, the same numbers as the first and the last tile of the strip. Otherwise it keeps the averages of the first and the last third and says so next to the numbers ("Average of the first 3 battles → of the last 3").

### v2.0 stage E5-flare — map-led direction C, Big Shoulders

- Map pictures from the game files carry the screens: the Session and Battle headers sit on a map, battles are tiles with their map, History rows have a map strip. Pictures come from `map/stats` (500×235) with the square `map/` pictures as a fallback, load only when visible and are scaled to the tile before the window keeps them; without game files every tile and header has a gradient placeholder. Loading screens (DDS) are not read.
- Session: a headline sentence from fixed rules (strong, calm, tough or neutral session, same damage reference as the hero numbers), the session numbers on the best battle's map, a "battle by battle" strip (losses dimmed and named, the best battle framed) and session moments (damage trend, the tank to improve, the best battle). New command `get_session_story`.
- Tank: compact header with three numbers against the player's average and a grid of the player's maps on that tank (4+ battles, two best and the weakest named); the chart and the battle table stay.
- Battle: a big header on the map with the damage as the main number, "Your battle" next to the teams and a "You on <map>" card with all the player's battles on that map and a link to History filtered by it. New command `get_map_record`.
- History: day headers ("Today", "Yesterday", a date), survival in words, losses dimmed and named; sessions as cards with a collage of their maps. New command `get_session_maps`. Goals: a tank icon at goal titles.
- Big Shoulders (SIL OFL 1.1, local woff2) replaces Barlow Semi Condensed for numbers and headings; Inter stays for text.
- Motion explains changes only: motion tokens, hover and press feedback, a sliding segmented-control highlight, a focus ring that fades in, a light screen entry, a one-time cascade of tiles and drawing of bars, a count-up of the main number only when a new battle arrives in the running session. Only transform and opacity move, nothing loops, `prefers-reduced-motion` turns movement off.

### v2.0 stage E5-ui — UI corrections after the author's manual test

- Wide screens: up to 1440 px the layout is one column as before; above it the content grows to about 1840 px, centred next to the navigation, with two columns on Session (hero card and insights | battles), Battle (result and statistics | team comparison) and Tank (cards and chart | maps and battles, side by side from 1920 px), and extra History columns (destroyed, survival). Spacing and size tokens are unchanged.
- Tank names: the game's own names are read on demand from its translation files (`res/text/lc_messages/<nation>_vehicles.mo`, keys from `list.xml`) and kept only in memory, in the window language or English (a file without a declared language is the game client's own language and serves both); the UK reads `gb_vehicles.mo`; without them the stored code is shown readable ("Vz 60S Dravec" instead of "czech-Cz21_Vz_60S_Dravec"). Lists show the short name, the Tank header and tooltips the full one; names never wrap. New command `get_vehicle_names`; names are never stored in the database or in an export.
- Attempts and conversion: a card with a three-step funnel (shots → hits → penetrations) with large numbers, captions and transition rates; team and explosion hits on one secondary line; the range is a segmented control (radio group with arrow keys); one "How we count this" dialog lists the skipped battles per indicator instead of five expandable sections.
- Battle pace: one summary line ("2 of 9 battles had a one-sided course") and a small split bar with the name and count of every part in words.
- Session insights fix: a session far below the average on the same tanks was described as "close to your average" when no tank had 3 battles in the session. The hero card and the insights now use one damage reference; when confidence is too low the insights say so.
- Battle screen: the header sits on the map image (placeholder without game files), full page width.
- Session hero card no longer stretches to the cards next to it and shows this session's battles against the average.
- Tank screen: no repeated tank column in its battle table; the chart has a value axis and the player's average as a dashed line; the header names the last battle ("last yesterday").
- Clickable rows: no text selection, pointer cursor, visible keyboard focus. History: the tank filter says when its list failed to load instead of staying empty.

### v2.0 — rebuild gate counts full battles only

- The check before the one-time v10 rebuild ("more than 5% of battles without a replay file") now looks at full battles only. Incomplete battle records from early alpha versions never counted towards statistics; they no longer block the rebuild and stay only in the `.bak` copy. The 5% limit is unchanged.
- Sessions that have no battle after the rebuild are not carried over to the new database (they stay in the `.bak` copy). Sessions with battles, challenges and their history are kept as before.
- The rebuild report in Settings and in the diagnostic report shows separately: full battles without a replay file, skipped incomplete records and skipped empty sessions.

### v2.0 stage E5-fix — corrections after E5

- The Tank screen header shows the vehicle tier: "Medium tank, tier X, 214 battles". The tier comes from the newest battle of that vehicle that has one stored (`tier` in the vehicle summary of `get_vehicle_history_overview` and `get_vehicle_history_report`); when it is unknown the header reads "Medium tank, 214 battles".
- Tests only: the reader of images from the game folder went through a complete mutation run, with new tests for the key pattern, cache replacement and limits, the package filter and the index limit; every screen now has a test for each of its loading, empty, error, no-XVM and too-few-battles states.

### v2.0 stage E5 — UI redesign (with the former E6)

- New interface following the approved mockup: a vertical navigation with Session, Tanks, Goals, History, Maps (greyed out in the private build, hidden in the public build) and Settings; one design-token system with a single orange accent; local Barlow Semi Condensed and Inter fonts (SIL OFL 1.1), no network fonts.
- Screens: Session (average damage against your own average on the same tanks, highlights, battles), Tanks (your last 10 battles against your average of 100 on that tank, damage chart of up to 200 points, best and worst maps, battles in pages of 50), Battle (your result, remaining health, comparison of both teams from team totals only, never a player list), Goals (the existing 5-battle tank challenges), History (battles filtered by tank and map, sessions), Settings with privacy, the rebuild report, WN8 data and diagnostics.
- Tank icons and map images are read on demand from the selected game folder and kept only in a size-limited RAM cache, emptied when the game updates; nothing is written to disk. Placeholders appear when an image is missing. New commands `get_game_image` and `get_battle_view`; the battle history accepts a map filter.
- Every screen has loading, empty, error, no-XVM and too-few-battles states; errors are shown in Polish or English from one dictionary covering every backend code; dialogs close with Escape and keep the focus inside.
- Code structure `app/`, `pages/`, `components/`, `hooks/`, `i18n/`, `lib/`, `styles/`; the old interface, `styles.css` and `alpha.css` are gone. TypeScript types of the IPC DTOs are generated by `ts-rs`; a contract test keeps `api.ts` in line with the registered commands; ESLint (`react-hooks`, `no-floating-promises`) runs with `pnpm lint`.
- Synthetic screenshots of every screen in every state in `docs/status/screens/`.

### v2.0 stage E4 — analysis and WN8

- XVM download: the attempt is recorded when it ends, with its result; an automatic retry waits 1 hour after a failure and 24 hours after a success (D3).
- A bad row in the XVM file (missing field, wrong type, value out of range) is skipped and counted instead of rejecting the whole file, up to 1% of rows; the count is shown in the WN8 status and diagnostics (M8). The parser accepts the live format with `header` after `data` and an extra `url` field (P4 check, 2026-11-12).
- Reference averages, session insights and challenge suggestions qualify each metric on its own: damage, survival and assist work without XVM, WN8 alone needs the expected values (M5, D7). A baseline that is too small carries no signals (M10).
- The attempts-conversion contract accepts feature schema 2 or 3 (M12).
- Per-battle feedback uses two SQL aggregates instead of loading up to 200 full rows (P4).
- The XVM data version is shown once, in the footer and in Settings, not next to values (D3).
- WN8 is checked against an independent calculator in three cases (±0.5).

### v2.0 stage E3 — threads, events, import performance

- Commands that touch files or many rows run off the window thread (`spawn_blocking`); a command that panics reports an error instead of crashing.
- `start_import` and `cancel_import` replace `import_local_history`: the full import runs in the background, reports progress with the `import-progress` event and stops after the current batch on request; the next start continues from the cursor without duplicates.
- Events `data-changed` and `session-ended` replace the 10-second polling; the 30-second timer is gone. Automatic session end has one schedule, in the tracker thread, with an injected clock (tests no longer sleep).
- The replay content hash covers only the JSON blocks, not the whole file.
- Lighter snapshot: WN8 of the last 30 sessions moved to the new command `get_recent_sessions_wn8` (spec §7, 2026-11-12).
- The window shows "Reading replays: x / y" with a "Stop reading" button.

### v2.0 stage E2 — database v10, migrations, recovery, no missing battles, data foundations

- Database schema v10. A database from an older version is first copied unchanged to `afterbattle.v{n}.bak`; if more than 5% of its battles have no replay file left, nothing else happens and the app starts in recovery mode with the code `legacy_rebuild_blocked`. Otherwise a new v10 database replaces it, keeping settings, all sessions (one still active is closed as timed out) and challenges with their frozen data; every battle is then recalculated from its replay in the background, keeps its id and its session, and a report "recalculated / not random / without replay / conflicts" is written (shown in diagnostics). Battles without a replay stay only in the backup.
- From v10 on, migrations are incremental steps driven by `user_version`, with a `.bak` copy before each step and one transaction per step; a database from a newer version is refused (`database_too_new`). The integrity check runs once at start.
- Full import without the 90-day and 500-file limits, in the background, in batches of 100 with a resumable cursor; at every start files missing from the database or changed since (size, modification time) are read. Battles older than the inactivity limit do not create sessions. Non-random replays are remembered and not parsed again. Progress is part of the tracker status.
- A corrupt database file is moved to `afterbattle.corrupt-<time>.sqlite3` and a new database is rebuilt from the replays; "Delete all local data" also removes `.bak` and `.corrupt-*` files.
- One long-lived write connection behind a mutex; read-only reports keep their own connections.
- Replay parser version 9 stores the data foundations for later analysis: extra own-player columns, vehicle tier with the catalog fingerprint, an anonymous 30-row battle roster (`battle_roster`, no nicknames, account ids, clans, platoon ids or in-battle vehicle ids) with per-team aggregates (`battle_team_stats`), and the size of the replay's packet stream. Both new tables are excluded from the export. `PRIVACY.md` and `docs/PRIVACY_PL.md` describe the roster.
- Removed: the bounded team-relative reconciliation, the in-place parser refresh of old rows, the dead WN8 columns and the Tomato source kind. Team-relative contract amendment A1 accepts parsers 7, 8 and 9.

### v2.0 stage E1b — vehicle tier and roles in the catalog

- The vehicle catalog built from the game's `scripts.pkg` now holds each vehicle's tier (1–11) and `role_*` tags (catalog schema 2). Records with a decimal-string `id` are accepted.
- A missing known nation or a new nation folder no longer rejects the whole catalog; both are reported. Settings show tier coverage and warn when the catalog is out of date for the installed game version. Schema 1 catalogs stay usable (without tiers) until the next refresh rebuilds them.

### v2.0 stage E1 — privacy, data loss, less code, correct inputs

- Privacy: XVM expected values are downloaded only after the player enables XVM; startup, the switch and manual refresh share one gate and send nothing while XVM is off. The no-op `refresh_xvm` command is removed.
- Data safety: if the database cannot be opened, the app uses one fixed recovery database next to the real one (no new files in `%TEMP%`), does not import battles in that mode, removes the recovery database on the next successful start, and refuses "Delete all local data" instead of reporting a false success.
- Statistics count only strict random battles (`battleType == 1` and `bonusType == 1`, read as numbers) with full results; one predicate is used by session metrics, baselines, trends, WN8, challenges and battle feedback. Training, tournament, clan, ranked and event battles are stored but never counted.
- Assist is spotting + tracking (stun is separate); XP averages use XP without premium; a replay time in the repeated autumn DST hour is kept.
- Removed: the `python.log` reader, the Tomato.gg integration and profile, the Wargaming `application_id`, and the commands `local_source_status`, `sync_battles`, `import_history`, `configure_profile`, `store_api_key`, `remove_api_key`, `test_api_connection`, `store_wg_application_id`, `remove_wg_application_id`. Their leftover Credential Manager entries are deleted at every start and by "Delete all local data". The `json5` dependency is removed.
- Replay parser version 8. `PRIVACY.md`, `SECURITY.md`, `THREAT_MODEL.md` and README match the code; `docs/PRIVACY_PL.md` is a faithful translation of `PRIVACY.md`.

### v2.0 stage E0 — safety net, dependencies, formatting

- Security: dependency updates clear every `cargo audit` vulnerability (bundled SQLite via `rusqlite` 0.41 / `libsqlite3-sys` 0.39.1, `rustls`, `quinn-proto`, `rustls-webpki`, `webpki-roots`, `zip` 9.5) and `pnpm audit` for all dependencies. The unused `zod` dependency is removed.
- Dependencies: `sha2` 0.11, `serde_json`, `uuid`, `vite`, `@vitejs/plugin-react`, `react` / `react-dom` 19.3, `jsdom` 30, `@testing-library/jest-dom` 7, `vitest` 4.1.12. Minimum Rust version is now 1.89 (required by `rusqlite` 0.41).
- Frontend sources are formatted with Prettier (`pnpm format`, `pnpm format:check`); no logic changes.
- Tests: characterization tests pin current WN8, baseline, trend, challenge and import-gate behavior, including known defects, as the safety net for the following stages. An ignored, read-only `golden_local_replays` test prints aggregate statistics for a local replay folder.
- No change to application behavior.

## 0.1.0-alpha.1 — private alpha

- Local one-block and two-block `.wotreplay` import with Partial → Full upgrade and deduplication.
- Automatic sessions, inactivity timeout, tray operation, history and per-session reports.
- Validated local XVM expected-values cache, safe background updater and deterministic WN8 with coverage.
- Polish and English alpha interface with readable replay identities and WN8 categories.
- First-run guide, About panel, safe copied diagnostics and friendly UI failure state.
- Official Tauri single-instance protection.
- Current-user Windows x64 NSIS packaging under the stable `app.afterbattle.desktop` identifier.

This build is unsigned, has no automatic updater and is intended only for controlled private testing.
