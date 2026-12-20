# Analisi del punto di partenza · 20 dicembre 2026

## Materiale esaminato

1. `originali/Ruota_della_Fortuna_Flora.md` — versione 1.0, il piano condiviso approvato; la priorità è confermare il regolamento, integrare tre schermate, poi pubblicare una prova Firebase.
2. `originali/La Ruota della Fortuna - Ruota.html` — prototipo standalone in SVG e JavaScript.
3. `originali/Tabellone Ruota della Fortuna.html` — prototipo standalone in HTML, CSS e JavaScript.

Gli originali restano immutati e possono essere utilizzati per un backup manuale.

## Ruota: ciò che c'è e ciò che mancava

**Presente nell'originale:** 24 spicchi con 1, 2, 3, 4, 5 o 10 stelle, 3 × Passa, 2 × Bancarotta, un Jolly Flora, un Mistero; animazione con rallentamento e ticchettio audio via Web Audio, puntatore in alto; tre squadre; cambio manuale della squadra attiva; aggiunta manuale di 1 stella e sottrazione di 5 stelle; Jolly automatico su Passa e Bancarotta; Mistero con 50% di probabilità di +10 e 50% di Bancarotta. I punti numerici vengono accreditati **subito**, prima di chiamare una lettera. La ruota iniziale sceglie casualmente la distanza di rotazione, non utilizza uno stato condiviso e non salva il gioco.

**Da collegare:** tablet con il solo tasto Gira e la carta Mistero, blocco dei doppi giri, risultati e punteggi contemporaneamente visibili sulla TV, passaggio coerente tra le squadre. I comandi per correggere punti e turni erano pubblici: ora sono sulla consolle.

## Tabellone: ciò che c'è e ciò che mancava

**Presente nell'originale:** 10 frasi personalizzate (compresa la riga dedicata a Flora Perini), indizi, griglia di 14 colonne × 4 righe con ampiezze effettive 12–14–14–12, disposizione automatica delle parole con un caso a righe prefissate, tessere 3D, lettere già provate, conteggio dei ritrovamenti, X rossa di errore, svelamento completo e avanzamento alle frasi successive. Schermata iniziale «Flora Perini» con una rotella decorativa.

**Da collegare:** le frasi erano presenti in chiaro nel JavaScript pubblico e chiunque poteva premere Prova/Svela/Prossima; mancavano ruolo del conduttore, collegamento ai punti e ai turni, vittoria di manche e sincronizzazione. Nell'originale una **frase sbagliata** mostra la X senza cambiare turno.

## Decisioni provvisorie e realizzazione

Le decisioni del primo ciclo sono riportate puntualmente in `REGOLAMENTO-PROVA.md`; non sono state presentate come un regolamento definitivamente approvato. Le tre pagine sono state costruite in `public/`; il motore deterministico comune è `public/js/engine.js`, con 11 test automatizzati in `tests/engine.test.mjs`.

Sono stati scelti **Firebase Hosting + Realtime Database + Firebase Authentication** come richiesto. Per mantenere il piano Spark senza Cloud Functions la consolle, autenticata e autorizzata, funge da arbitro online: il tablet invia richieste e il conduttore produce il risultato ed esegue le transazioni. È una dipendenza operativa del prototipo, da verificare attentamente con lo smartphone reale.

## Da verificare prima di dichiarare la versione pronta per la festa

Il comportamento del motore è verificato dai test unitari, ma **non** sono stati eseguiti un deploy Firebase, test end-to-end con Authentication e Security Rules, prove di disconnessione o valutazioni visive sui tre dispositivi reali. Le animazioni sulla ruota e sulle tessere, la correttezza degli accessi e il funzionamento del layout tramite HDMI/AirPlay richiedono un test reale. Quando saranno disponibili ID del progetto e account, seguire `README.md` per la configurazione e la lista di prove manuali.
