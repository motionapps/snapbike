# BikeOffice Service

Röststyrd verkstadsanteckning för cykelverkstad: fota cykeln, prata in vad som
behöver göras, och få en prissatt jobblista matchad mot verkstadens prislista.

## Flöde

1. **Foto** – tryck på bildkortet (25 % av skärmen) för att öppna kameran.
2. **Röst** – tryck på mikrofonknappen (eller håll den intryckt) och beskriv
   jobben på svenska. Inspelningen skickas till OpenAI Whisper (`whisper-1`,
   `language=sv`) och transkriberas.
3. **Analys** – transkriptet skickas till Claude (`claude-sonnet-5`) tillsammans
   med prislistan (`assets/prices.csv`, inbäddad i systemprompten). Ett
   verktygsanrop (`create_job_list`, forcerat via `tool_choice`) returnerar en
   strukturerad jobblista med exakta priser ur CSV:n samt produktförslag.
4. **Redigera** – ta bort jobb, lägg till jobb ur prislistan (sökbar lista),
   lägg till/ta bort produkter per jobb. Totalsumma räknas ut löpande.
5. **Spara** – bilden laddas upp till Supabase Storage (bucket `service`) och
   listan sparas som en rad i tabellen `service_jobs`.

## Kom igång

```bash
npm install
# Fyll i .env (se .env.example)
npx expo start
```

Kamera och mikrofon kräver en riktig enhet (Expo Go fungerar).

## Supabase

Projektet **cykelnatur** (`diwlgaiijdclojyeuvle`, eu-north-1) används:

- Tabell `public.service_jobs` (id, created_at, transcript, jobs jsonb,
  image_path, total) med RLS: anon får insert + select.
- Publik storage-bucket `service` (anon insert, publik läsning).

## Prislistan

Prismodellen ligger i `assets/price-model/`. Hur den fungerar (filer, villkor,
sidor fram/bak, standardprodukter) och hur `lib/priceModelCsv.ts` regenereras
står i [`assets/price-model/README.md`](assets/price-model/README.md).

## AI-nycklar

Appen har inga AI-nycklar. Anropen till OpenAI, Claude och Jev går via
BikeOffice-servern (`/api/service-ai` i `../bikeoffice-sf-be/server`), som har
nycklarna och kräver inloggning och en rad i `service_staff`. `EXPO_PUBLIC_`-
variabler bäddas in i appbundeln, så lägg aldrig hemliga nycklar där.
