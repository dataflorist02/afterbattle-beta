# Spec 38 — Afterbattle 1.1: styl Sesji, Przebieg bitwy, odznaki biegłości, Klinga roku

- **Status: APPROVED (2026-12-21).** Etapy E16–E22 (niżej etapy 2–8), gałąź zbiorcza `v2/1-1` od `v2/rc6-fixes`. Wydanie `1.1.0-rc.1`.
- Decyzje z polecenia autora są wiążące; ten dokument je spisuje. Nic z 1.1 nie trafia do `v2/integration` ani `main` przed tagiem `v1.0.0`.
- **Zmiana D17 (potwierdzona przez autora 2026-12-21):** ekran Bitwa może pokazać anonimową oś czasu 30 czołgów, i nic więcej. Pełny zakres i ograniczenia: „Etap 4”. W pozostałym zakresie D17 (spec 20) obowiązuje bez zmian.
- **Zmiana 2026-12-22 (autor):** etap 4 ma części 4B „Czas w Przebiegu” i 4C „Liczba, która wędruje”. Zmienione są też rząd liczb i fakty Bitwy, miejsce odznaki biegłości na Bitwie (etap 6) i makieta. Reszta bez zmian.
- **Korekta 2026-12-23 (autor), etap 6:** `damageRating` w powtórce to pełne procenty 0–100, nie setne. Setne są tylko w profilu gracza, z którego czyta mod; założenie z 2026-12-21 było błędne. Odpadł strażnik skali, liczba odznak pochodzi z gry (`marksOnGun`), po bitwie pokazujemy zmianę średniej. Nazwa w aplikacji to „odznaka biegłości”, EN „Mark of Excellence”. Baza ma schemat 11. Etap 6 niżej jest już po korekcie; setne procenta w makiecie są nieaktualne.

## Źródło prawdy

`docs/mockups/1-1/afterbattle-makieta.html`: działająca makieta całej aplikacji. Obrazy obok to jej ekrany, `README.md` tego folderu je opisuje. Dolny pasek „Sterowanie makietą” nie należy do aplikacji. Kolejność: ten tekst, potem makieta, potem obrazy.

## Zasady

- **Schemat bazy 11 (korekta 2026-12-23).** Jedna nowa kolumna, `battles.marks_on_gun`; reszta 1.1 schematu nie zmienia. Starsza wersja odmawia otwarcia nowszej bazy, więc powrót do rc.6 wymaga kopii `afterbattle.v10.bak`.
- Fair Play: w trakcie bitwy aplikacja nie czyta powtórki i nie robi nic nowego. Żaden etap nie zmienia watchera.
- D20: nie oceniamy gracza. Jeden gorący punkt na ekran, bez obwódki. Animujemy `opacity` i `transform`; wyjątki rysowane w `<canvas>`: płyta Damastu i żywe tło. Bez ujemnego `letter-spacing`, bez wersalików w etykietach, bez „Otwórz” i strzałek.
- Teksty: liczba i krótka etykieta, bez zdań, PL i EN, odmiana przez `plural.ts`.
- Statystyki, golden i `DAMAST_VERSION` bez zmian. Dane testowe i zrzuty wyłącznie syntetyczne, bez grafik WG.

## Etap 2: Wspólny układ, żywe tło, Sesja (E16)

Najpierw wspólne części, potem Sesja jako pierwszy ekran, który je używa. Kolejne etapy tylko z nich składają.

### 2A. Wspólny układ

- **Szkielet ekranu** (jeden komponent, używany wszędzie): wiersz tytułu (tytuł 44 px, zakładki albo wybór czołgu w miejscu tytułu, obok metadane 15 px), pod nim jedna ogromna liczba z etykietą, pod nią rząd liczb 52 px z etykietami 13 px. Wszystko do lewej, bez kart, ramek i teł pod treścią.
- **Fakty i sekcje:** linia 2 px `#C9D0D9` nad kolumną, liczba 44 px, etykieta 13 px. Siatka 12 kolumn, odstęp 24 px, marginesy 48 px (32 px poniżej 1100 px).
- **Skala pisma:** 13, 15, 18, 30, 44, 52 i 164 px, a na trwającej sesji 280 px (w wąskim oknie 128 i 190). Tokeny; test, że `base.css` nie ma rozmiarów poza nimi. Big Shoulders 300 dla liczb i 500 dla tytułów, Inter dla reszty.
- **Kolor temperatury:** jedna funkcja koloru i jedna gradientu, wartości z makiety (`tempColor`, `tempBar`), mieszanie w `oklab`. Słupek to stal, a rozgrzany albo zmrożony jest jego koniec.
- **Jedna wypełniona akcja na ekran** (jasna, po prawej w wierszu faktów), reszta tekstowa. Pole kliknięcia co najmniej 44 px, fokus widoczny, Esc cofa z Bitwy i zamyka listę wyboru.
- **Grafiki z gry:** ikony czołgów zostają tylko na liście bitew i w wyborze czołgu. Tła map znikają z ekranów; czytnik grafik zostaje, nie usuwaj go.
- Wejście ekranu: kaskada do 6 elementów co 30 ms, 260 ms. Ograniczony ruch: bez animacji.

### 2B. Żywe tło

Siedem statycznych tekstur stali (spec 36 B8) zastępuje tło, które cały czas żyje i samo jest temperaturą.

**Pomysł:** jeden materiał w dwóch temperaturach. Żar to rozgrzana stal płynąca pod pękającą ciemną zgorzeliną. Chłód to ten sam materiał prawie zatrzymany, widziany przez matowe oszronione szkło. „Jak zwykle” to ciemna stal w bardzo wolnym ruchu.

- **Shader:** `docs/mockups/1-1/tlo-sesji.frag` (GLSL ES 3.00), przeniesiony bez zmiany wyglądu.
- **Jeden `<canvas aria-hidden="true">` na całą aplikację**, w powłoce, pod treścią i pod paskiem tytułu, na całą szerokość za menu, wysokość 600 px, przewija się z treścią. Przy zmianie ekranu nie znika, tylko płynnie zmienia temperaturę.
- **Temperatura:** `liveTemperature(heat)` w `lib/ember.ts`: brak danych (także poniżej 3 bitew) i „jak zwykle” to 0; dalej znak × (0,2 + 0,8 × `intensity`). Progi z `heatOf` bez zmian. Mnożnik: trwająca sesja 1; zakończona 0,6; Przegląd, Bitwa, Czołgi i Cele 0,8. Historia zawsze 0. Ustawienia: tło wygaszone i zatrzymane.
- **Źródło temperatury:** Przegląd i Sesja: sesja; Bitwa: ta bitwa; Czołgi: ostatnie 20 bitew czołgu; Cele: ten tydzień.
- **Uniformy:** `uSize` w pikselach bufora, `uTime` w sekundach (start 590), `uTemp` −1…1, `uFade` 0,66, `uText`: prawa krawędź najszerszego wiersza liczb jako ułamek szerokości tła; metadane tytułu liczą się pomniejszone o 12% szerokości; zakres 0,3–0,8. Mierzone po układzie i przy zmianie rozmiaru.
- **Ruch:** zmiana temperatury ok. 2 s. Nowa bitwa: przepływ przyspiesza do 6× i wraca w ok. 2 s. Nic więcej.
- **Koszt, bo obok działa gra:** bufor w połowie rozdzielczości CSS bez `devicePixelRatio`, 30 kl./s z fokusem, 15 bez, zero przy `document.visibilityState === "hidden"`, po przewinięciu tła poza widok i w Ustawieniach. Zależy to wyłącznie od okna aplikacji, nigdy od gry. `webglcontextlost` daje klatkę zapasową.
- **Bez WebGL2:** ta sama odmowa programowych renderów co w `features/damast/gl.ts` (`openGl`). Wtedy nieruchoma klatka z `docs/mockups/1-1/tlo-klatki/`, skopiowana do `src/assets/live/`, wybierana przez `steelState`. Ograniczony ruch: jedna klatka z shadera. Diagnostyka pokazuje ścieżkę tła tak jak dla płyty.
- **Znika:** `SteelCard.tsx`, siedem PNG z `src/assets/steel`, `tools/steel`, tokeny `--steel-fade|pulse|glint*|plate`, odblaski i puls, z testami. `steelState` zostaje dla klatek zapasowych.
- **Odrzucone przez autora, nie wracać:** sceny i wykresy 3D, pole pytań do danych, iskry, igły szronu, prostokąt światła sunący przez płytę, pozioma łuna jak wschód słońca, ramki.

### 2C. Sesja

- **W trakcie** (`sesja-w-trakcie-zar.jpg`): średnie obrażenia 280 px, czytelne z drugiego monitora; wygrane, asysta, WN8, różnica wobec średniej; bitwy w rzędzie z liczbą 44 px; miejsce na pasek odznaki biegłości z etapu 6; cztery fakty; „Zakończ sesję”. Nowa bitwa wjeżdża z prawej, a liczby się przeliczają jak dziś.
- **Zakończona** (`sesja.jpg`): liczba 164 px, płyta Damastu na całą szerokość (290 px), pod nią bitwy równe jej strefom, cztery fakty, „Zapisz kartę”. Po końcu sesji tło przygasa, a potem płyta się wykuwa, jak dziś raz na sesję.
- **Bitwy** są klikalne i otwierają Bitwę: kropka wyniku, obrażenia, czołg, mapa. Kolumna poniżej 120 px: bez nazw. Poniżej 56 px: sama kropka i wiersz odczytu wybranej bitwy (domyślnie najlepsza; najechanie, fokus i strzałki zmieniają).
- **Fakty:** celność, przebicia, największa różnica na czołgu („+31% / obrażenia IS-4”), jednostronne bitwy („2 z 8”).
- **„Więcej liczb”** pod faktami, zwinięte: dzisiejsze „Tempo bitew” i „Próby i konwersja”, bez powtórzonego „Policzono z N bitew”.
- **Znikają:** kafle „Sesja bitwa po bitwie”, „Momenty sesji” z ocenami sprzecznymi z D20, „Co wyróżnia tę sesję”, tabela bitew, „Wszystkie N”.
- Kryterium: 8 bitew mieści się bez przewijania w 1440×1000 i ma najwyżej 1,25 ekranu w 1240×800. Sprawdź 0, 1, 2, 8, 12, 19 i 30 bitew.

Testy: `liveTemperature` (granice ±5% i ±30%, brak danych, mnożniki), `uText` przy 960, 1240, 1440, 1920 i 2560, kontrast tekstu co najmniej 4,5:1 na najjaśniejszym pikselu pod tekstem we wszystkich klatkach zapasowych, zatrzymanie pętli (ukryte okno, ograniczony ruch, Ustawienia), 15 kl./s bez fokusu, utrata kontekstu, jeden żywy kontekst tła po dziesięciu zmianach ekranu, `layout.mjs` na nowych ekranach.

## Etap 3: Przegląd, Cele, Historia, Ustawienia, Start (E17)

- **Przegląd** (`przeglad.jpg`): „Ostatnie 100 bitew”, średnie obrażenia, wygrane, asysta, WN8 i różnica wobec poprzednich 100. Niżej ostatnia sesja: w trakcie rząd bitew, po zakończeniu płyta 150 px; klik otwiera Sesję. Na dole trzy kolumny: cele tygodnia z paskami, trzy najczęściej grane czołgi z temperaturą i średnią, trzy najwyższe percentyle grup. Każdy wiersz klikalny. Znikają trzy wykresy trendów i kafle percentyli.
- **Cele** (`cele.jpg`): „1 z 3 celów spełnionych”, liczby tygodnia wobec czterech poprzednich. Trzy cele jako pasy stali z wzorem Damastu; kreska to próg na 100/112 szerokości, żeby było widać nadwyżkę; najbliższy niespełniony ma rozżarzony koniec i jest jedynym gorącym punktem. Wyzwanie na 5 bitew: pięć płytek (zaliczona to stal, niezaliczona ciemna, przyszła pusta) z obrażeniami i mapą, „Porzuć wyzwanie”, po ukończeniu „Nowe wyzwanie”; bez aktywnego: lista propozycji. Znikają „Poprzedni tydzień” i „Poprzednie cele” z ekranu; dane i logika zostają. Błąd pokazany raz.
- **Historia:** tytuł to zakładki „Sesje”, „Bitwy” (trzecia, „Rok”, w etapie 7).
  - **Sesje** (`historia-sesje.jpg`): liczba sesji w roku; termogram 60 sesji jako słupki w górę (cieplej) i w dół (chłodniej) od linii, z odczytem pod kursorem i klawiaturą, klik otwiera sesję; niżej płyty po cztery w rzędzie z datą, liczbą bitew, średnią i temperaturą; najlepsza to gorący punkt.
  - **Bitwy** (`historia-bitwy.jpg`): filtry czołgu i mapy tym samym komponentem z wyszukiwaniem; liczby nagłówka liczą się z filtrów; dni z podsumowaniem; wiersz 44 px: kropka, słupek i liczba obrażeń, czołg z ikoną, mapa, asysta, czas życia albo „ocalał”, godzina. Doładowywanie jak dziś.
- **Ustawienia** (`ustawienia.jpg`): tytuł to zakładki Gra, Ty, Dane, Prywatność, O aplikacji; wiersze bez kart i linii; wszystkie dzisiejsze ustawienia zostają, z tekstami jak w makiecie. „Jak to działa” w „O aplikacji”.
- **Start i stany puste, błędu i wczytywania** każdego ekranu: ten sam szkielet, tło „jak zwykle”, tytuł, jedno zdanie i jedna akcja. Szkielety w wymiarach docelowych, bez przesunięć układu.

Testy: stany gotowe, puste, błąd, wczytywanie, bez XVM; klawiatura w zakładkach i listach; `layout.mjs`; odmiana PL i EN.

## Etap 4: Bitwa z Przebiegiem (E18)

### 4A. Dane i ekran

**Zmiana D17 (potwierdzona przez autora 21.12, zapisz jawnie w spec 20 i 38).** D17 pozwalało Bitwie tylko na sumy drużyn. Teraz wolno pokazać anonimową oś czasu 30 czołgów, i nic więcej:
- nigdzie nie ma listy ani tabeli graczy, nicków, ID i klanów;
- nazwę czołgu ma tylko gracz; klasę i tier w odczycie mają tylko: czołg, który zniszczył gracza, i czołgi zniszczone przez gracza;
- DTO nie zawiera `typeCompDescr`, numeru `slot`, plutonów ani dokładnych obrażeń innych graczy (tylko grubość 1–3); test pilnuje listy pól;
- eksport bez zmian; po jednym zdaniu w `PRIVACY.md` i `docs/PRIVACY_PL.md`.

**Dane.** Polecenie `get_battle_timeline(battleId)`, liczone z `battle_roster`, bez zapisu:
- ocalały (`death_reason_raw` = −1) trwa do końca bitwy; jego `life_time` nie jest używany (badanie: u ocalałych zgadzał się z czasem bitwy tylko w 150 z 327);
- zniszczony trwa do `life_time`; grubość 1–3 to tercyle obrażeń w tej bitwie;
- **warunki pokazania**, sprawdzane dla każdej bitwy: 30 czołgów, każdy zniszczony ma `life_time` od 1 s do czasu bitwy, a w bitwie zakończonej zniszczeniem drużyny ostatnie zniszczenie po przegranej stronie jest nie dalej niż 10 s od końca. Niespełnione: sekcji Przebiegu nie ma, reszta ekranu bez dziury;
- **przełom:** okno do 60 s z największą liczbą zniszczeń na korzyść zwycięzcy, co najmniej 3; przy remisie krótsze, potem wcześniejsze; remis bitwy = brak przełomu;
- **stan po stracie:** ilu żyło po obu stronach tuż po zniszczeniu gracza; **do rewanżu:** czas od zniszczenia gracza do zniszczenia jego zabójcy;
- ofiary gracza z `killer_slot`; gdy ich liczba nie zgadza się ze zniszczeniami z wyniku, bez łączników i oznaczeń ofiar.

**Ekran** (`przebieg-bitwy.jpg`, `przebieg-w-polowie.jpg`): powrót w lewym marginesie, „Wygrana na mapie …”, data, czas, czołg z temperaturą; obrażenia jako ogromna liczba; pod nią rząd liczb wybranej chwili (4B). Pod spodem pole: 15 linii drużyny nad osią, 15 przeciwników pod nią, długość to czas życia; linia gracza to gorący punkt; łączniki do ofiar i zabójcy; pas przełomu z podpisem. Cztery fakty: różnica wobec średniej, asysta, WN8, celność (od etapu 6 zamiast celności zmiana średniej do odznaki biegłości, gdy jest). „Odtwórz”, „Poprzednia”, „Następna”. W zwiniętych „Więcej liczb”: stan po stracie, do rewanżu, kolejność zniszczenia i pozostałe dzisiejsze liczby Bitwy.
- **Bez Przebiegu** (warunki niespełnione): rząd liczb to wynik „15 : 9”, zniszczenia, asysta, WN8, różnica wobec średniej, od etapu 6 zmiana średniej do odznaki biegłości; pod nim fakty, które się nie powtarzają. Bez suwaka i „Odtwórz”.
- Najechanie i strzałki na linii dają odczyt. Opis dla czytnika ekranu z wynikiem, przełomem, stanem po stracie i rewanżem; hasło „Przebieg bitwy” w „Jak to działa”.

Testy: przełom (granice 59/60/61 s, 2/3 zniszczenia, remisy), gracz ocalał i zginął, warunki pokazania (każdy osobno), niezgodne ofiary, lista pól DTO, układ w trzech rozmiarach. Mutacje na logice przebiegu.

### 4B. Czas w Przebiegu

Gracz przeciąga po wykresie i widzi bitwę w wybranej chwili. Ten sam wykres, żadnego nowego widoku.

- **Wykres:** to, co już się stało, ma pełną siłę; przyszłość ma krycie 0,2 (linie, łączniki, minuty, podpisy). Między nimi kreska 2 px `#EEF1F6`. Na końcu bitwy kreska znika i wykres wygląda jak w `przebieg-bitwy.jpg`.
- **Sterowanie:** przeciąganie po wykresie i suwak pod nim, którego uchwyt stoi dokładnie pod kreską. Suwak jest stalowy (`#C9D0D9`), bo jedynym gorącym punktem jest linia gracza; to natywny `<input type="range">` z krokiem 1 s, `aria-valuetext` „5:17, żyje 12 na 9”; Home i End działają. Spacja zatrzymuje i puszcza czas, gdy fokus nie jest na przycisku ani polu. Przycisk ma trzy stany: „Odtwórz”, „Zatrzymaj”, „Dalej”.
- **Odtwarzanie:** cała bitwa w 6 s, sama raz na bitwę w danym uruchomieniu; potem ekran otwiera się na stanie końcowym. Dotknięcie wykresu albo suwaka przejmuje czas. Ograniczony ruch: od razu stan końcowy, suwak działa. Zastępuje to rośnięcie linii.
- **Rząd liczb nad wykresem** (52 px) należy do chwili: czas („5:17 / z 12:01”), wynik („6 : 3”), żyje („12 na 9”), zniszczenia gracza do tej chwili, udział wygranych z takiego stanu („86% / wygranych z takiego stanu, 154 bitwy”). Na końcu zamiast udziału „wygrana”, „porażka” albo „remis / koniec bitwy”. Kolumny mają stałe szerokości, żeby nic nie skakało.
- **Udział wygranych, sama statystyka własnych bitew, bez modelu.** Stan to para: ilu żyje po obu stronach. Polecenie `get_state_odds(battleId)` zwraca dla stanów tej bitwy liczbę własnych bitew, które przez nie przeszły, i liczbę wygranych. Liczą się bitwy losowe, które spełniają warunki pokazania z 4A, każda raz na stan; bez remisów i bez oglądanej bitwy. Zniszczenia z tej samej sekundy to jeden krok. Poniżej 10 bitew dolicz stany (o+1, e+1) i (o−1, e−1); gdy dalej mniej niż 10: „… / za mało takich bitew”. Bez zapisu do bazy; wynik w pamięci, unieważniany po nowej bitwie i po odczycie powtórek; liczony po pierwszym wyświetleniu ekranu, cel poniżej 150 ms na 2 000 bitew.
- **Podpis linii gracza:** „IS-4 4:26, −5 pkt”: o ile punktów spadł ten udział w chwili zniszczenia (stan z jego czołgiem minus stan bez niego). Tylko gdy oba stany mają co najmniej 10 bitew i spadek to co najmniej 1 pkt.
- **„Jak to działa”, hasło „Przebieg bitwy”:** udział liczy się tylko z Twoich bitew z tą samą liczbą czołgów po obu stronach; nie bierze pod uwagę ich wytrzymałości, mapy ani czasu.
- **Wydajność:** kreska i odsłanianie wyłącznie przez `transform` (dwa zagnieżdżone elementy z przeciwnym `translateX`), bez stanu React na klatkę; liczby aktualizują się tylko, gdy się zmieniają. Pętla stoi, gdy czas nie płynie albo okno jest ukryte.

Testy: chwila 0, koniec, dokładnie w sekundzie zniszczenia i sekundę przed; kilka zniszczeń w tej samej sekundzie; próg 9/10 bitew przed doliczeniem i po nim; remis; oglądana bitwa nie liczy się do siebie; unieważnienie po nowej bitwie; podpis przy spadku 0 i 1 pkt; klawiatura i `aria-valuetext`; ograniczony ruch; suwak pod kreską w 960, 1240, 1440 i 1920. Mutacje na liczeniu stanów i udziału.

### 4C. Liczba, która wędruje

Kliknięta liczba nie znika i nie pojawia się od nowa: ta sama liczba przechodzi na swoje miejsce na następnym ekranie, a po powrocie wraca. Tak samo płyta Damastu.

| Skąd | Dokąd | Co wędruje |
|---|---|---|
| Sesja i Przegląd, bitwa w rzędzie | Bitwa | obrażenia → ogromna liczba |
| Historia „Bitwy”, wiersz | Bitwa | obrażenia → ogromna liczba |
| Czołgi, słupek wykresu | Bitwa | nic, zwykłe wejście |
| Historia „Sesje” i Przegląd, zakończona sesja | Sesja | średnia → ogromna liczba, płyta → duża płyta |
| Bitwa, Esc i strzałka powrotu | ekran źródłowy | ta sama droga wstecz |

- **Technika:** `document.startViewTransition` z `flushSync`, jeden pomocnik w `lib/`, używany przez wszystkie te przejścia. Nazwy `liczba` i `plyta` nadawane tylko na czas przejścia i zawsze zdejmowane. Bez nowej zależności.
- **Ruch:** 420 ms, `cubic-bezier(.2,.75,.2,1)`. Reszta strony bez przenikania: stary ekran znika od razu, nowy wchodzi swoją kaskadą, nagłówek bez kaskady. Żywe tło nie zatrzymuje się i nie mruga.
- **Płyta:** duża płyta w pierwszej klatce to rozciągnięta mała, podmieniana, gdy docelowa jest policzona. Nigdy pusty prostokąt.
- **Bez przejścia, od razu nowy ekran:** ograniczony ruch, brak API, źródło albo cel poza widocznym obszarem, „Poprzednia” i „Następna”, menu, kucie płyty po „Zakończ sesję”.
- Drugie kliknięcie w trakcie pomija animację (`skipTransition`) i nie gubi nawigacji. Powrót przywraca przewinięcie listy i fokus na klikniętej bitwie. Podwójnych nazw nie ma nigdy: test liczy je w dokumencie.

Testy: każda droga z tabeli tam i z powrotem, brak API, ograniczony ruch, element poza ekranem, szybkie podwójne kliknięcie, Esc w trakcie przejścia, nazwy zdjęte po przejściu i po błędzie, fokus i przewinięcie po powrocie.

---

## Etap 5: Czołgi (E19)

`czolgi.jpg`:
- **Tytuł to wybór czołgu** z wyszukiwaniem (istniejący `TankCombobox`, ikona, klasa i tier, sortowanie po liczbie bitew). Lista boczna znika.
- **Nagłówek:** średnie obrażenia z ostatnich 20, wygrane, asysta, przetrwanie, różnica wobec średniej na tym czołgu.
- **Wykres 60 ostatnich bitew:** słupek to obrażenia, koniec w kolorze temperatury, linia średniej z podpisem nad wykresem; najlepsza bitwa to gorący punkt; odczyt pod kursorem i klawiaturą; klik otwiera Bitwę. Nad wykresem przełącznik „Obrażenia”, „Odznaka biegłości” (drugi od etapu 6).
- **Na tle graczy:** pasek środkowej połowy, mediana, kropka gracza, percentyl, legenda z podpisami; percentyl obrażeń jako liczba 44 px. Metryki i progi próby bez zmian.
- **Mapy:** pięć map z najwyższą średnią, klik otwiera Historię z filtrem czołgu i mapy; „Wszystkie bitwy na …” otwiera Historię z filtrem czołgu. Tabela bitew i kafle map znikają.

Testy: czołg z 1, 5 i 200 bitwami, bez próby graczy, klawiatura, filtry przekazane do Historii.

## Etap 6: Odznaki biegłości, MoE (E20)

Pełna funkcja, nie warunkowa. Wszystko z powtórek i na tym komputerze, bez zewnętrznych serwisów i bez grafik odznak z gry.

**Skąd liczby.** Gra zapisuje w wyniku bitwy `damageRating` (pełny procent, 0–100), `movingAvgDamage` (średnia krocząca) i `marksOnGun` (liczba odznak, 0–3). Publiczny mod marksOnGunExtended czyta procent z profilu gracza, gdzie jest w setnych, a średnią liczy wzorem `średnia + 2/101 × (wynik − średnia)`, gdzie wynik to obrażenia i największa z asyst (radio, gąsienice, ogłuszenie). Bierzemy sam wzór; kodu moda nie kopiuj.

**Parser i baza:**
- limit `damageRating` 100; wartości zapisane przez wcześniejsze parsery są poprawne i pokazują się bez ponownego odczytu;
- `marksOnGun` w nowej kolumnie `battles.marks_on_gun` (0–3 albo pusta); `SCHEMA_VERSION` 11, krok 10 → 11 z kopią bazy; `REPLAY_PARSER_VERSION` 11. Skrót golden nie zawiera tych pól, więc zostaje bez zmian;
- liczbę odznak starych bitew uzupełnia „Odczytaj wszystkie powtórki”;
- stan pusty z tą akcją jest tylko wtedy, gdy w bazie nie ma ani jednego procentu.

**Moduł `moe.rs`, czyste funkcje:**
- tylko bitwy losowe i tiery od V;
- **procent** i **średnia:** wartości z ostatniej bitwy czołgu. „Utrzymuje procent” to średnia krocząca: wynik powyżej niej ją podnosi;
- **liczba odznak:** najwyższe `marks_on_gun` w historii czołgu, a bez tego pola liczba progów według procentu. Następny próg wynika z liczby odznak: 2 odznaki i 80% to następny próg 95%. Procent na progu lub wyżej bez odznaki: bez szacunku;
- **zmiana po bitwie:** różnica średniej wobec poprzedniej bitwy tego czołgu, tylko gdy nic między nimi nie zginęło: średnia policzona wzorem zgadza się z zapisaną do 2%. Inaczej bez zmiany. Pełny procent jest na to za gruby. Kierunek czasu pól (stan po bitwie czy sprzed niej) ustal tak, żeby przełączała go jedna stała; domyślnie po bitwie;
- **średnia do progu** (65, 85, 95%), szacunek: z par średnia → procent tego czołgu z ostatnich 30 dni, najwyżej 100; prosta w skali logitowej, nachylenie jako mediana nachyleń par (Theil–Sen), przechodząca przez ostatni punkt. Warunki: co najmniej 12 par, rozrzut średniej co najmniej 4%, dodatnie nachylenie. Bez nich prosta od zera do ostatniego punktu, jak w modzie. Zaokrąglenie do 10. Pokazujemy tylko następny próg i tylko, gdy brakuje do niego najwyżej 15 punktów;
- **ile bitew:** przy średnim wyniku z ostatnich 20 bitew L i celu T: `ceil(ln((L − T)/(L − średnia)) / ln(1 − 2/101))`, tylko gdy L jest większe od T o 0,5% i wynik nie przekracza 200. Inaczej na wykresie średnia do progu zamiast liczby bitew;
- trzy odznaki: bez progu, zamiast niego zapas nad 95%.

**Gdzie widać:**
1. **Sesja w trakcie:** pod bitwami pasek ostatnio granego czołgu: „79% / odznaka biegłości IS-4, 1 z 3”, „+31 / średnia po ostatniej bitwie”, „3 412 / utrzymuje procent”, „3 720 / szacowana średnia do 85%” i belka z progami. Po nowej bitwie liczby się przeliczają. Klik otwiera widok odznaki w Czołgach.
2. **Sesja zakończona:** trzeci fakt to największa zmiana procentu w sesji w pełnych punktach; bez zmiany zostaje różnica obrażeń.
3. **Bitwa:** zmiana średniej („średnia do odznaki biegłości”) i procent jako czwarty fakt pod Przebiegiem zamiast celności; bez Przebiegu w rzędzie liczb.
4. **Czołgi, zakładka „Odznaka biegłości”** (`docs/mockups/1-1/`): procent jako ogromna liczba, cztery liczby, wykres ostatnich 60 bitew z progami i drogą do następnego, odczyt bitwy; niżej lista wszystkich czołgów z danymi, od najbliższego kolejnej odznaki: belka, procent, zmiana z 30 bitew w pełnych punktach, utrzymanie, średnia do progu.

Hasło „Odznaki biegłości” w „Jak to działa”: procent podaje gra po każdej bitwie losowej; liczy się średnia z ok. 100 ostatnich bitew; średnia do progu to szacunek; procent może spaść także wtedy, gdy inni grają lepiej, bo gra porównuje z ostatnimi 14 dniami. Temperatura i kolor odznak nie dotyczą: belka jest stalowa, gorący punkt to tylko punkt „teraz” na wykresie.

Testy: wzór średniej (tabela), granice 64/65/84/85/94/95/100, brak danych, zakres procentu (0, 100, 101), migracja bazy 10 z danymi, liczba odznak z gry i bez niej, szacunek z pełnych procentów, luka między bitwami, spadek procentu, szacunek z 11 i 12 par, małym rozrzutem i ujemnym nachyleniem, liczba bitew na granicy L i T, tier IV, tryb inny niż losowy, trzy odznaki. Mutacje na `moe.rs`.

## Etap 7: Klinga roku (E21)

- **Trzecia zakładka Historii „Rok 2026”** (`klinga-roku.jpg`), widoczna od 10 zakończonych sesji w roku; wybór roku, gdy jest więcej niż jeden.
- **Dane:** `get_year_blade(year)`, tylko odczyt: na każdy tydzień z bitwami średni wynik r, średni stosunek obrażeń, średni tier, liczba bitew i wygranych. Tydzień i rok według czasu lokalnego.
- **Wzór:** ten sam silnik co Damast, tygodnie zamiast bitew. Własna stała `BLADE_VERSION`; płyty sesji bez zmian.
- **Klinga:** maska i linia hartowania rysowane kodem (kształt z makiety); linia to temperatura tygodni wygładzona z trzech; gorący punkt to najlepsza bitwa roku. Pod nią słupki bitew w tygodniach i miesiące z liczbami. Rok w toku rośnie: miejsce na przyszłe tygodnie to surowa stal.
- **Fakty:** najlepsza bitwa, najczęściej grany czołg, drugie półrocze wobec pierwszego (od lipca), miesiąc z największą liczbą bitew.
- **„Zapisz klingę”:** PNG 1600×900 tylko tam, gdzie wskaże gracz, bez nicku i ID, jak karta Damastu.

Testy: rok z 10, 52 i 53 tygodniami, tygodnie bez bitew, przełom roku, deterministyczny wzór.

## Etap 8: Domknięcie i 1.1.0-rc.1 (E22)

- **Przegląd całości** na zrzutach (`capture.mjs`, `layout.mjs`) wszystkich ekranów i stanów w 960×640, 1240×800, 1440×1000, 1920×1080 i 2560×1440, obok makiety. Rozbieżności popraw; świadome opisz. Sprawdź: jeden gorący punkt, jedna wypełniona akcja, kontrast, brak przewijania w bok, klawiatura, ograniczony ruch, EN.
- **Porządki:** nieużywany kod, style i klucze i18n po starych ekranach znikają razem z testami; `lib/recap` i czytnik grafik zostają.
- **Wydajność:** pomiar pierwszego wyświetlenia każdego ekranu (`timing.mjs`) na danych syntetycznych z 2 000 bitew, nie gorzej niż rc.6 o więcej niż 10%.
- **Mutacje** zaległe z etapów, w limicie; reszta do backlogu.
- **Dokumenty:** CHANGELOG 1.1, README ze zrzutami nowych ekranów na danych syntetycznych, `KNOWN_ISSUES.md`, `ARCHITECTURE.md` (układ, żywe tło, `moe.rs`, przebieg), `PRIVACY.md` i PL.
- **Wersja `1.1.0-rc.1`** wszędzie. Bez tagu i bez scalania do `v2/integration`.
