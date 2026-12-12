# participant-app Specification

## Purpose
Aplicația web mobile-first a participantului: asistent, hartă, program, alerte, recomandări fără coadă, ajutor discret.

## Requirements

### Requirement: Asistent conversațional în română
Aplicația SHALL trimite mesajele la `/api/chat` cu zona curentă și SHALL afișa răspunsul, cardurile și butonul „Pe hartă”. Dacă serverul nu răspunde, SHALL folosi răspunsul local de rezervă.

#### Scenario: LLM indisponibil
- **WHEN** Gemini nu răspunde sau lipsește cheia
- **THEN** backend-ul răspunde din fallback-ul determinist (fără eroare 500), iar alocarea pe capacitate rămâne activă

### Requirement: Hartă cu aglomerație și prognoză
Harta SHALL arăta punctele de interes, aglomerația pe zone, alertele (cercuri care pulsează), prognoza +15/+30/+60 min cu interval și ruta către zonă.

#### Scenario: Fișa unei zone
- **WHEN** utilizatorul atinge o zonă monitorizată
- **THEN** vede ocuparea, timpul de mers calculat din graful zonelor și 3 casete de prognoză cu interval

### Requirement: Program cu suprapuneri și alerte personale
Aplicația SHALL detecta suprapunerile dintre concertele salvate și SHALL afișa o alertă personală când un concert salvat întârzie sau e anulat.

#### Scenario: Concert salvat întârziat
- **WHEN** `delay_minutes` crește pentru un concert salvat
- **THEN** apare o alertă „Concertul tău întârzie N min” cu noua oră

### Requirement: Găsește loc fără coadă
Aplicația SHALL cere `/api/allocate` pentru mâncare, băuturi, toalete sau liniște și SHALL afișa zona alocată, așteptarea, timpul de mers, prognoza și alternativele.

#### Scenario: Recomandări distribuite
- **WHEN** 400 de utilizatori cer „mâncare” în aceeași fereastră
- **THEN** recomandările se împart între ambele food court-uri

### Requirement: Ajutor discret
Aplicația SHALL oferi un buton „Ajutor” cu 3 opțiuni (medic, siguranță, m-am pierdut). Zona se trimite doar dacă utilizatorul bifează asta.

#### Scenario: Confidențialitate
- **WHEN** cererea e trimisă
- **THEN** utilizatorul vede codul și ETA, iar cererea nu apare la alți participanți

### Requirement: Alerte compacte
Aplicația SHALL afișa cel mult o alertă extinsă, cu un contor „+N” pentru restul, fără să acopere conținutul principal.

#### Scenario: Mai multe alerte
- **WHEN** există 3 alerte active
- **THEN** se vede una, cu „+2”, iar atingerea contorului le arată pe toate
