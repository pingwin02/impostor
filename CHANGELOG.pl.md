# Lista zmian

[English](CHANGELOG.md) | **Polski**

## [v1.2.0] - 2027-01-01

### Zmiany

- **Tryb jednego urządzenia**
  - Edycja nicków po dodaniu graczy na listę.
  - Głosowanie „kto na kogo” wraz z podsumowaniem wyników i rozkładem głosów na ekranie wyniku i końca gry.
  - Przycisk przypomnienia roli (`👁`) przy nicku każdego gracza.
  - Zastąpiono przycisk „Zakończ grę i pokaż role” opcją „Impostor zgadł hasło” (spójnie z trybem online).
- **Sugestie i głosowanie**
  - Pogrupowano „Sugestie graczy” najpierw według graczy, potem według rund (najnowsza na górze).
  - Zablokowano powtarzające się skojarzenia w ciągu całej gry niezależnie od gracza i rundy.
  - Jeśli dowolny żywy gracz poda dokładne hasło jako skojarzenie, gra natychmiast kończy się wygraną Impostorów (odgadnięcie lub zdradzenie hasła).
  - Dodano paski i procenty w szczegółach głosowania w obu trybach.
- **Inne**
  - Oznaczono każdą rolę unikatową kolorową kropką pokazującą, jak wygrywa (`🟢` z Cywilami, `🔴` z Impostorami, `🟣` solo).
  - Zamieniono wielowyrazowe hasła we wszystkich wbudowanych zestawach na pojedyncze słowa.
  - Po eliminacji osoby zaczynającej kolejkę zaczyna kolejna żywa osoba w kolejności (bez losowania).

### Poprawki

- Usunięto puste pola na sugestie dla wyeliminowanych graczy w kolejnych rundach.
- Wpisywane sugestie zaczynają się automatycznie od wielkiej litery.
- Ulepszono przeciąganie kolejności graczy: blokada wyjścia poza listę, płynne rozsuwanie kafelków, podgląd nowego numerka na żywo, wyraźna ramka docelowa i zachowanie pozycji scrolla.

## [v1.1.2] - 2026-12-30

### Zmiany

- **Tryb jednego urządzenia**
  - Pierwsza osoba ma koronkę (`👑`), oznaczającą gospodarza.
  - Usunięto wzmianki o ruchu wskazówek zegara — zastąpione kolejnością dodania.
- **Interfejs i statystyki**
  - Zakładki (`Ogólne`, `Kategorie`, `Presety`) oraz paski z procentami w oknie Statystyk globalnych.
  - Powiększono ikonę zamykania (`×`) w nagłówkach modali.
  - Najnowsza runda wyświetla się na górze w „Sugestiach graczy”.
- **Dźwięki**
  - Sygnały przejścia do dyskusji, głosowania, wyniku, nowej rundy, alertów oraz wyjścia z gry.

### Poprawki

- Usunięto justowanie w wąskich kartach modali (brak dużych odstępów wokół emoji).
- Poprawiono wielką literę i interpunkcję w komunikacie o zbyt małej liczbie graczy.
- Wyróżniono separator `|` jako kod w oknie „Jak grać?” → „Słowa”.

## [v1.1.1] - 2026-12-30

### Zmiany

- **Inne**
  - Interaktywna lista zmian otwierana po kliknięciu wersji w stopce.

### Poprawki

- Usunięto błąd nakładania tekstu z poprzedniej zakładki w oknie „Jak grać?”.

## [v1.1.0] - 2026-12-29

### Zmiany

- **Role i ustawienia**
  - 5 presetów ról oraz dowolna konfiguracja ról bazowych i specjalnych.
  - Przełącznik „Głosowanie tajne” (domyślnie włączone) oraz przycisk „Stwórz grę”.
  - Zdjęty sztywny limit 5 Impostorów i limit 20 graczy na jednym urządzeniu.
- **Sugestie i pomoc**
  - Ujednolicone „Sugestie graczy” na żywo w obu trybach (edycja własnego wpisu w bieżącej rundzie, pełna edycja dla hosta).
  - Okno „Jak grać?” z zakładkami: Zasady, Przebieg, Role i Słowa oraz uproszczone kafle ról.
- **Interfejs i statystyki**
  - Globalne statystyki gier (tryby, wygrane frakcji, najpopularniejsze kategorie i presety).
  - Responsywny pasek górny z nową kolejnością ikon oraz cienki custom scrollbar.

### Poprawki

- Limit wysokości i auto-scroll listy graczy podczas przeciągania kolejności.
- Przeniesiono disclaimery ról do okna „Jak grać?” i poprawiono układ opisów w zakładkach Zasady i Przebieg.
- Automatyczne blokowanie wiszących jednoliterowych spójników (sierotek) w polskich tekstach.
- Wyraźniejsze oznaczenia fałszywego hasła Paranoika i czasu gry na ekranie końcowym.

## [v1.0.0] - 2026-12-29

### Wprowadzone role

- **Cywile:** Cywil, Inkwizytor, Adwokat, Inspektor, Analityk
- **Impostorzy:** Impostor, Prowokator, Demagog, Infiltrator, Szpieg
- **Unikatowe:** Paranoik, Skrytobójca, Świadek Koronny, Mistrz Czasu, Naśladowca, Upiór

### Zmiany

- **Tryby gry**
  - Tryb online (wiele urządzeń) i gra na jednym urządzeniu z pełnym zapisem po odświeżeniu.
- **Słowa i baza**
  - 9 zestawów słów oraz własne hasła z fałszywym słowem dla Paranoika po znaku `|`.
  - Automatyczne uzupełnianie bazy słów SQLite.
- **Wygląd i dźwięk**
  - Niebieski motyw (ciemny i jasny) i efekty dźwiękowe.
  - Kolorowy baner zwycięzcy z konfetti i live-notatki.

### Poprawki

- Stała wysokość karty do przeciągania oraz ukrycie przycisków zdolności wewnątrz karty roli.
- Dodawanie notatek nie chowa już kart z rolami u innych graczy.
