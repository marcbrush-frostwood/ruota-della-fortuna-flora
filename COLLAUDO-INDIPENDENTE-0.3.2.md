# Ruota di Flora · Collaudo della versione 0.3.2

**20 dicembre 2026 · Esito** — La manche ordinaria funziona in simulazione. Prima della festa correggere almeno i primi tre difetti e riprovare con Firebase e i dispositivi reali.

## Come sono state eseguite le prove

Copia locale di `ruota-flora-v032.zip` dalla cartella Download, stesso nome e dimensione dell’allegato (71.037 byte). Il confronto byte per byte con l’allegato non è stato possibile. Nessuna modifica al progetto originale.

- Node.js ha eseguito tutti i 16 test inclusi con esito positivo.
- 23.304 traiettorie calcolate con 24 angoli di partenza, trascinamento di 42° e velocità intere da 280 a 1.250°/s. Tutte le traiettorie hanno restituito uno spicchio coerente con l’angolo finale secondo la funzione del gioco. Raggiunti tutti i 24 spicchi. Questa prova non misura la probabilità di vincita.
- 10.710 verifiche sul motore con le 10 frasi, tre squadre iniziali, 17 spicchi numerici e 21 consonanti. Confermati i punti per occorrenza e il turno successivo per lettere presenti e assenti.
- Jolly straordinario verificato nelle cinque fasi previste. Al ritorno dalla scelta il motore conserva fase, tabellone, punteggi, ultimo giro, valore in sospeso ed eventuale penalità.
- Chrome con tre pagine, consolle 390 × 844, ruota 1024 × 768, tabellone 1366 × 1024. Il collegamento cloud è stato sostituito in memoria con uno scambio locale di eventi. Le interfacce e il motore sono quelli dello ZIP. Le dimensioni indicano i pixel della finestra simulata.

**Manche completa.** Una manche impostata, Bonus speciale +20, gesto touch sintetico in senso orario di circa 96° con velocità rilevata di 607°/s, rotazione di 6,009 s, spicchio 1. La T compare cinque volte e il totale passa a 25. Soluzione con 39 caselle nascoste, quindi 20 + 2 × 39 = 98 stelle aggiuntive. La TV proclama la squadra 1 con 123 stelle. Il primo tentativo di simulazione senza temporizzazione controllata non ha avviato un giro. Verificare la sensibilità sul touchscreen reale.

## Difetti riprodotti e prove da ripetere dopo la correzione

### 1. L’Aiutino può bloccare la manche · Priorità alta

**Prova sul motore.** Con la prima frase, far acquisire Aiutino a Flora. Scoprire tutte le consonanti lasciando coperte le vocali. Usare Aiutino. Nessuna delle 21 consonanti viene accettata. La fase resta `hint` e risultano indisponibili soluzione, svelamento e annullamento della lettera.

**Correzione proposta.** In `engine.js` verificare prima del consumo che rimanga una consonante presente e nascosta. Comunicare l’indisponibilità al tablet senza inviare la soluzione. Prevedere anche un comando di uscita dalla fase per il conduttore. Verificare che un Aiutino valido continui a funzionare.

### 2. Una squadra esclusa può vincere lo spareggio · Priorità alta

**Prova anche in Chrome.** Impostare una manche, assegnare 5 stelle alle squadre 1 e 2 e lasciare la 3 a zero. Svelare senza vincitore e avviare lo spareggio. Premere “Dai il turno” per la 3 e confermare la soluzione. Il tabellone proclama la 3 con zero stelle, mentre la classifica mostra le altre due in testa.

**Correzione proposta.** In `conduttore.js` disabilitare le squadre escluse. In `engine.js` applicare lo stesso controllo in `setActive` e verificare il vincitore in `finishGame`. Bloccare le correzioni dei punti in spareggio se il regolamento prevede punteggi congelati. Provare anche lo spareggio a tre.

### 3. La correzione del turno trasferisce i vantaggi di Flora · Priorità alta

**Prova sul motore.** Attivare Vocale gratuita, poi assegnare manualmente il turno alla squadra 2. Con zero stelle può acquistare la A. In una seconda prova attivare Stelle doppie dopo un 3 e correggere il turno. La squadra 2 gira un altro 3 e chiama la T nella prima frase. Riceve 30 stelle invece di 15.

**Correzione proposta.** In `setActive` cancellare `freeVowel`, `double` e `pendingValue` quando si annulla il giro. Decidere se restituire a Flora il potere già attivato. In nessun caso trasferirlo.

### 4. Dopo il reset resta visibile la classifica precedente · Priorità media

**Prova in Chrome.** Dopo la finale confermare entrambe le richieste di reset. Lo stato torna a `setup` ma la TV continua a mostrare il vecchio vincitore e la classifica.

**Correzione proposta.** In `tabellone.js` nascondere `end-screen` e ripulire i messaggi precedenti prima di uscire dal ramo di inizializzazione. Verificare che la TV torni alla sola schermata iniziale senza ricaricarla.

### 5. Contatori delle manche incoerenti · Priorità bassa

**Prova in Chrome.** Con una manche la consolle indica “Manche 1 di 10” e il tabellone “Frase 1 / 1”. Allo spareggio la TV indica “Frase 2 / 1”.

**Correzione proposta.** Usare `config.rounds` sulle due pagine e mostrare “Spareggio” quando la fase supplementare è iniziata.

### 6. Cambio turno disponibile durante Mistero ma rifiutato · Priorità bassa

**Verifica sul codice e sul motore.** Il pulsante “Dai il turno” è abilitato in `mystery`, mentre `setActive` rifiuta l’azione. Disabilitare il comando finché la carta non è risolta o definire come annullarla.

## Collaudo ancora necessario

Il file `firebase-config.js` contiene segnaposto. Non sono stati verificati accessi, regole Firebase, transazioni concorrenti, latenza o recupero dopo disconnessione. Nessun sito è stato pubblicato.

- [ ] Con tre sessioni distinte, accertarsi che soltanto il conduttore possa leggere le soluzioni e correggere lo stato.
- [ ] Provare due tocchi ravvicinati e una richiesta rimasta in sospeso durante un cambio di turno. Deve essere applicato un solo risultato.
- [ ] Spegnere lo schermo del telefono durante un giro, riattivarlo e verificare che la partita riparta. È la consolle a gestire la chiusura delle animazioni.
- [ ] Interrompere e ripristinare il Wi-Fi durante Mistero e durante la scelta del Jolly. Verificare che nessuna scelta resti bloccata o venga conteggiata due volte.
- [ ] Su Android provare spinte lente, normali e veloci, verso inverso, vibrazione e audio. Su iPad collegato alla TV controllare margini e leggibilità da lontano.
- [ ] Ripetere una partita con spareggio, reset e seconda partita senza ricaricare le pagine.
