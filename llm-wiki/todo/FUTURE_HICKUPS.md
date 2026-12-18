## Bör åtgärdas:
Tubeless ärver "Hjulet av" från Hjul. Fyll på får alltså fortfarande kombinationsrabatten fast hjulet inte behöver tas av för den. 

- Ringklockan ("Montera övrigt") has no inspection point, so it doesn't show up on Besiktning.
- A finished (locked) Besiktning is never changed. This is so old jobs aren't rewritten when you open them.
- Removing a task from Mottagning: its line disappears, but the ⚠ mark it set stays on the point.
- Booking opened in Mottagning, customer with several bikes: "Välj cykel" opens. Picking a bike counts as a change, so it checks the booking in. Not tested on a booking.
- "Välj den här cykeln" in Jobb doesn't fill in the customer's earlier bike on a booking: you stay on the Jobb tab, and the chooser would pop up there.
- The first change to a booking in Mottagning sets the status `checked_in`, shown as "Drop-in", not "Mottagen". "Mottagen" is what "Mottagning klar" sets, and it locks the page, so staff would be locked out after their first edit.
- Very quick mouse clicks (under about 50 ms) on a suggestion in `SuggestInput`, e.g. a customer, are ignored on web: the list closes without picking. Enter and normal clicks work.

## MÅSTE ÅTGÄRDAS INNAN RELEASE
EnV-nycklarna borde ligga på servicesidan.