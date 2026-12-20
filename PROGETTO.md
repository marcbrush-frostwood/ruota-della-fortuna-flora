# La Ruota della Fortuna di Flora

**Documento di progetto · 20 dicembre 2026 · Versione 1.0**

Due fratelli stanno preparando un gioco a squadre per il compleanno della loro mamma, Flora. Gli invitati si passano un tablet per girare la ruota, tutti seguono la partita sulla TV e chi conduce gestisce le risposte dal telefono.

**Punto di partenza.** I due prototipi HTML funzionano separatamente. La proposta a tre schermate è approvata. La sincronizzazione, la consolle e la pubblicazione sono ancora da realizzare. L’obiettivo è provare presto una partita completa sui dispositivi reali e decidere gli affinamenti dopo la prova.

## 1. I file da conservare

Caricare nelle fonti del progetto condiviso questo documento e i due originali. Conservare una copia invariata di entrambi prima di lavorare sul codice.

| File originale | Funzioni già presenti |
| --- | --- |
| `La Ruota della Fortuna - Ruota.html` | Ruota animata, tre squadre, stelle, selezione del turno, comandi manuali per i punti, Passa, Bancarotta, Jolly Flora e Mistero. |
| `Tabellone Ruota della Fortuna.html` | Frasi personalizzate, caselle, tastiera, controllo delle lettere già provate, conteggio delle lettere scoperte, segnalazione degli errori, soluzione e frase successiva. |

Conservare la grafica, le animazioni, i suoni e i contenuti personali dei prototipi. Spostare i comandi riservati sulla consolle e adattare le dimensioni dei controlli ai rispettivi schermi.

## 2. Le tre schermate approvate

| Indirizzo previsto | Dispositivo | Cosa si vede e cosa si può fare |
| --- | --- | --- |
| `/tabellone` | iPad Pro collegato alla TV tramite HDMI o AirPlay | Mostra frase, lettere scoperte, esito del giro e una fascia con stelle e Jolly delle tre squadre. Evidenzia la squadra di turno. A fine manche mostra chi ha vinto. |
| `/ruota` | Tablet Android passato tra gli invitati | Indica a chi tocca, consente un solo giro quando è il momento, mostra il risultato e permette di scoprire la carta Mistero. |
| `/conduttore` | Smartphone di chi presenta | Mostra in privato la soluzione. Permette di inserire lettere, valutare una risposta, correggere stelle e turno, svelare la frase e avviare la successiva. |

La pagina iniziale può offrire i pulsanti **Tabellone** e **Ruota**. La consolle ha un accesso riservato. Gli invitati usano il browser senza installare applicazioni. I percorsi sono indicativi e il sito non è ancora online.

## 3. Come si svolge un turno

1. Il conduttore avvia la manche. La TV mostra la frase coperta e indica la squadra di turno.
2. La squadra tocca **Gira** sul tablet. Il pulsante si blocca fino alla conclusione del giro e alla gestione del risultato.
3. L’esito compare anche in TV. Se occorre una lettera, il conduttore la inserisce sullo smartphone.
4. Le schermate mostrano la stessa squadra attiva. In caso di cambio turno, gli invitati passano il tablet alla squadra indicata.
5. Quando la squadra indovina la frase, il conduttore conferma la soluzione. Il tabellone la svela, mostra la squadra vincitrice e attende il comando per la frase successiva.

### Regole da mantenere dalla ruota originale

| Esito | Effetto |
| --- | --- |
| Da 1 a 10 stelle | La ruota attuale accredita subito il valore dello spicchio, una sola volta. |
| Passa | Il turno passa alla squadra successiva, dalla terza si torna alla prima. |
| Bancarotta | La squadra perde tutte le sue stelle e cede il turno. |
| Jolly Flora | La squadra conserva al massimo un Jolly. Al prossimo Passa o Bancarotta lo usa automaticamente, mantiene le stelle e continua a giocare. |
| Mistero | La carta assegna 10 stelle oppure provoca una Bancarotta, con pari probabilità. Anche qui vale il Jolly. |

### Nuovi collegamenti tra le schermate

- **Lettera presente.** Il tabellone scopre tutte le occorrenze. Se la frase è ancora incompleta, la stessa squadra può girare di nuovo.
- **Lettera assente.** Il tabellone segnala l’errore e il turno passa alla squadra successiva anche sul tablet.
- **Lettera già provata.** La consolle avvisa il conduttore senza modificare il turno o il punteggio.
- **Frase indovinata.** Le schermate annunciano la squadra vincitrice della manche. La ruota rimane ferma fino alla ripresa del gioco.

### Decisioni ancora aperte

Per la prima prova si propone di conservare il comportamento degli originali dove possibile. Le scelte seguenti restano da confermare insieme.

- Le stelle si guadagnano al giro o soltanto con una lettera corretta? Conta il numero di occorrenze?
- Il comando che sottrae 5 stelle serve per comprare una vocale? Quando si può usare?
- Dopo una soluzione sbagliata il turno passa o resta alla stessa squadra? Oggi il tabellone segnala soltanto l’errore.
- Dopo aver ottenuto un Jolly o vinto al Mistero si gira ancora o si chiama una lettera?
- Chi inizia la manche successiva? Stelle e Jolly si conservano? Come si decide la vittoria finale e come si risolve una parità?

## 4. Come tenere allineati i dispositivi

Usare **Firebase Hosting** per pubblicare le pagine e **Firebase Realtime Database** per conservare lo stato della partita. Tutti i dispositivi leggono la stessa partita via Internet, anche da reti diverse. Ogni modifica confermata aggiorna le schermate interessate.

Per ogni partita salvare la manche, la squadra attiva, le stelle e i Jolly, le lettere provate, le caselle scoperte, l’ultimo esito e la fase del turno. La fase indica se si può girare, se si aspetta una lettera, se c’è una carta da scoprire o se la manche è finita.

**Esempio di sincronizzazione.** La squadra 2 ha 7 stelle e ottiene Passa. Senza Jolly, la TV e il tablet evidenziano la squadra 3. Con un Jolly, la squadra 2 conserva le 7 stelle, perde il Jolly e può continuare. Tutte le schermate devono mostrare lo stesso esito anche dopo un aggiornamento della pagina.

### Accorgimenti per la serata

- Registrare ogni giro una sola volta. Aggiornare insieme esito, punti, Jolly e turno, così un doppio tocco non assegna due premi.
- Salvare automaticamente ogni azione confermata. Se cade la connessione, mostrare un avviso e sospendere i comandi. Al rientro, recuperare la partita senza ripetere l’ultimo giro.
- Usare Firebase Authentication e le regole del database per limitare le azioni in base al ruolo. Solo il conduttore può correggere punteggi o cambiare frase.
- Trasferire le soluzioni oggi incluse nel tabellone in un’area riservata al conduttore. Inviare agli schermi pubblici solo le caselle e le lettere già svelate.
- Tenere disponibili i due HTML originali come riserva per una gestione manuale in caso di assenza prolungata di Internet.

## 5. Dove lavorare insieme

| Strumento | Uso concordato |
| --- | --- |
| Progetto ChatGPT condiviso | Raccoglie i due originali, questo documento, le proposte dei fratelli e le decisioni sul regolamento. |
| [GitHub](https://github.com/) | Un archivio privato conserva il codice comune e la cronologia delle modifiche. Entrambi i fratelli possono collaborare con account gratuiti. |
| [Firebase](https://firebase.google.com/) | Ospita la versione giocabile e sincronizza i dispositivi. Si prevede di usare il piano gratuito Spark entro le [quote disponibili](https://firebase.google.com/pricing). |

Tenere aggiornato questo documento quando cambia una regola. Annotare su GitHub quale versione è stata provata sui tre dispositivi, così sarà facile recuperarla prima della festa.

## 6. Piano di lavoro e collaudo

1. **Regolamento.** Concordare le decisioni aperte e annotare le scelte per la prima prova.
2. **Integrazione.** Separare i comandi del conduttore dalla visualizzazione pubblica e collegare le tre pagine alla stessa logica di gioco.
3. **Pubblicazione di prova.** Configurare Firebase, verificare gli accessi e aprire i tre indirizzi sui dispositivi.
4. **Presentazione.** Verificare dalla distanza degli invitati la leggibilità delle lettere, dei punteggi e del turno. Regolare suoni e animazioni.
5. **Prova generale.** Giocare almeno una manche completa con i tre dispositivi e la TV collegata.

### Verifiche prima della festa

- [ ] La TV mostra l’intero tabellone senza tagli, comandi privati o soluzioni anticipate.
- [ ] Due tocchi rapidi su Gira producono un solo esito e un solo accredito.
- [ ] Passa e Bancarotta funzionano con e senza Jolly, anche nel passaggio dalla squadra 3 alla 1.
- [ ] Entrambi gli esiti di Mistero aggiornano correttamente tutte le schermate.
- [ ] Una lettera presente più volte, una assente e una già provata producono tre effetti distinti.
- [ ] Il conduttore può correggere un errore senza ricominciare la partita.
- [ ] Dopo una breve disconnessione o un aggiornamento della pagina, turno, stelle e frase sono invariati.
- [ ] La vittoria e il passaggio alla manche successiva rispettano il regolamento concordato.

**Da dove ripartire nella chat condivisa.** Leggere questo documento insieme ai due HTML. Iniziare dalle decisioni aperte nella sezione 3, poi realizzare una prima partita sincronizzata. Lasciare gli ulteriori ritocchi grafici e di gioco alla prova sui dispositivi reali.

## Aggiornamento v0.3
Il regolamento della sezione 3 è sostituito da REGOLAMENTO-PROVA.md. Pubblicazione e collaudo Firebase ancora da effettuare.

## Aggiornamento 0.3.1
Ruota manuale predefinita con inerzia deterministica; modalità automatica selezionabile dal conduttore. Vedere MODIFICHE-0.3.1.md.

## Aggiornamento 0.3.2
Il conduttore può offrire un Jolly straordinario durante il turno di Flora, senza giro, rispettando la scelta unica per potere e riprendendo la fase sospesa. Vedere MODIFICHE-0.3.2.md per vincoli e collaudo.

## Aggiornamento 0.3.3

Correzioni del collaudo indipendente: vedere [MODIFICHE-0.3.3.md](MODIFICHE-0.3.3.md). Aiutino annullabile con restituzione; correzione turno restituisce i poteri non sfruttati; spareggio riservato alle squadre ammesse con punteggi congelati; cambio turno manuale sospeso durante Mistero.
