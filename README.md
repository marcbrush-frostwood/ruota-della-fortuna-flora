# La Ruota della Fortuna di Flora · prototipo integrato v0.3

**20 dicembre 2026 · pronto per la configurazione Firebase, non ancora pubblicato né collaudato sui dispositivi reali.**

Il progetto riprende il documento `originali/Ruota_della_Fortuna_Flora.md` e i due HTML (copie **inalterate**) in `originali/`. I contenuti delle 10 frasi, la grafica blu/oro, la ruota a 24 spicchi, la carta Mistero, il Jolly, il ticchettio e gli effetti visivi derivano dai prototipi.

## Tre pagine

| Percorso | Dispositivo | Permessi |
| --- | --- | --- |
| `/tabellone/` | iPad Pro + TV | Lettura della partita (accesso anonimo Firebase) |
| `/ruota/` | Tablet Android passato tra squadre | Lettura e richiesta di un giro / Mistero, mai modifica diretta dei punti |
| `/conduttore/` | Smartphone presentatore | Accesso email/password autorizzato; soluzione, lettere, correzioni, turni, manche |

È disponibile la pagina iniziale `/`. I file dei prototipi e `seed/phrases.json` **non** vengono pubblicati da Firebase Hosting, perché la cartella pubblicata è soltanto `public/`.

## Architettura e affidabilità

- **Firebase Hosting + Realtime Database + Authentication**, senza funzioni server per restare compatibili con il piano Spark entro le sue quote.
- Gli schermi pubblici leggono esclusivamente `games/flora/public`: vi sono indizio, caselle mascherate, lettere scoperte, punteggi, squadre, Jolly, fase ed esito. **Non vi è mai una soluzione completa non ancora svelata.**
- L'elenco originale delle frasi risiede in `games/flora/private/phrases`: le regole del DB lo rendono leggibile solo agli UID elencati in `conductors/`.
- Il tablet crea una richiesta di giro in `games/flora/requests/spin`; il browser del conduttore, con ruolo autorizzato, genera lo spicchio ed esegue **una transazione** sullo stato pubblico. La stessa logica vale per la carta Mistero. Il tablet non decide il risultato né può cambiare punteggi.
- Una richiesta per fase/turno, transazioni condizionali e stato `spinning` impediscono il doppio accredito da doppio tocco o da due consolle contemporanee. La schermata del tablet anima lo spicchio deciso dalla consolle.
- Le modifiche confermate vengono persistite dal database. Su disconnessione i pulsanti vengono sospesi; al rientro la pagina legge lo stato corrente e **non ripete** i giri già contabilizzati.
- **Limite della v0.3:** per accettare un giro **la consolle deve rimanere aperta e online**. Se il conduttore si disconnette, le richieste attendono la sua riconnessione. È una scelta esplicita per evitare di introdurre Cloud Functions e costi del piano Blaze.

## Configurazione Firebase (necessaria prima di giocare online)

1. Crea un progetto in [Firebase Console](https://console.firebase.google.com/) e aggiungi un'app **Web**. Attiva **Realtime Database** (istanza predefinita) e **Hosting**. Usa una password forte per l'account del conduttore.
2. In **Authentication → Sign-in method**, abilita **Anonymous** e **Email/Password**. Crea uno o più utenti Email/Password per i conduttori; in **Authentication → Users** copia l'**UID** di almeno un conduttore.
3. Apri `public/js/firebase-config.js` e sostituisci i segnaposto con i dati dell'app Web Firebase: `apiKey`, `authDomain`, `databaseURL` (importante: l'URL esatto della Realtime Database), `projectId`, `appId`. Il file di configurazione non è una password. Le **Security Rules** sono indispensabili.
4. Dalla cartella principale genera un file JSON iniziale con l'UID del conduttore:

   ```bash
   node scripts/prepare-import.mjs UID_COPIATO_DALLA_CONSOLE > firebase-initial-data.json
   ```

   **Attenzione:** in un database nuovo e vuoto apri **Realtime Database → Dati → menu ⋮ → Importa JSON** e importa questo file. L'importazione iniziale non va ripetuta su una partita avviata (sovrascriverebbe punteggi e stato). Se sono necessari due conduttori, aggiungi nel database `conductors/UID_SECONDO_CONDUTTORE: true` dalla console di Firebase.
5. Installa la **Firebase CLI**, autenticati e seleziona il progetto Firebase. Esempio:

   ```bash
   npm install -g firebase-tools
   firebase login
   firebase use --add
   firebase deploy --only database,hosting
   ```

   Il progetto usa le regole in `database.rules.json`; **pubblicale prima di giocare**, e non sostituirle con regole temporanee `".read": true` / `".write": true`. Se la CLI richiede la creazione del database, fallo dalla console e poi ripeti il deploy. Su Firebase Hosting gli URL sono `https://ID-PROGETTO.web.app/tabellone/`, `/ruota/` e `/conduttore/`.
6. **Apri per prima `/conduttore/`**, inserisci email/password, premi **Inizia la manche**. Collega l'iPad alla TV e apri `/tabellone/`; apri `/ruota/` sul tablet Android. Gli schermi pubblici entreranno in modo anonimo.

## Prova locale e test

```bash
npm test                         # test del motore di gioco, senza account Firebase
npm run preview                  # serve le pagine statiche su localhost:8080
```

L'anteprima locale mostra un avviso finché non viene compilato `firebase-config.js` e non ha un database funzionante. La configurazione Firebase è necessaria anche per sincronizzare due finestre sullo stesso computer. Nessun emulatore Firebase è stato predisposto nella v0.3.

## Prova pratica essenziale

1. Accendi tutte le tre pagine e il televisore, con la consolle online.
2. Avvia la prima manche. Tocca **GIRA** due volte rapidamente: deve arrivare un solo esito, non due accrediti.
3. Verifica uno spicchio numerico, una lettera con più occorrenze, una assente, una ripetuta, una vocale comprata per 5 ★.
4. Verifica Passa e Bancarotta con/senza Jolly; usa i pulsanti di correzione della consolle per predisporre i punteggi e selezionare la squadra 3 per provare il ritorno alla 1.
5. Verifica Mistero con 10 ★ o Bancarotta. Gli esiti sono casuali; i test automatici coprono entrambe le possibilità.
6. Interrompi Internet sul tablet, poi riattivalo e ricarica. Deve ritrovare lo stesso turno senza creare un giro extra. Prova anche a chiudere/ripristinare la consolle tra due giri.
7. Conferma la frase, verifica l'annuncio della squadra vincitrice, passa alla manche successiva e verifica che stelle/Jolly restino. Dopo la decima manche verifica la classifica.

## Stato delle attività

- [x] Analizzati Markdown e HTML, conservate copie originali.
- [x] Annotate regole **provvisorie** in `REGOLAMENTO-PROVA.md`.
- [x] Condiviso motore di gioco e costruite le tre interfacce.
- [x] Preparate autenticazione, regole di accesso, richieste e transazioni Realtime Database.
- [x] Eseguiti test automatici del motore puro.
- [ ] Configurati progetto e account Firebase effettivi.
- [ ] Deploy e verifica sul database reale (compresa la simulazione di doppie richieste).
- [ ] Collaudo dei tre dispositivi, TV, suoni, animazioni, rete e leggibilità.
- [ ] Decisioni sul regolamento confermate da entrambi i fratelli.

## Limiti noti e sicurezza

Questo è un **MVP da collaudare**, non una piattaforma pubblica anti-abusi. Gli invitati autenticati anonimamente possono inviare una richiesta di giro; una richiesta alla volta per fase, ma un esterno che conosca l'URL del gioco e ottenga un account anonimo potrebbe anticipare il giro. La consolle mantiene l'autorità sui risultati e sulle soluzioni. Per un evento privato è consigliabile condividere gli URL solo con gli invitati; se serve protezione maggiore, introdurre codici partita o identificazione delle squadre e verificare rigorosamente le regole nel Firebase Emulator. Le soluzioni non devono essere incollate in codice o HTML pubblici.

Il file `firebase-initial-data.json` generato contiene i dati privati della partita: è escluso da Git tramite `.gitignore` e non va condiviso pubblicamente. Per ogni modifica del regolamento, aggiornare il documento di progetto. I due HTML originali sono la riserva **manuale offline**, come da piano.

## Aggiornamento v0.3
Le regole aggiornate prevalgono sulle descrizioni precedenti: consultare REGOLAMENTO-PROVA.md. Importare nuovamente i dati iniziali (solo partita di prova, sovrascrive lo stato). La consolle deve restare aperta. Test automatici del motore, non collaudo Firebase o browser.

## Aggiornamento 0.3.1
Vedere [MODIFICHE-0.3.1.md](MODIFICHE-0.3.1.md) per modalità manuale, parametri e limiti del collaudo.

## Aggiornamento 0.3.2
Il conduttore può offrire un Jolly straordinario durante il turno di Flora, senza giro, rispettando la scelta unica per potere e riprendendo la fase sospesa. Vedere MODIFICHE-0.3.2.md per vincoli e collaudo.

## Aggiornamento 0.3.3

Correzioni del collaudo indipendente: vedere [MODIFICHE-0.3.3.md](MODIFICHE-0.3.3.md). Aiutino annullabile con restituzione; correzione turno restituisce i poteri non sfruttati; spareggio riservato alle squadre ammesse con punteggi congelati; cambio turno manuale sospeso durante Mistero.
