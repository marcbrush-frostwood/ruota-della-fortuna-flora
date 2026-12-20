# Versione 0.3.3 — correzioni di regressione

Base: ZIP 0.3.2 (71.037 byte). Rapporto indipendente del 20 dicembre 2026. Nessuna modifica alla fisica, alle frasi, ai file originali o alle regole Firebase.

| Anomalia | Correzione | Verifica |
|---|---|---|
| Aiutino bloccante | Controllo privato delle consonanti nascoste prima del consumo; evento pubblico generico e toast sul tablet; annullamento da consolle con restituzione | Test motore: indisponibile, valido, annullato |
| Spareggio | Controllo condiviso di eleggibilità, difesa su soluzione e finale, punteggi congelati | Test a due e tre squadre, consolle |
| Vantaggi trasferiti | Cancellazione valore e flag; restituzione dei poteri attivati ma non sfruttati | Test vocale e doppio premio |
| Reset TV | Pulizia finale, griglia, messaggi, animazione errore e contatori | Test finale/reset/nuova partita |
| Contatori | Numero configurato e dicitura Spareggio | Test consolle e TV |
| Mistero | Pulsante disabilitato usando lo stesso criterio del motore | Test motore e consolle |

Decisioni: restituzione dei Jolly non sfruttati in caso di correzione manuale; annullamento Aiutino restituisce il potere; Mistero deve essere risolto prima del cambio manuale. Uno spareggio svelato senza vincitore mantiene gli stessi partecipanti.

## Verifiche
`npm test`: 25 test superati (16 precedenti + 9 nuovi). I due test UI eseguono il codice effettivo delle pagine con DOM simulato in Node, non un browser reale. `node --check` sui JavaScript pubblici: superato. Nessun collaudo Firebase o hardware; restano tutte le verifiche cloud e dispositivi indicate nel rapporto. La correzione reset riguarda la TV, non garantisce la gestione delle richieste concorrenti durante il reset.
