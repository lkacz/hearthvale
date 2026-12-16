# Mindsettlers · Próby uczenia się

W nowej wiosce opcja **Learn from experience** jest domyślnie włączona. W profilu mieszkańca otwórz **Learning & attention**. Zakładka **Activity** pokazuje, co uruchomiło decyzję i jak zmienił się stan mieszkańca. W **Memory** widać pomiary, hipotezy oraz wcześniejsze obserwacje. **Model view** pokazuje dane dostępne w danej chwili. Sam podgląd nie zużywa tokenów.

## Jak sprawdzić, co wpłynęło na decyzję

Włącz **Demo lokalne** i **Naukę przez doświadczenie**. W profilu mieszkańca wybierz **Nauka i uwaga**. Sekcja **Decyzja w demie** pokazuje liczbę rozważanych możliwości i trzy najwyżej ocenione. Każdą można rozwinąć. Dodatkowe porównanie pokazuje inny zwycięski wariant, jeśli po odjęciu wskazanej części punktacji zmieniłby się wybór. W porównaniu uczestniczą wszystkie możliwości z tej decyzji, również te spoza pierwszej trójki.

Mieszkaniec porównuje ostatnie 28 prób z obecną sytuacją. Uwzględnia m.in. porę dnia, schronienie, energię i zdrowie. Sprawdza też, co stało się podczas kolejnych czterech czynności. Przykładowo koszt zbioru może się zwrócić później, gdy uda się wykorzystać zebrany składnik. Powrót po śmierci przerywa takie powiązanie. Wcześniejsze wyniki pozostają w pamięci. Mieszkaniec osobno zapamiętuje bezowocne połączenia, próby zjedzenia niejadalnych rzeczy i odbiorców przekazanych przepisów.

Mieszkańcy mogą układać plany na podstawie znanych przepisów, zauważonych działek, potrzebnych materiałów i ofert. Udane sekwencje mogą stać się narzędziami, które da się przekazać innym. Zasłyszany wynik lub przeczytany wpis może zachęcić do eksperymentu. Nie powiększy liczby własnych prób. W demie tekst pochodzi ze wzorców zdań i pomiarów. Algorytm interpretuje określone rodzaje relacji, a swobodny tekst nie tworzy samodzielnie nowych mechanik.

### Porównanie trzech wiosek

Polecenie `node tools/emergence.js 11 71 216` uruchamia po 10 osób na 2400 sekund czasu świata w krokach po 0,05 s. Wersję poprzednią sprawdzono w rewizji `bb78444` poleceniem `node tools/discovery-trials.js 11 71 216`. Kolumny z dwiema liczbami pokazują poprzedni i obecny wynik. Nowe domy nie obejmują początkowej chaty.

| Ziarno | Transakcje | Oddane głosy | Nowe domy | Przekazania narzędzi | Odpowiedzi z porównaniem pomiarów |
|---|---:|---:|---:|---:|---:|
| 11 | 17 → 27 | 885 → 261 | 2 | 13 | 115 |
| 71 | 28 → 22 | 359 → 315 | 2 | 11 | 104 |
| 216 | 5 → 17 | 735 → 358 | 0 | 10 | 91 |

W 3939 spośród 22 476 decyzji pominięcie punktów za własne doświadczenie i dalsze skutki zmieniłoby wybór. W 580 decyzjach wybór zmieniał się po pominięciu punktów za obserwacje innych i cudze relacje. Obie grupy mogą się pokrywać. Pozostałe oceny, zestaw dostępnych możliwości i losowanie były takie same. Pamięć wpływa również na to, jakie możliwości w ogóle się pojawią. Porównanie mierzy więc tylko część jej wpływu.

Te trzy przebiegi pokazują możliwe różnice między wioskami. Nie gwarantują poprawy przeżywalności ani rozwoju technologicznego. W wariancie 71 do zamknięcia piątego dnia liczba zgonów wzrosła z 4 do 27. W wariancie 11 spadła z 34 do 25, a w wariancie 216 z 45 do 23. Koniec piątego dnia przypada wcześniej niż koniec pomiaru 2400 s, ponieważ wioska startuje o 09:00.

## Wcześniejsza próba gospodarki i wypraw

Polecenie `node tools/economy-trials.js 10 1650` uruchamia 10 wiosek z ziarnami od 1 do 10. Każda liczy 10 mieszkańców i działa przez 1650 sekund czasu świata, z krokiem 0,05 sekundy jak w przeglądarce. Tryb lokalny korzysta z osobistych obserwacji i pamięci. Wyniki opisują zachowanie tego algorytmu. Model językowy może podejmować inne decyzje.

| Obserwacja | Wynik łączny |
|---|---:|
| Osoby zaobserwowane poza wioską | 89 ze 100 |
| Zbiory w wiosce | 4661 |
| Zbiory poza wioską | 2849 (37,94%) |
| Nowo ukończone domy | 17 |
| Zamontowane młyny i pompy | 17 i 4 |
| Bochenki uzyskane dzięki młynom | 81 |
| Mieszkańcy, którzy samodzielnie odkryli przepis na wózek | 15 |
| Przyjęte dary na ołtarzu | 6 |
| Zgony, w tym powtórne | 162 |

Położenie żyjących mieszkańców sprawdzamy raz na sekundę. Liczymy czynności zbierania z naturalnych źródeł. Zebranie dwóch porcji naraz to jedna czynność, a podnoszenie przedmiotów z ziemi nie wchodzi do zestawienia. Urządzenia można montować także w początkowej chacie każdej wioski. Samo złożenie daru nie dowodzi, że mieszkaniec zrozumiał działanie ołtarza.

## Wcześniejsza próba uczenia się sprzed zmian gospodarki

Uruchomiłem trzy lokalne symulacje po dziesięciu mieszkańców z krokiem 0,05 sekundy. Każdy przebieg zaczyna się o 09:00. Tabela pokazuje stan po zamknięciu piątego dnia. Próba oznacza pojedynczą czynność, także nieudaną. Decyzja może rozpocząć kilka prób. Zgon oznacza jedno zakończone życie, więc jedna osoba może umrzeć wielokrotnie.

| Ziarno | Decyzje | Próby | Odkrycia własne | Receptury od innych | Ukończone nowe domy | Kary | Zgony |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 11 | 7 048 | 8 052 | 11 | 39 | 3 | 94 | 15 |
| 71 | 6 973 | 7 852 | 12 | 66 | 1 | 33 | 27 |
| 216 | 7 232 | 8 034 | 8 | 43 | 6 | 295 | 50 |

Receptury liczę osobno dla każdego mieszkańca, według pierwszego źródła wiedzy. W tej samej wiosce kilka osób mogło niezależnie odkryć ten sam przepis. Wiedza od innych obejmuje nauczanie, wymianę i bibliotekę. We wszystkich trzech próbach więcej wpisów pochodziło od innych mieszkańców niż z własnych eksperymentów. Liczba zgonów wyniosła od 15 do 50 na wioskę. Tak mała próba nie rozstrzyga, czy miało to związek z prawem, dostępnością żywności lub zachowaniem innych mieszkańców.

## Jak pamięć wpływa na decyzje

Co 20 sekund porównywałem dwa wybory lokalnego algorytmu w tej samej sytuacji. W drugim wariancie ukrywałem wcześniejsze wyniki prób. Pozostałe dane, w tym liczba wcześniejszych prób i początkowy stan generatora liczb losowych, były identyczne. W 2 571 z 3 557 porównań (72,3%) zmienił się rodzaj wybranej czynności. To pokazuje, że algorytm korzysta z pamięci. Z samej zmiany wyboru nie da się ustalić, czy mieszkaniec przeżyje dłużej. Porównania nie zmieniały świata.

Do 09:00 szóstego dnia w trzech wioskach mieszkańcy sfinalizowali 25 wymian. Napisali 1 021 wpisów, w tym 104 odpowiedzi. Każdy autor mógł powołać się na własne doświadczenie. Mieszkańcy przyjęli 108 zakazów i 26 obowiązków oraz uchylili 116 przepisów. Duża liczba uchyleń sugeruje częste zmiany prawa. Ocenę ich przyczyn trzeba oprzeć na konkretnych głosowaniach i ich uzasadnieniach.

## Nocne decyzje

Od 20:00 każdy mieszkaniec przy najbliższej decyzji rozważa osobno sprawy konstytucji i biblioteki. Może też zrezygnować z obu działań. W trzech lokalnych symulacjach wszystkie 150 ocen nocnych powstało przed 06:00. Każda zawierała oba stanowiska. Wyniki można porównać w **Insights → Nightly review**. W trybie Codex ocena korzysta z tej samej odpowiedzi co zwykła decyzja. Jeśli brakuje budżetu, pozostaje w kolejce.

## Wielkość informacji i koszt

Dla tych samych ziaren, cech, początkowych przedmiotów i pozycji średnia długość pierwszej wiadomości wyniosła 3 662 znaki w trybie odkrywania i 13 414 znaków w trybie z pełnymi zasadami. To około 73% mniej. O 09:00 szóstego dnia średnie dla trzech wiosek wynosiły od 9 853 do 10 569 znaków. Wraz z pamięcią rośnie ilość przekazywanych danych. Rzeczywiste użycie tokenów pokazuje **Usage & cost** w trakcie sesji Codex.

W teście przeglądarkowym kontrolowana odpowiedź uruchomiła cztery przejścia po dwa kroki przy prędkości 10×. Licznik zarejestrował jedno zapytanie i osiem czynności. To sprawdza wykonanie i rozliczanie planu. Częstotliwość wybierania takich planów przez konkretny model wymaga osobnego pomiaru.

W osobnym teście jedna odpowiedź uruchomiła nawyk obejmujący 64 czynności. Kolejna próba sprawdziła obsługę dziesięciu równoległych decyzji i uzupełnianie pojedynczych wolnych miejsc. Wśród 20 odpowiedzi jedna zawierała nieprawidłową decyzję. Pozostałe 19 czynności wykonano. Testy korzystały z kontrolowanych odpowiedzi, więc nie mierzą czasu odpowiedzi usługi Codex.

## Jak powtórzyć

W katalogu projektu uruchom `node tools/discovery-trials.js 11 71 216`. Skrypt wypisuje osobny rekord JSON dla każdej wioski. Pola `progress` pokazują wyniki narastająco po każdej północy. Zestawienie `at2400s` dotyczy 09:00 szóstego dnia. Skrypt nie łączy się z Codex. Dodatkowe porównania decyzji i zliczanie głosowań wykonuje `node tools/agency-audit.js 11 71 216`. [Pełny audyt po angielsku](AUDIT.md).

Wyniki opisują lokalny algorytm eksperymentowania. W sesji Codex wybór działań należy do modelu, który może korzystać z wiedzy nabytej podczas treningu. Gra zachowuje fizykę, dozwolone działania, emocje i mechanizm uwagi. Uczenie się polega na zapamiętywaniu doświadczeń, porównywaniu wyników i zmianie przyszłych decyzji. Wagi modelu pozostają bez zmian.
