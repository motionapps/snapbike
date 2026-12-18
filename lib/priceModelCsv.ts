// Auto-generated from assets/price-model/*.csv and the cashier's export — run node scripts/generate-price-model.js
export const PRICE_MODEL_CSV = {
  parts: `part_id,parent_id,name,inspection_items,bidex_codes,nicknames
wheel,,Hjul,front:front-rim|rear:rear-rim,204060|204070|204020,align:hjuljustering|align:hjulriktning|align:centrering|align:skevt hjul|align:eker|build:hjulbygge|replace:hjulbyte|fälg
tire,wheel,Däck,front:front-tire|rear:rear-tire,204040,ytterdäck|cykeldäck|däckbyte
tubeless,tire,Tubeless,,204080|204090,slanglöst|refill:tätningsvätska|refill:sealant
tube,wheel,Slang,front:front-tire|rear:rear-tire,204050,punktering|punka|innerslang|cykelslang|slangbyte|laga däck
spokes,wheel,Ekrar,,204020,
hub,wheel,Nav/hjullager,front:front-hub|rear:rear-hub,204030,hjulnav|kullager|adjust:glapp i hjul
brake,,Broms,front:front-brake|rear:rear-brake,,adjust:bromsjustering|bleed:bromsluftning|bleed:avluftning|bleed:bromsvätska|bleed:bromsolja
brake_pads,brake,Bromsbelägg,,203070,bromsklossar|klossar|bromsgummi|bromsbackar
brake_disc,brake,Bromsskiva,,203050,bromsrotor|rotor
brake_cable,brake,Bromsvajer,mid-cables,203080,bromswire|bromskabel|bromslina
brake_lever,brake,Bromsok/handtag/reglage,,203060|203020,bromsgrepp|bromshandtag|bromsspak
drivetrain,,Drivlina,,,
chain,drivetrain,Kedja,drive-chain,202050,cykelkedja|replace:kedjebyte|adjust:kedjespänning|adjust:spänna kedja|clean_lube:kedjesmörjning|clean_lube:olja kedja
cassette,drivetrain,Kassett/frikrans,drive-cassette,202060,kugghjul|kuggkrans|bakdrev
jockey_wheels,drivetrain,Rulltrissor,drive-derailleur,202190,växeltrissor|växelhjul
chainring,drivetrain,Framdrev/klinga,drive-chainrings,202010,kugghjul|kedjeklinga|framklinga
crankset,drivetrain,Vevparti,drive-chainrings,202020,vevset|vevarmar
crank_arm,crankset,Vevarm,,202030|202020,pedalarm
bottom_bracket,drivetrain,Vevlager,drive-bb,202040|202140,vevaxel|vevlagerbyte|glapp i vev
pedals,drivetrain,Pedaler,drive-pedals,2023,trampor
derailleur,drivetrain,Växel,drive-derailleur,202110|202120,bakväxel|framväxel|adjust:växeljustering|adjust:ställa in växlar
derailleur_hanger,derailleur,Växelöra,,202099,växelhängare|växelfäste
hub_gear,drivetrain,Navväxel,rear-hub,202130,service:doppservice|adjust:växeljustering|adjust:ställa in växlar|internväxel
shifter,drivetrain,Växelreglage,mid-cables,202150,växelhandtag|växelspak|vridreglage
shift_cable,drivetrain,Växelvajer,mid-cables,202160,växelwire|växelkabel|växellina
cockpit,,Styrdel,mid-stem,,
handlebar,cockpit,Styre,,205010,cykelstyre|bockstyre
bar_tape,cockpit,Styrlinda,mid-bartape,205030,styrtejp|styrband
stem,cockpit,Styrstam,,205020,styrfäste
headset,cockpit,Styrlager,ground-headset,201050,headset|styrskålar|adjust:glapp i styre
grips,cockpit,Handtag,,205030,handgrepp|gummihandtag
frame,,Ram,mid-frame,,
saddle,frame,Sadel/sadelstolpe,mid-saddle,2060,cykelsadel|sits|sadelstång
kickstand,frame,Stöd,mid-kickstand,208040,cykelstöd|sidostöd|parkeringsstöd
accessories,,Tillbehör,mid-accessories,,
fender,accessories,Stänkskärm,,208010,stänkskärmar|skärmar|skvättskärm|stänkskydd
rack,accessories,Pakethållare,,208050,packhållare|bagagehållare
light,accessories,Belysning,,2070,ljus|lykta|lyktor|lampa|lampor|lyse|framlampa|baklampa|framlykta|baklykta
chain_guard,accessories,Kedjeskydd,,208020,kedjekåpa
skirt_guard,accessories,Kjolskydd,,208030,kjolnät|klädskydd
basket,accessories,Korg,,301450|301460,cykelkorg|varukorg
child_seat,accessories,Barnstol,,3010,barnsits|barnsadel|cykelstol
lock,accessories,Lås,,3015,cykellås|ramlås|open:borttappad nyckel|open:kapa lås|open:klippa lås
electric,,Elsystem,,2022,elfel|felkod|batteri|motorfel
display,electric,Display,,202230,skärm|cykeldator
other,,Övrigt,,,`,
  actions: `action_id,name
replace,Byt
adjust,Justera
clean_lube,Rengör/Smörj
align,Rikta
bleed,Lufta
build,Bygg
service,Service
mount,Montera
repair,Reparera
troubleshoot,Felsök
refill,Fyll på
open,Öppna`,
  prices: `part_id,action_id,conditions,label,price,has_product
tire,replace,,,299,true
tire,replace,position=both,,499,true
tire,replace,mounting=loose,,329,true
tubeless,mount,,,699,false
tubeless,refill,,,299,false
tube,replace,,,299,true
tube,replace,position=both,,499,true
tube,replace,mounting=loose,,229,true
tube,replace,item=trolley,,199,true
wheel,align,,,499,true
wheel,align,mounting=loose,,449,true
wheel,align,hub_motor=yes,,899,true
wheel,replace,,,399,true
wheel,build,,,1299,false
wheel,build,hub_motor=yes,,1599,false
hub,adjust,,,199,false
hub,replace,,,399,true
hub,service,position=front,,349,false
hub,service,position=rear;gears=external,,499,false
hub,service,position=rear;gears=hub|none,,499,false
brake,adjust,,,169,false
brake,bleed,,,399,false
brake_pads,replace,brake_type=disc,,249,true
brake_pads,replace,brake_type=rim,,169,true
brake_disc,replace,,,299,true
brake_disc,align,,,169,false
brake_cable,replace,position=front,,279,true
brake_cable,replace,position=rear,,329,true
brake_lever,replace,,,299,true
brake_lever,replace,brake_system=hydraulic,inkl. luftning,499,true
chain,replace,,,449,true
chain,replace,gears=external,,349,true
chain,replace,gears=hub|none,,399,true
chain,adjust,gears=hub|none,,199,false
chain,clean_lube,,,59,false
cassette,replace,gears=external,,359,true
jockey_wheels,replace,gears=external,,249,true
chainring,replace,,,329,true
crankset,replace,,,499,true
crank_arm,replace,,vänster sida,229,true
crank_arm,repair,,helsmidd fauber,799,true
bottom_bracket,replace,,,699,true
pedals,replace,,,169,true
derailleur,replace,gears=external,,429,true
derailleur,adjust,position=both;gears=external,,349,false
derailleur_hanger,replace,gears=external,,299,true
derailleur_hanger,align,gears=external,,259,false
hub_gear,adjust,gears=hub,,169,false
hub_gear,service,gears=hub,,699,false
hub_gear,replace,gears=hub,navinsats,599,true
shift_cable,replace,gears=hub,,299,true
shift_cable,replace,gears=external,,299,true
shift_cable,replace,bike_type=racer,,499,true
shifter,replace,,,369,true
shifter,replace,gears=hub,,399,true
shifter,replace,bike_type=racer,,599,true
shifter,replace,routing=internal,,549,true
handlebar,replace,,,499,true
handlebar,replace,bike_type=racer,,799,true
handlebar,replace,bike_type=racer;routing=internal,inkl. hydraulik,1699,true
bar_tape,replace,bike_type=racer,,329,true
stem,replace,,,249,true
headset,replace,,,349,true
headset,adjust,,,179,false
grips,replace,,,139,true
saddle,replace,,,149,true
kickstand,replace,,,249,true
kickstand,mount,,,159,true
fender,mount,fender_type=simple,,299,true
fender,mount,fender_type=complex,,399,true
fender,mount,fender_type=complex;position=both,inkl. demontering,449,true
fender,mount,fender_type=no_stays,,329,true
rack,mount,,,249,true
rack,mount,,inkl. demontering,349,true
light,mount,,,199,true
light,mount,dynamo=yes,,249,true
light,repair,,,299,false
light,troubleshoot,dynamo=yes,,229,false
chain_guard,mount,,utanpå,299,true
chain_guard,mount,,innanför vevlager,399,true
skirt_guard,mount,,,149,true
basket,mount,,,299,true
child_seat,mount,,,249,true
lock,mount,,,199,true
display,replace,electric=yes,,599,true
electric,troubleshoot,electric=yes,,999,false
lock,open,,+ 100 kr per klinga,449,false
other,repair,,gänginsats,400,false
other,mount,,kr per min minst 20 min,25,true
other,troubleshoot,,besiktning skadad cykel inkl. offert till försäkringsbolag,499,false`,
  standardProducts: `part_id,action_id,ean,quantity,auto,conditions
tube,replace,5707965236189,1,true,
wheel,align,387,1,true,
brake_pads,replace,4550170241810,1,true,brake_type=disc
brake_pads,replace,4524667096566,1,true,brake_type=rim
brake_cable,replace,4524667603115,1,true,
chain,replace,4715575897660,1,true,gears=hub|none
chain,replace,8717009362641,1,true,gears=hub|none
tire,replace,4026495720663,1,false,bike_type=standard|hybrid
tire,replace,4026495916288,1,false,bike_type=standard|hybrid
tire,replace,4026495822787,1,false,bike_type=standard|hybrid`,
  packages: `package_id,name,conditions,price,covers
basic_hub,Grundservice Fotbromsade cyklar,gears=hub|none,599,derailleur.adjust|brake.adjust|chain.clean_lube|hub.adjust|headset.adjust
basic_external,Grundservice Utanpåliggande växlar,gears=external,699,derailleur.adjust|brake.adjust|chain.clean_lube|hub.adjust|headset.adjust
basic_electric,Grundservice – Elcykel,electric=yes,1299,derailleur.adjust|brake.adjust|chain.clean_lube|hub.adjust|headset.adjust
extended_racer,Utökad Grundservice för Tävlings/Träningscyklar,bike_type=racer,1199,derailleur.adjust|brake.adjust|chain.clean_lube|hub.adjust|headset.adjust
cargo,Lådcykelservice,bike_type=cargo,1899,derailleur.adjust|brake.adjust|brake.bleed|chain.clean_lube|hub.adjust|headset.adjust
chain_cassette,Byte Kedja & kassett/frikrans,gears=external,599,chain.replace|cassette.replace
drivetrain,Byte drivlina (vevparti - kedja - kassett - rulltrissor och justering),gears=external,999,crankset.replace|chain.replace|cassette.replace|jockey_wheels.replace|derailleur.adjust`,
  addOns: `add_on_id,name,conditions,price,note
electric,Elcykel - tillägg,electric=yes,99,Grundservice på elcykel med navmotor fram/bak
full_chain_guard,Heltäckande kedjeskydd - tillägg,gears=hub|none,119,Cykel med heltäckande kedjeskydd
cargo,Lådcykeltillägg,bike_type=cargo,199,Låd-/lastcykel
cargo_electric,Tillägg – eldrift på låd-/lastcykel,bike_type=cargo,399,Låd-/lastcykel med eldrift
express,Expresstillägg (klart inom 1 tim),,99,Bara när personalen säger express eller klart inom en timme`,
  conditions: `condition,label
position=front,fram
position=rear,bak
position=both,fram+bak
mounting=loose,löst hjul
hub_motor=yes,navmotor
brake_type=disc,skivbroms
brake_type=rim,fälgbroms
brake_system=hydraulic,hydraulisk
dynamo=yes,dynamo
fender_type=simple,enkla
fender_type=complex,svårare
fender_type=no_stays,utan stag
routing=internal,intern dragning
gears=hub,navväxel
gears=external,utanpåliggande växlar
gears=none,oväxlad
electric=yes,elcykel
bike_type=racer,racer
bike_type=cargo,lådcykel
bike_type=standard,stadscykel
bike_type=hybrid,hybridcykel
item=trolley,barnvagn
item=part,lös del`,
  requirements: `part_id,action_id,requires,message
brake,bleed,brake_system=hydraulic,Cykeln har {brake} {side}. Det går inte att lufta en {brake}. Byt till rätt typ.`,
};

/** The standard products in the cashier, by EAN. */
export const CASHIER_PRODUCTS: Record<
  string,
  { name: string; price: number; articleNumber: string }
> = {
  "387": {
    "name": "Ekrar vid riktning - per st",
    "price": 33,
    "articleNumber": "387"
  },
  "4715575897660": {
    "name": "KMC Chain Z1 Wide Silver, 1/2x1/8",
    "price": 169,
    "articleNumber": "BZ1WNP112"
  },
  "4026495916288": {
    "name": "SCHWALBE Green Marathon Non folding",
    "price": 599,
    "articleNumber": "11159393"
  },
  "4026495822787": {
    "name": "SCHWALBE Road Cruiser Non folding tire",
    "price": 399,
    "articleNumber": "11101305"
  },
  "4026495720663": {
    "name": "Schwalbe Marathon Plus 37-622",
    "price": 699,
    "articleNumber": "11100769"
  },
  "4550170241810": {
    "name": "Shimano Skivbromsbelägg B05S Resin 1 par",
    "price": 149,
    "articleNumber": "EBPB05SRXA"
  },
  "8717009362641": {
    "name": "Bakdrev Nexus 18T, 1 styck, silver",
    "price": 99,
    "articleNumber": "RSMGEAR18S"
  },
  "4524667603115": {
    "name": "Bromsvajer MTB rostfri 100st, 1,6x2050mm",
    "price": 69,
    "articleNumber": "Y80098551"
  },
  "4524667096566": {
    "name": "Bromskloss LX/Deore 1 par, M70T3, med mutter",
    "price": 89,
    "articleNumber": "Y8BM9810A"
  },
  "5707965236189": {
    "name": "Slang Bike Attitude 700 x 35/43Dv 40mm",
    "price": 99,
    "articleNumber": "J170035L"
  }
};
