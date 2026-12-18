# Framtida to-dos

Saker vi har valt att vänta med. Ta bort punkten när den är klar. Kända brister ligger i [FUTURE_HICKUPS.md](FUTURE_HICKUPS.md).

## Pushnotiser när appen är stängd

Personalen ska få en notis när en kund skriver, även när appen inte är öppen.

- **Finns i dag:** siffran på Meddelande-fliken och trådar som uppdateras live, men bara när appen är öppen (`lib/useMessageUpdates.ts`).
- **Krävs:**
  - `expo-notifications` i appen och en ny appversion.
  - En APNs-nyckel från Apple Developer (och Firebase om Android ska med).
  - En tabell med varje enhets push-token, kopplad till butiken (`auth_user_id` + RLS).
  - En funktion på servern som skickar notisen när en rad med `direction = 'in'` läggs till i `service_messages`.

## Ta emot SMS-svar från 46elks

Kunden ska kunna svara direkt på SMS:et. I dag går det bara att skriva via kundlänken.

- **Hinder:** vi skickar med namnet "BikeOffice" som avsändare (`supabase/functions/send-sms`), och ett namn går inte att svara på.
- **Krävs:**
  - Ett virtuellt mobilnummer hos 46elks som avsändare (30 kr/mån exkl. moms, december 2026). Helst ett per butik, annars vet vi inte vilken butik svaret gäller.
  - En funktion som tar emot svaret via numrets `sms_url` och sparar det i `service_messages` med `direction = 'in'`. Kunden hittas på telefonnumret (E.164, se `lib/contact.ts`).
- **Inte:** låta ett SMS-svar godkänna åtgärder. Det sker via kundlänken.

## Samma format på telefon och mejl i webbokningen

Bokningsmodulen (`webplatform`, `medusa/src/lib/verkstad.ts`) ska kontrollera och spara telefonnummer och mejl på samma sätt som Service (`lib/contact.ts`): telefon som E.164 (`+46701234567`), mejl trimmat och med små bokstäver.

- **Varför:** Service hittar kunden på telefonnumret. En bokning med `0701234567` matchar inte `+46701234567`, så samma kund skapas en gång till.
- **Gör det vid källan:** fel nummer ska stoppas i bokningsformuläret. Lägg ingen extra kod i importen (`bikeoffice-sf-be`, `server/api/service-bookings/service_bookings_service.ts`) som lagar fel format i efterhand.
- **Att tänka på:** importen tar i dag bort mellanslag och bindestreck, vilket inte stör ett E.164-nummer. Redan sparade bokningar kan ha det gamla formatet.
- **Därefter:** en spärr (check constraint) på `service_customer.phone`, så att bara E.164 kan sparas. Gamla testnummer som "999" måste rättas eller tömmas först.
