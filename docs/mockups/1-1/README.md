# Makiety: rc.6 i wersja 1.1

**`afterbattle-makieta.html`: działająca makieta całej aplikacji 1.1, źródło prawdy.** Otwórz ją w przeglądarce z dysku. Dane są syntetyczne, nazwy map zmyślone. Dolny pasek „Sterowanie makietą” (nowa bitwa, od początku, temperatura tła) nie należy do aplikacji. Płyty Damastu liczy ten sam algorytm co w aplikacji. Od 22.12.2026 makieta ma też czas w Przebiegu (przeciągnij po wykresie Bitwy) i liczbę, która wędruje (kliknij bitwę w Sesji, wróć przez Esc). Kroje ładują się z Google Fonts tylko w makiecie; aplikacja ma własne pliki.

**Nieaktualne w makiecie i na obrazach (23.12.2026):** „oznaka” nazywa się w aplikacji „odznaka biegłości”, a krótko „odznaka” tylko w jej własnym widoku. Procent jest pełny („79%”, nie „79,21%”), bo gra nie zapisuje w powtórce setnych. Po bitwie widać zmianę średniej w obrażeniach, nie procentu. Obowiązuje spec 38, etap 6.

Przy rozbieżności: najpierw specyfikacja, potem działająca makieta, potem obrazy.

| Plik | Ekran |
|---|---|
| `bledy-rc5.jpg` | wycinki prawdziwych ekranów rc.5 z błędami do poprawy w rc.6 |
| `przeglad.jpg` | Przegląd w trakcie sesji |
| `sesja-w-trakcie-zar.jpg`, `sesja-w-trakcie-lod.jpg` | trwająca sesja, ciepła i zimna, z paskiem oznaki |
| `sesja.jpg` | zakończona sesja z płytą Damastu |
| `przebieg-bitwy.jpg` | Bitwa z osią czasu 30 czołgów, koniec bitwy |
| `przebieg-w-polowie.jpg` | ta sama bitwa w wybranej chwili: suwak, przygaszona przyszłość, rząd liczb tej chwili |
| `czolgi.jpg` | Czołgi, zakładka Obrażenia |
| `oznaki.jpg` | Czołgi, zakładka Oznaka z listą wszystkich czołgów |
| `cele.jpg` | cele tygodnia i wyzwanie |
| `historia-sesje.jpg`, `historia-bitwy.jpg`, `klinga-roku.jpg` | trzy zakładki Historii |
| `ustawienia.jpg` | Ustawienia, zakładka Dane |
| `tlo-sesji.frag` | shader żywego tła, własny, proceduralny |
| `tlo-klatki/` | nieruchome klatki zapasowe z tego shadera, dla komputerów bez sprzętowego WebGL2 |
| `tlo-siedem-stanow.jpg` | siedem temperatur obok siebie |

Styl: siatka 12 kolumn, jedna ogromna liczba, wszystko do lewej, linia 2 px nad faktami, bez kart. Big Shoulders, Inter, stal i żar.
