# Spec 35 — „Szlif UX”: późne wyniki, 20 detali, 20 porządków, odmiana i daty

- **Status: APPROVED (2026-11-25).** Etap E15, gałąź `v2/e15-ux` od `v2/integration` (`19710a8`). Wydanie `1.0.0-rc.4`.
- Data: 2026-11-25. Autor decyzji: Szymon.
- **Ostatnia paczka przed 1.0 (decyzja autora z 25.11).** Po rc.4 tylko poprawki błędów (utrata danych, crash, złe liczby); każdy nowy pomysł idzie do 1.1.
- Makiety: płótno „Afterbattle 2.0 — redesign”, rzędy „E15 „Szlif UX”: 20 detali UI” (numery D) i „E15: 20 porządków” (numery P).
- Rozwija: spec 29 (marka), spec 30 (szablony podsumowań), spec 31 (ruch), spec 33 (Żar), spec 34 (Damast).

## 0. Granice

- Statystyki, golden (2013 bitew, ten sam digest co od E4) i wzór Damastu (`DAMAST_VERSION`) bez zmian.
- Jeden gorący punkt na ekran (spec 33 §1 p. 2). Testy E13 i E14 dalej przechodzą.
- Nic w trakcie bitwy nie działa inaczej niż dziś (Fair Play).

## 1. Późne wyniki (błąd, najpierw)

Bitwa opuszczona przed końcem pojawia się z pełnymi wynikami około minutę po końcu bitwy. Gra dopisuje wyniki do pliku od razu, więc opóźnienie jest w aplikacji.

1. Diagnoza w dokumencie stanu: watcher → ponowny odczyt pliku po dopisaniu wyników → upgrade partial → full → odświeżenie ekranu; źródło ok. 60 s.
2. Pełne wyniki widoczne najpóźniej kilka sekund po dopisaniu do pliku. Test syntetyczny, najpierw czerwony: plik częściowy, potem wyniki dopisane bez zmiany nazwy, wstrzyknięty zegar.
3. W trakcie bitwy nic nie działa inaczej niż dziś. Bez agresywnego odpytywania dysku, gdy nic się nie zmienia.
4. Mutacje tylko dla nowej i zmienionej logiki Rust: próg ≥ 85%, przeżyłe w logice zabite testem najpierw czerwonym.

## 2. 20 detali UI (D)

| D | Kontrakt |
|---|---|
| D1, D5 | Kerning: `font-kerning: normal`. **Decyzja autora (2026-11-25, korekta do E15): bez ujemnego `letter-spacing` w ogóle, także w dużych liczbach; bez etykiet i podtytułów wersalikami — jeśli są, zamienione na zwykłe małe litery bez rozstrzelenia.** Zastępuje pierwotne „liczby ≥ 40 px −0,01…−0,02 em, małe wersaliki +0,08…0,12 em”. |
| D2 (z P17) | Środek optyczny: ikony w kółkach i tekst w pigułkach wyrównane optycznie. |
| D3 (= P18) | `tabular-nums` w tabelach, listach liczb i podczas count-up. |
| D4 | Zarezerwowane miejsce (stała wysokość albo `aspect-ratio`) dla płytki Damastu, kropek czołgów, tła map i wykresów; test wymiarów przed załadowaniem danych. |
| D7 | Etykiety przy dużych liczbach min. 13 px, wspólna linia bazowa. |
| D9 | Interlinia jako tokeny: tekst ciągły 1,5–1,6, etykiety 1,2, liczby 0,9–1,0. |
| D10 | Dymek ⓘ, odczyt wykresu i menu rosną z punktu otwarcia (`transform-origin` z pozycji wyzwalacza). |
| D11 | Tokeny `--ember-*`, stali i chłodu w `oklch()`; gradienty temperatury interpolowane `in oklch`; algorytm nalotu Damastu bez zmian. |
| D12 | `text-wrap: pretty` w podsumowaniach i dymkach; twarde spacje w formaterach liczb (z §4). |
| D13 | Dymki i menu odbijają się 16 px przed krawędzią okna. |
| D14 | Kafle sesji i płytki Historii wchodzą co 30 ms, najwyżej 8 elementów; przy ograniczonym ruchu bez kaskady. |
| D15 | `max-width: 65ch` dla tekstu ciągłego. |
| D16 | Klikalne karty, płytki i wiersze: hover (uniesienie, jaśniejsze tło, `cursor: pointer`) i widoczna strzałka „Otwórz ›”; nieklikalne bez hovera; test klas. **Wyjątek: płytki Damastu** (decyzja autora po teście rc.4, niżej). |
| D17 | Filtr czołgu w Historii i na Czołgach jako ARIA combobox: wpisywanie zawęża listę, strzałki, Enter, Esc, ostatnio grane na górze; testy klawiatury. |
| D18 | Rozwijanie, zwijanie i dymki na przejściach CSS, odwracalne w połowie; wykuwanie Damastu przy zmianie ekranu dokańcza się bez restartu. |
| D20 | Na końcu §2: płytka w Historii przechodzi w płytkę na Sesji przez View Transitions API; bez API albo przy ograniczonym ruchu zwykłe przejście; jeśli w WebView2 zawodne — stop na tym punkcie, opis w dokumencie stanu, dalej bez niego. |

Pomijamy D6. D8 i D19 już są.

## 3. 20 porządków (P) — tylko porządki, bez nowych funkcji

| P | Kontrakt |
|---|---|
| P1 | Plakietki faktów (F1, F2…) znikają z ekranów; identyfikatory zostają w danych i w Diagnostyce. Test. |
| P2 | Usunięte nagłówki sekcji powtarzające treść karty (np. „Podsumowanie sesji” nad jednym zdaniem); lista w dokumencie stanu. |
| P6 | README publicznego repo: na górze zrzut aplikacji na danych syntetycznych (Sesja z Damastem) i karta Damastu; zrzut z `tools/screens`, jeśli działa bez uruchamiania aplikacji, inaczej miejsce zostawione dla autora. |
| P8 | Skala odstępów 4/8/16/32 jako tokeny: w grupie małe, między grupami duże (rząd pod płytką Damastu, karty Przeglądu). |
| P9 | Karta „Ostatnia sesja” dostaje nagłówek z faktem („Wczoraj wieczorem, 6 bitew”), ogólna nazwa schodzi do małej etykiety. Tylko fakty, bez oceny. |
| P10 | Jedna główna akcja na ekran: wypełniony jasny przycisk (nie w kolorze żaru), pozostałe tekstowe; „Zapisz kartę” na Sesji. |
| P12 | Jeden zestaw ikon: obrys 1,8, rozmiar 20, zaokrąglone końce; znaki „?”, „▾”, „›” zamienione na ikony z zestawu. |
| P13 | Usunięte poświaty i gradienty, które nie niosą temperatury ani gorącego punktu; lista w dokumencie stanu. |
| P14 | Promień wewnętrzny = zewnętrzny − odstęp (min. 4 px): tokeny i test. |
| P15 | Kontrast każdego koloru tekstu na każdym tle ≥ 4,5:1 (WCAG AA); test liczy kontrast tokenów. |
| P16 | `text-wrap: balance` dla nagłówków i tytułów kart. |
| P19 | Szkielety ładowania w zarezerwowanym miejscu (z D4); przy ograniczonym ruchu bez migotania. |
| P20 | Jeden czas i jedna krzywa dla wszystkich błysków informacji zwrotnej. |

Tylko sprawdzenie i zapis wyniku: P3 (kursywa), P4 (krój mono poza Diagnostyką). Już są: P5, P7, P11, P18 (= D3).

## 4. Język: poprawna polska odmiana i daty

1. Audyt każdego miejsca w PL z liczbą przy rzeczowniku albo z datą (i18n, szablony podsumowań, „Jak to działa”, dymek ⓘ, karta, osie wykresów, termogram, Cele, Historia): obecny tekst i błąd.
2. Jedna funkcja odmiany `src/lib/plural.ts` na `Intl.PluralRules('pl')`: formy one / few / many / other (other = ułamki, „2,5 bitwy”); słownik: bitwa, sesja, czołg, wygrana, porażka, punkt, dzień, minuta, mapa, cel; przypadki: miejscownik („w 1 bitwie”, „w 5 bitwach”), biernik („1 sesję temu”, „2 sesje temu”, „5 sesji temu”), dopełniacz po „z” („1 z 6 bitew”); EN: one / other. Test tabelaryczny: 0, 1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 102, 111, 112, 122, 1,5 dla każdego słowa, PL i EN.
3. Każdy tekst z liczbą idzie przez tę funkcję; test skanuje teksty PL i odrzuca „liczba + rzeczownik” wpisane na sztywno.
4. Daty: „dziś”, „wczoraj”, „przedwczoraj”, dalej „17 listopada” (`Intl.DateTimeFormat`, miesiąc w dopełniaczu), rok tylko, gdy inny niż bieżący; „dzisiejsza / wczorajsza sesja” tam, gdzie tekst mówi o sesji; granica dnia w czasie lokalnym; testy na północy i zmianie czasu.
5. Szablony podsumowań (spec 30): odmiana w każdym wariancie i każdej formie zwracania się; liczba wariantów i logika wyboru bez zmian.
6. Lista poprawionych tekstów przed i po w dokumencie stanu.

### Decyzje autora do §4 (2026-11-25)

1. Słownik odmiany ma 13 słów: dziesięć z §4.2 oraz obrażenia, pojazd, wynik (teksty liczą też obrażenia, pojazdy i wyniki).
2. Zdania, w których przymiotnik albo imiesłów musiałby się zgadzać z liczbą, są przebudowane wokół dwukropka („bitwy losowe: 9”, „Osiągnięte cele: 2 z 3”); funkcja odmienia rzeczowniki, nie przymiotniki.
3. Karta PNG ma datę bezwzględną słowami („Sesja 21 listopada 2026”), nigdy „dziś” ani „wczoraj”: karta zostaje na dłużej. **Zawsze z rokiem** (decyzja autora po teście rc.4, niżej).
4. Na Przeglądzie „Ostatnia sesja” stoi w małej linii pod nagłówkiem z faktem (P9), nie nad nim (zasady UI autora: bez nadpisów nad nagłówkami).
5. Test 200 płytek w Historii ma limit 20 s (jsdom, nie aplikacja).

### Decyzja autora do D1/D5 (2026-11-25)

Bez ujemnego `letter-spacing` nigdzie, także w dużych liczbach; tylko `font-kerning: normal`. Bez etykiet i podtytułów wersalikami — zamiast nich zwykłe małe litery bez rozstrzelenia. Test: w arkuszach stylów nie ma `letter-spacing` ani `text-transform: uppercase` / `small-caps`; jedyny wyjątek to logotyp „AFTERBATTLE” rysowany na karcie PNG (logo, nie etykieta). Słowa wersalikami w tekstach to tylko skróty (WN8, XVM, XP, HP, ID, PNG), numery tierów i słowo wpisywane przy usuwaniu danych.

### Decyzje autora po teście rc.4 (2026-11-25)

1. **Wyjątek od D16 dla płytek Damastu.** Płytki sesji w Historii (jedyne klikalne płytki Damastu) nie mają „Otwórz” ani strzałki ›: na zrzucie autora „Otwórz ›” nachodziło na etykietę „WN8”. Afordancję dają hover (uniesienie, jaśniejsze tło, `cursor: pointer`) i pierścień fokusu. Pozostałe klikalne elementy (kafle bitew i map, wiersze, odnośniki Przeglądu) zachowują wskazówkę; karty Przeglądu z „Otwórz sesję” zostają.
2. **Rok tylko, gdy inny niż bieżący (czas lokalny) — wszędzie w aplikacji**, także na płytkach Historii, w termogramie i na ekranie Bitwy (wcześniej pisały rok zawsze). **Wyjątek: karta PNG zawsze z rokiem** — zapisany obrazek żyje dłużej niż rok. Tytuł nad liczbami Damastu na Sesji idzie regułą ekranu, nie karty.
3. **Stopka płytki sesji w Historii:** po lewej data i liczba bitew w pierwszej linii (każda nierozdzielna; linia może się złamać tylko przy kropce), temperatura w drugiej linii w całości; po prawej WN8 z etykietą, bez łamania, na wspólnej linii bazowej z pierwszą linią.

## 5. Hotfix `url` i porządek w skrypcie migawki

1. `cargo update -p url --precise 2.5.9`, tylko ten pakiet; jeśli w `Cargo.lock` zmienia się coś jeszcze — wypisać i stop. Commit `fix(deps): url 2.5.9 (RUSTSEC-2026-0592)`; `cargo audit`, jeśli jest. **Decyzja autora (25.11):** `url 2.5.9` wymaga `form_urlencoded ^1.2.3` (to samo repozytorium servo/rust-url), więc jeden commit `fix(deps): url 2.5.9 + form_urlencoded 1.2.3 (RUSTSEC-2026-0592)`.
2. Wpis w `$KnownGitleaks` dla syntetycznego klucza kafla w `src/api.test.ts` przeniesiony z drzewa roboczego `main` na `v2/e15-ux` osobnym commitem `chore(snapshot)`; plik w `main` przywrócony do HEAD dopiero po commicie. Nowe trafienia gitleaks z nowych tekstów lub testów: poprawić źródło zamiast poszerzać listę.

## 6. Wydanie `1.0.0-rc.4`

- Wersja w `Cargo.toml`, `Cargo.lock`, `package.json`; tytuł okna „Afterbattle 1.0 RC 4”; test wersji najpierw czerwony.
- CHANGELOG `## 1.0.0-rc.4` (PL/EN): szybsze wyniki bitew opuszczonych przed końcem, szlif interfejsu, poprawna odmiana i daty, aktualizacja bezpieczeństwa `url`.
- Zegar 1.0.0: 7 dni od rc.4 (rc.4 ok. 1.12, `1.0.0` ok. 8.12, z tego samego kodu). Ostateczne zamrożenie: po rc.4 tylko poprawki błędów.
- Bez builda, tagu, publikacji i pushu po stronie wykonawcy. Pre-release dopiero po zielonym CI publicznym.
