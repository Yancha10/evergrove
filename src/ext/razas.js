// Razas y variedades de cada animal
// ------------------------------------------------------------------------------
// Cada línea: Nombre=Nombre en inglés|cuerpo colores extras
//   cuerpo  = tamaño (0-4), complexión (e n r a), orejas o cabeza, cola, pelo (c m l r s), dibujo
//   colores = principal, segundo y claro, con las letras de TONOS
//   extras  = ojos (letra de OJOS) · «-» chato · «+» hocico largo · «<» patas cortas · «>» patas largas
// El aspecto es orientativo: la figura es de cuento, y todo se puede cambiar después.
// Se guarda en el recuerdo como «breed» (el nombre) y «aspecto» (la figura); «species» sigue igual.
// ------------------------------------------------------------------------------
(function () {
  const E = globalThis.Evergrove;
  if (!E) return;
  const TONOS = {
    N: `#25222a`, A: `#565d69`, G: `#8b8d94`, g: `#bfc1c6`, W: `#f6f1e6`, K: `#ecd9b0`, D: `#d9a55c`, C: `#c98f52`, F: `#b5672e`, R: `#a04c2a`, B: `#7a4a2f`, H: `#4c2f22`, L: `#b3a09a`, P: `#e0b3a2`,
    Y: `#f2c93e`, O: `#ee8a35`, E: `#cf3a32`, V: `#5fa048`, J: `#8a9650`, X: `#6f7a58`, T: `#2f9b93`, Z: `#3f7cc4`, S: `#8fc4e0`, M: `#7a5aa8`,
  };
  const COMP = { e: `esbelto`, n: `normal`, r: `robusto`, a: `alargado` },
    PELO = { c: `corto`, m: `medio`, l: `largo`, r: `rizado`, s: `sin` },
    DIBUJO = { ".": `liso`, p: `pecho`, k: `calcetines`, f: `cara`, a: `antifaz`, b: `hocico`, o: `parche`, m: `manchas`, s: `montura`, t: `tricolor`, i: `atigrado`, h: `husky`, u: `fuego`, e: `merle`, d: `moteado`, q: `puntos`, y: `carey`, x: `mitad`, j: `mejillas`, r: `rayas`, "=": `cebra` },
    OJOS = { z: `azules`, a: `ambar`, v: `verdes`, c: `cobre`, m: `marrones`, y: `amarillos`, r: `rosados` };
  const PIEZAS = {
    perro: [{ c: `caidas`, e: `erguidas`, s: `semi`, l: `largas` }, { l: `larga`, e: `enroscada`, c: `corta`, p: `plumero`, s: `sin` }],
    gato: [{ e: `erguidas`, d: `dobladas`, g: `grandes`, p: `penachos` }, { l: `larga`, t: `tupida`, c: `corta`, s: `sin` }],
    conejo: [{ e: `erguidas`, c: `caidas`, o: `cortas` }, { p: `pompon` }],
    roedor: [{ r: `redondas`, p: `pequenas` }, { f: `fina`, t: `tupida`, s: `sin` }],
    huron: [{ r: `redondas` }, { l: `larga`, t: `tupida` }],
    caballo: [{ e: `erguidas`, l: `largas` }, { l: `larga`, c: `corta` }],
    pajaro: [{ s: `sin`, c: `cresta`, m: `mono` }, { c: `corta`, l: `larga`, a: `abanico` }],
    pez: [{ c: `cortas`, v: `velo` }, { a: `abanico`, v: `velo`, h: `horquilla` }],
    tortuga: [{ s: `sin` }, { c: `corta` }],
  };
  const DATOS = {
    perro: `
Mestizo=Mixed breed|2nclcp CBK
Affenpinscher|0nscl. NNA -
Akita americano=American Akita|3reemh FNW
Akita inu|3neemp FRW
Alaskan malamute|4repmh ANW
American bully|2rscck AAW -
American staffordshire terrier|2rslcp GAW
Azawakh|3esLck CBW +>
Barbet|2nclr. NNA
Basenji|1eeeck RFW
Basset hound|2rllct FNW +<
Beagle|1ncLct FNW
Beauceron|4neLcu NNF +
Bedlington terrier|1ecLr. gGW +
Bichón boloñés=Bolognese|0nclr. WKW
Bichón frisé=Bichon Frise|0ncpr. WWW
Bichón habanero=Havanese|0ncplp KCW
Bichón maltés=Maltese|0ncpl. WWW
Bloodhound|3rllcs FNF +
Border collie|2nsplf NNW
Border collie merle=Merle Border Collie|2nsple gAW z
Border terrier|0nclmu CHC
Borzoi|4esplm WCW +>
Boston terrier|1neccf NNW -
Bóxer=Boxer|3nsccb FNW -
Boyero de Berna=Bernese Mountain Dog|4rcplt NNW
Boyero de Flandes=Bouvier des Flandres|3rscl. ANA
Braco alemán=German Shorthaired Pointer|3nlccd WHW +
Braco de Weimar=Weimaraner|3nlcc. LGg +a
Braco húngaro=Vizsla|3elLc. FRC +a
Briard|3nclL. CDK
Bulldog americano=American Bulldog|3rslcm WCW -
Bulldog francés=French Bulldog|1reccp CHW -
Bulldog francés azul=Blue French Bulldog|1reccp AGW -
Bulldog inglés=English Bulldog|2rsccm WFW -
Bullmastiff|4rclcb CNC -
Bull terrier|2relco WNW +
Cairn terrier|0nelm. DBK
Cane corso|4rslc. NAG -
Caniche=Poodle|1ecpr. WKW +
Caniche toy=Toy Poodle|0ecpr. FCC
Cavalier king Charles spaniel|0nlplm WFW -
Chihuahua|0eelcp CBK -
Chihuahua de pelo largo=Long-haired Chihuahua|0eeplp KCW -
Chow chow|2reel. FRD -
Cocker spaniel americano=American Cocker Spaniel|1nlcl. DCK
Cocker spaniel inglés=English Cocker Spaniel|1nlcl. DFD
Collie de pelo largo=Rough Collie|3nsplf CNW +
Corgi galés de Cardigan=Cardigan Welsh Corgi|1aepmf NAW <
Corgi galés de Pembroke=Pembroke Welsh Corgi|1aecmf CFW <
Coton de Tuléar|0ncpl. WKW
Crestado chino=Chinese Crested|0eeps. PAP
Crestado rodesiano=Rhodesian Ridgeback|3ncLcs CFK
Dálmata=Dalmatian|3nclcd WNW
Doberman=Dobermann|3eecCu NNF +
Dogo argentino|4rslc. WWW
Dogo de Burdeos=Dogue de Bordeaux|4rclc. FRC -
Epagneul bretón=Brittany|2ncclm WCW
Eurasier|2neelp CNK
Fila brasileiro|4rllci CNC
Fox terrier|1nslrm WNC +
Foxhound inglés=English Foxhound|3nclct CNW +
Galgo afgano=Afghan Hound|3elllb DNC +>
Galgo español=Spanish Greyhound|3eslci CBW +>
Galgo inglés=Greyhound|3esLcp GAW +>
Galgo italiano=Italian Greyhound|0eslc. GAg +>
Golden retriever|3ncpl. DCK
Gos d'atura català=Catalan Sheepdog|2ncLl. DGK
Gran boyero suizo=Greater Swiss Mountain Dog|4rclct NNW
Gran danés=Great Dane|4eslcb CNC >
Gran danés arlequín=Harlequin Great Dane|4eslcm WNW >z
Grifón de Bruselas=Brussels Griffon|0nscm. FRC -
Husky siberiano=Siberian Husky|3nepmh NAW z
Husky siberiano gris=Grey Siberian Husky|3nepmh GAW z
Husky siberiano rojo=Red Siberian Husky|3nepmh FRW z
Jack russell terrier|0nsccm WCW
Keeshond|2reelh GNg
Komondor|4rclr. WKW
Kuvasz|4rcpl. WWW
Labrador retriever|3rclc. DCK
Labrador chocolate=Chocolate Labrador|3rclc. BHC
Labrador negro=Black Labrador|3rclc. NNA
Lagotto romagnolo|1nclrm KBW
Laika|2neemf NNW
Lebrel irlandés=Irish Wolfhound|4eslm. GAg +>
Leonberger|4rcplb CNK
Lhasa apso|0nlplp DCW
Mastín del Pirineo=Pyrenean Mastiff|4rcplm WGW
Mastín español=Spanish Mastiff|4rclmb CNC
Mastín inglés=English Mastiff|4rclcb CNC -
Mastín napolitano=Neapolitan Mastiff|4rclc. AGG -
Mastín tibetano=Tibetan Mastiff|4rcplu NNF
Montaña de los Pirineos=Great Pyrenees|4rcpl. WKW
Papillón=Papillon|0eeplm WFW
Pastor alemán=German Shepherd|3nelms CNC +
Pastor alemán negro=Black German Shepherd|3nelm. NNA +
Pastor australiano=Australian Shepherd|2nscle GNW z
Pastor australiano tricolor=Tricolour Australian Shepherd|2nsclt NNW
Pastor belga groenendael=Belgian Groenendael|3nepl. NNA +
Pastor belga malinois=Belgian Malinois|3eelcb CNC +
Pastor belga tervueren=Belgian Tervuren|3neplb FNC +
Pastor blanco suizo=White Swiss Shepherd|3nepm. WKW +
Pastor de Anatolia=Anatolian Shepherd|4rcEcb KNK
Pastor de los Pirineos=Pyrenean Shepherd|1eslLp DGK
Pastor de Shetland=Shetland Sheepdog|1nsplf CNW +
Pastor ganadero australiano=Australian Cattle Dog|2relcu GAC
Pastor garafiano=Garafiano Shepherd|3nspl. DFK
Pastor vasco=Basque Shepherd|2nclmp CFK
Pequinés=Pekingese|0rlplb DNK -<
Perdiguero de Burgos|3rllcd WHW
Perro de agua español=Spanish Water Dog|2nclrp BHW
Perro de agua portugués=Portuguese Water Dog|2nclrp NNW
Perro de agua francés=French Water Dog|2nclr. BHC
Perro lobo checoslovaco=Czechoslovakian Wolfdog|3eepmh GAg +a
Perro majorero=Majorero|2rslci BNW
Perro sin pelo del Perú=Peruvian Hairless Dog|2eels. APG +
Pinscher miniatura=Miniature Pinscher|0eeccu NNF
Pit bull terrier|2nslcp FBW
Podenco andaluz=Andalusian Hound|2eelck CFW +
Podenco canario=Canarian Warren Hound|3eelck FRW +
Podenco ibicenco=Ibizan Hound|3eelcm WCW +>
Podenco gallego=Galician Hound|2eelc. CFK +
Pointer inglés=English Pointer|3ncLcm WBW +
Pomerania=Pomeranian|0nepl. OCK
Pomerania blanco=White Pomeranian|0nepl. WKW
Presa canario|4rslci CNC -
Pug o carlino=Pug|0rcecb KNK -
Puli|1nceR. NNA
Ratonero bodeguero andaluz=Andalusian Rat Hunting Dog|0escct WNF
Ratonero valenciano=Valencian Terrier|0eeccu NNF
Rottweiler|4rclcu NNF
Sabueso español=Spanish Hound|2nllcm WFW +
Saluki|3ellmp KDW +>
Samoyedo=Samoyed|3nepl. WWW
San Bernardo=Saint Bernard|4rcplm WFW
Schnauzer gigante=Giant Schnauzer|4nscm. NNA
Schnauzer mediano=Standard Schnauzer|2nscmp GAg
Schnauzer miniatura=Miniature Schnauzer|0nscmp GAW
Scottish terrier|0relm. NNA <
Setter inglés=English Setter|3nlpld WAW +
Setter irlandés=Irish Setter|3elpl. RFR +
Shar pei|2rcec. CFK -
Shiba inu|1neecp CFW
Shiba inu negro y fuego=Black and Tan Shiba Inu|1neecu NNC
Shih tzu|0nlplp KGW -
Spitz alemán=German Spitz|1nepl. WKW
Spitz japonés=Japanese Spitz|1nepl. WWW
Springer spaniel inglés=English Springer Spaniel|2nlclm WBW
Staffordshire bull terrier|1rslcp GAW -
Teckel o perro salchicha=Dachshund|0allcu NNF +<
Teckel de pelo largo=Long-haired Dachshund|0alllu FRC +<
Terranova=Newfoundland|4rcpl. NNA
Terrier blanco=West Highland White Terrier|0nelm. WWW
Terrier tibetano=Tibetan Terrier|1nlplp WGW
Vallhund sueco=Swedish Vallhund|1aecmh GAg <
Whippet|2eslcp LGW +>
Xoloitzcuintle|2eels. ANG +
Yorkshire terrier|0eeclu ACC`,
    gato: `
Común europeo=European Shorthair|2nelci GNg v
Gato atigrado=Tabby|2nelci DBK v
Gato naranja=Orange tabby|2nelci OFK a
Gato negro=Black cat|2nelc. NNA y
Gato blanco=White cat|2nelc. WWW z
Gato blanco y negro=Tuxedo cat|2nelcf NNW v
Gata tricolor=Calico|2nelct WOW v
Gata carey=Tortoiseshell|2nelcy NOF a
Gato gris=Grey cat|2nelc. GAg y
Gato de pelo largo=Domestic Longhair|2netli BNK v
Abisinio=Abyssinian|1eglc. FBC v
American curl|2nptmp CBW a
American shorthair|2relci gNg v
American wirehair|2relri GAW a
Angora turco=Turkish Angora|1eetl. WWW z
Australian mist|2nelcd KCW v
Azul ruso=Russian Blue|2eelc. GAg v
Balinés=Balinese|1eetlq KHK z
Bengalí=Bengal|2nelcd CHK v
Bobtail americano=American Bobtail|3recmi BNK a
Bobtail japonés=Japanese Bobtail|1eeccm WNW a
Bobtail kuriliano=Kurilian Bobtail|2recmi GAW a
Bombay|2nelc. NNN c
Bosque de Noruega=Norwegian Forest Cat|4rptli GNW v
Bosque de Noruega negro y blanco=Black and White Norwegian Forest Cat|4rptlf NNW v
British longhair|3retl. GAg c-
British shorthair|3relc. GAg c-
British shorthair dorado=Golden British Shorthair|3relci DBK v-
Burmés=Burmese|2relcq BHC y
Burmilla|2nelc. gGW v
Chartreux|3relc. GAg c
Chausie|3eglci CBK a
Cornish rex|1eglr. WKW a
Cymric|2resli GNW a
Devon rex|0eglr. LGW a-
Donskoy|1egls. PLP z
Exótico de pelo corto=Exotic Shorthair|2retcp DCK c-
Fold escocés=Scottish Fold|2rdlc. GAg c-
German rex|2nelr. GAW a
Habana=Havana Brown|1eglc. BHC v
Highland fold|2rdtl. GAg c-
Himalayo=Himalayan|2retlq KHW z-
Javanés=Javanese|1egtl. BHC v
Khao manee|1eelc. WWW za
Korat|1eelc. AGG v
LaPerm|1eetri CBK v
Lykoi|1eelm. ANG y
Maine coon|4rptli BNW a
Maine coon gris=Blue Maine Coon|4rptl. GAW a
Manx|2resci CBW a
Mau egipcio=Egyptian Mau|1eelcd gNg v
Minuet|0retlp WCW c-<
Munchkin|0nelci OFW a<
Nebelung|2eetl. GAg v
Neva masquerade|3retlq KAW z
Ocicat|2eelcd KBK a
Ojos azules|2nelcf GAW z
Oriental de pelo corto=Oriental Shorthair|1eglc. HNB v
Persa=Persian|2retl. WWW c-
Persa chinchilla=Chinchilla Persian|2retl. gWW v-
Persa gris=Blue Persian|2retl. GAg c-
Peterbald|1egls. PLP v
Pixie-bob|3rpcmd BNK a
Ragamuffin|3retlp gGW z
Ragdoll|3retlq KBW z
Ragdoll azul=Blue Ragdoll|3retlq WGW z
Sagrado de Birmania=Birman|2netlq KBW z
Savannah|3eglcd DNK v>
Selkirk rex|2retr. KCW c
Serengeti|2eglcd DNK v>
Siamés=Siamese|1eglcq KHK z
Siamés azul=Blue Point Siamese|1eglcq WAW z
Siberiano=Siberian|3retli GNW v
Singapura|0eglc. CBK v
Snowshoe|2nelcq KBW z
Sokoke|1eelci CHK a
Somalí=Somali|1egtl. FBC v
Sphynx|1egls. PLP z
Sphynx negro=Black Sphynx|1egls. ANA y
Thai|2nelcq KHK z
Tonkinés=Tonkinese|2nelcq CHC z
Toyger|2nelci ONK a
Van turco=Turkish Van|3netlm WOW a`,
    conejo: `
Conejo común=Common rabbit|2nepcp CBW
Alaska|2nepc. NNA
Angora francés=French Angora|3repl. WKW
Angora inglés=English Angora|1repl. WWW
Arlequín=Harlequin|2nepcy NOD
Azul de Viena=Vienna Blue|3repc. AGG
Belier enano=Holland Lop|0rcpcp CBW -
Belier francés=French Lop|4rcpcp CBK -
Belier inglés=English Lop|3nCpcp CBW
Belier de Cachemira=Cashmere Lop|1rcplp DCK
Beveren|3repc. GAg z
Blanco de Hotot=Blanc de Hotot|2repc. WWW
Blanco de Nueva Zelanda=New Zealand White|3repc. WWW r
Blanco de Viena=Vienna White|3repc. WWW z
Cabeza de león=Lionhead|0roplp DCK
Californiano=Californian|3repcq WNW r
Chinchilla|2nepcp GNW
Champaña de Argent=Champagne d'Argent|3repc. gAg
Enano hotot=Dwarf Hotot|0ropc. WWW -
Enano holandés=Netherland Dwarf|0ropcp CBK -
Enano de color=Coloured Dwarf|0ropc. GAg -
Fox plateado=Silver Fox|3repcp NNg
Gigante de Flandes=Flemish Giant|4repcp CBK
Gigante de España=Spanish Giant|4repcp CBK
Gigante mariposa=Checkered Giant|4repcd WNW
Havana|1repc. HNB
Himalayo=Himalayan|1nepcq WNW r
Holandés=Dutch|1repcx NNW
Holandés azul=Blue Dutch|1repcx AAW
Jersey wooly|0roplp GAW -
Leonado de Borgoña=Burgundy Fawn|3repcp CFK
Liebre belga=Belgian Hare|3eepcp RHK >
Mariposa inglés=English Spot|2nepcd WNW
Mini lop|1rcpcm WCW -
Mini rex|1ropcp LGW
Negro y fuego=Black and Tan|1nepcu NNF
Polaco=Polish|0nopc. WWW z
Rex|3repcm WCW
Rex castor=Castor Rex|3repcp BHK
Satinado=Satin|3repc. DCK
Teddy enano=Dwarf Teddy|0ropl. KCW -
Turingia=Thuringian|3repca DHK`,
    pajaro: `
Canario=Canary|1nscc. YYY
Canario rojo=Red Factor Canary|1nscc. OEO
Canario blanco=White Canary|1nscc. WWW
Canario timbrado español=Spanish Timbrado|1nsccp JXY
Canario moñudo=Crested Canary|1nmcc. YJY
Periquito australiano verde=Green Budgerigar|1nslcr VNY
Periquito australiano azul=Blue Budgerigar|1nslcr SNW
Periquito australiano amarillo=Yellow Budgerigar|1nslc. YYV
Periquito inglés=English Budgerigar|2nslcr SAW
Ninfa gris=Grey Cockatiel|2nclcj GOg
Ninfa perlada=Pearl Cockatiel|2nclcj KOG
Ninfa lutina=Lutino Cockatiel|2nclcj WOY
Ninfa blanca=White-faced Cockatiel|2nclc. GAW
Agapornis roseicollis=Peach-faced Lovebird|1nsccj VOS
Agapornis fischeri=Fischer's Lovebird|1nsccp VVO
Agapornis personata=Masked Lovebird|1nsccp VNY
Agapornis azul=Blue Lovebird|1nsccp SZW
Loro gris africano=African Grey Parrot|3nsccp GEg
Amazona de frente azul=Blue-fronted Amazon|3nsccj VSY
Amazona de nuca amarilla=Yellow-naped Amazon|3nsccj VYV
Cotorra argentina=Monk Parakeet|2nslcp VZg
Cotorra de Kramer=Rose-ringed Parakeet|2nslc. VVE
Cotorra de Kramer azul=Blue Rose-ringed Parakeet|2nslc. SSg
Conuro del sol=Sun Conure|2nslcp OVY
Conuro de mejillas verdes=Green-cheeked Conure|1nslcp VEE
Conuro jandaya=Jandaya Conure|2nslcp YVO
Cacatúa blanca=White Cockatoo|3nccc. WWW
Cacatúa de moño amarillo=Sulphur-crested Cockatoo|3nccc. WYW
Cacatúa rosada=Galah|3ncccp PGP
Guacamayo azul y amarillo=Blue-and-yellow Macaw|4nslcp ZZY
Guacamayo rojo=Scarlet Macaw|4nslcr EZE
Guacamayo jacinto=Hyacinth Macaw|4nslcj ZYZ
Eclectus macho=Male Eclectus|3nsccj VOV
Eclectus hembra=Female Eclectus|3nsccp EMM
Rosella|2nslcr EZY
Lori arcoíris=Rainbow Lorikeet|2nslcp ZVO
Caique|2nsccp WVO
Loro senegalés=Senegal Parrot|2nsccp VGO
Pionus|2nsccp VZZ
Forpus|0nscc. VZV
Kakariki|1nslcj VEV
Catita enana=Lineolated Parakeet|0nsccr VNJ
Bengalí del Japón=Society Finch|0nsccp BHW
Diamante mandarín=Zebra Finch|0nsccj gOW
Diamante de Gould=Gouldian Finch|0nslcp VEM
Isabelita=Java Sparrow|0nsccj GWg
Jilguero=European Goldfinch|0nsccr CNW
Verderón=Greenfinch|0nscc. JYJ
Pardillo=Linnet|0nsccp BHE
Pinzón=Chaffinch|0nsccr PAP
Camachuelo=Bullfinch|0nsccp GNE
Ruiseñor del Japón=Red-billed Leiothrix|0nsccp XOY
Gorrión=House Sparrow|0nsccr BHg
Mirlo=Blackbird|2nslc. NNN
Estornino=Starling|1nsccr NMN
Mainate=Hill Myna|2nsccj NYN
Urraca=Magpie|2nslcp NTW
Cuervo=Raven|3nslc. NNN
Grajilla=Jackdaw|2nsccj NGN
Paloma doméstica=Domestic Pigeon|2nsacr GAg
Paloma mensajera=Homing Pigeon|2nsacr GAT
Paloma blanca=White Dove|2nsac. WWW
Tórtola=Turtle Dove|2nsacp KLP
Tórtola diamante=Diamond Dove|0nslcr gAW
Codorniz=Quail|1nsccr CHK
Codorniz china=King Quail|0nsccp AFR
Gallina ponedora=Laying Hen|3rcaC. RFC
Gallina blanca=White Hen|3rcac. WWW
Gallina de Mos=Mos Hen|3rcacp FNF
Gallina castellana negra=Black Castilian Hen|3rcac. NNN
Gallina brahma=Brahma Hen|4rcacr WNW
Gallina sedosa=Silkie|2rmac. WWW
Gallina araucana=Araucana|3rmacp CHD
Gallina pita pinta=Pita Pinta Hen|3rcacr NWW
Gallina enana=Bantam|1rcacp FND
Gallo=Rooster|4rclcp FTD
Pato común=Domestic Duck|3rsccp BHg
Pato azulón=Mallard|3rsccp GVB
Pato blanco=White Duck|3rscc. WWW
Pato mandarín=Mandarin Duck|2rccCp OZW
Pato corredor indio=Indian Runner Duck|3escc. KCW
Ganso=Goose|4rsccp gGW
Cisne=Swan|4nscc. WWW
Pavo=Turkey|4rsacr NRB
Pavo real=Peacock|4nclcp ZVT
Pintada=Guinea Fowl|3rsccr AgA
Faisán=Pheasant|3nslcr FBR
Cernícalo=Kestrel|1nslcr FAK
Halcón=Falcon|3nsccp AAK
Águila de Harris=Harris's Hawk|4nslcp HRH
Búho=Owl|3rmccr CHK
Lechuza=Barn Owl|3nsccp DGW
Mochuelo=Little Owl|1rsccr BKK
Autillo=Scops Owl|0nmccr GHg
Cárabo=Tawny Owl|3rsccr BHK
Tucán=Toucan|3nsccp NNW`,
    roedor: `
Hámster sirio=Syrian Hamster|1nrscp CFW
Hámster sirio de pelo largo=Long-haired Syrian Hamster|1rrslp DCW
Hámster sirio crema=Cream Syrian Hamster|1nrsc. KDW
Hámster sirio negro=Black Syrian Hamster|1nrscp NNW
Hámster panda|1nrscx NNW
Hámster ruso=Winter White Dwarf Hamster|0rpscs gGW
Hámster campbell=Campbell's Dwarf Hamster|0rpscp LGW
Hámster perla=Pearl Hamster|0rpscs WgW
Hámster roborowski=Roborovski Hamster|0npscp CDW
Hámster chino=Chinese Hamster|0erfcs BHW
Cobaya americana=American Guinea Pig|3rpsct FNW
Cobaya abisinia=Abyssinian Guinea Pig|3rpsrt CNW
Cobaya peruana=Peruvian Guinea Pig|3rpslt WCW
Cobaya sheltie=Silkie Guinea Pig|3rpslp CBW
Cobaya coronet=Coronet Guinea Pig|3rpslp DBW
Cobaya texel=Texel Guinea Pig|3rpsrp CBW
Cobaya merino=Merino Guinea Pig|3rpsrp WKW
Cobaya alpaca=Alpaca Guinea Pig|3rpsr. BHC
Cobaya teddy=Teddy Guinea Pig|3rpsrp CNK
Cobaya rex=Rex Guinea Pig|3rpsr. DCK
Cobaya crestada=Crested Guinea Pig|3rpscf FNW
Cobaya himalaya=Himalayan Guinea Pig|3rpscq WNW r
Cobaya holandesa=Dutch Guinea Pig|3rpscx NNW
Cobaya dálmata=Dalmatian Guinea Pig|3rpscd WNW
Cobaya skinny=Skinny Pig|3rpss. PAP
Rata doméstica=Fancy Rat|2erfcp BHW
Rata encapuchada=Hooded Rat|2erfcx NNW
Rata blanca=White Rat|2erfc. WWW r
Rata azul=Blue Rat|2erfc. AGg
Rata siamesa=Siamese Rat|2erfcq KHK
Rata dumbo=Dumbo Rat|2erfcp GAW
Rata rex=Rex Rat|2erfr. CBK
Rata sin pelo=Hairless Rat|2erfs. PPP
Ratón doméstico=Fancy Mouse|0erfcp BHK
Ratón blanco=White Mouse|0erfc. WWW r
Ratón espinoso=Spiny Mouse|0nrfcp CGW
Jerbo de Mongolia=Mongolian Gerbil|1ertcp CHW
Jerbo negro=Black Gerbil|1ertc. NNA
Jerbo blanco=White Gerbil|1ertc. WKW
Jerbo de cola gorda=Fat-tailed Gerbil|0npfcp KCW
Chinchilla gris=Grey Chinchilla|2rrtmp GAW
Chinchilla beige=Beige Chinchilla|2rrtmp KLW
Chinchilla blanca=White Chinchilla|2rrtm. WgW
Chinchilla ébano=Ebony Chinchilla|2rrtm. NNA
Degú=Degu|2nrtcp BHK
Ardilla coreana=Siberian Chipmunk|1eptci CHW
Ardilla común=Red Squirrel|2eptcp RFW
Ardilla de Richardson=Richardson's Ground Squirrel|2nptcp DBK
Perrito de la pradera=Prairie Dog|3rptcp CBK
Lirón=Dormouse|0nrtca GNW
Erizo africano=African Pygmy Hedgehog|1rrscp BHK
Petauro del azúcar=Sugar Glider|1ertcs GNW`,
    huron: `
Hurón sable=Sable Ferret|2nrtca BHK
Hurón albino=Albino Ferret|2nrtc. WKW r
Hurón blanco de ojos oscuros=Dark-eyed White Ferret|2nrtc. WWW
Hurón champán=Champagne Ferret|2nrtca KCW
Hurón chocolate=Chocolate Ferret|2nrtca BHW
Hurón canela=Cinnamon Ferret|2nrtca CFK
Hurón negro=Black Ferret|2nrtc. NNA
Hurón sable negro=Black Sable Ferret|2nrtca HNK
Hurón plateado=Silver Ferret|2nrtcp gGW
Hurón panda=Panda Ferret|2nrtcf BHW
Hurón blaze=Blaze Ferret|2nrtcf HNW
Hurón mitt=Mitt Ferret|2nrtck BHW
Hurón siamés=Siamese Ferret|2nrtcq KBW
Hurón de angora=Angora Ferret|2nrtla BHK`,
    caballo: `
Pura raza española=Andalusian|3nelc. gGW
Pura raza gallega=Galician Pony|1relm. BNC
Caballo asturcón=Asturcón Pony|1relm. HNH
Pottoka|1relmp HNW
Caballo menorquín=Menorquín|3nelc. NNN
Caballo mallorquín=Mallorquín|3nelc. NNN
Caballo losino=Losino|1nelc. NNN
Caballo de las Retuertas=Retuertas Horse|2nelcq BNB
Pura sangre inglés=Thoroughbred|3eelcq BNB >
Pura sangre árabe=Arabian|2eelcf RNW
Árabe tordo=Grey Arabian|2eelc. gGW
Hispano-árabe|2eelcf CKW
Anglo-árabe|3eelcf FRW
Lusitano|3nelc. gGW
Lipizzano=Lipizzaner|3relc. WgW
Appaloosa|2nelcd BWW
Knabstrupper|3nelcd WNW
Paint horse|2relcm FWW
Pinto|2nelcm WBW
Cuarto de milla=Quarter Horse|2relck FRW
Mustang|2nelcq DNK
Criollo|2relcq DHK
Paso fino|2eelc. BNB
Paso peruano=Peruvian Paso|2nelck CKW
Mangalarga marchador|3nelc. gAW
Morgan|2relc. HNH
Palomino|2nelcf DWW
Akhal-teké=Akhal-Teke|3eecc. DCK >
Hannoveriano=Hanoverian|4nelck BNW
Oldenburgo=Oldenburg|4nelck HNW
Holsteiner|4nelc. BNB
Trakehner|4nelcf RRW
Sangre caliente holandés=Dutch Warmblood|4nelck BNW
Silla francés=Selle Français|4nelcf RRW
Percherón=Percheron|4relm. gAg
Bretón=Breton|3recmf FKW
Ardenés=Ardennes|4recmf RNW
Frisón=Friesian|4relm. NNN
Shire|4relmk NNW
Clydesdale|4relmk BNW
Gypsy cob|3rellm WNW
Suffolk punch|4relc. RRC
Belga de tiro=Belgian Draught|4relmf DWW
Fiordo=Fjord Horse|1relcq KNK
Haflinger|1relmf CWW
Islandés=Icelandic Horse|1rellp BKW
Caballo de Przewalski=Przewalski's Horse|2recmq DHK
Camargués=Camargue|1relm. WgW
Merens|1relm. NNN
Bardigiano|1relm. HNB
Poni shetland=Shetland Pony|0rellm WBW <
Poni shetland negro=Black Shetland Pony|0rell. NNN <
Poni galés=Welsh Pony|1nelm. gGW
Poni connemara=Connemara Pony|1nelm. gGW
Poni new forest=New Forest Pony|1nelm. BNB
Poni exmoor=Exmoor Pony|1relmp BHK
Poni dartmoor=Dartmoor Pony|1relm. BNB
Poni highland=Highland Pony|1relm. GAg
Falabella|0eelmm WHW
Caballo miniatura=Miniature Horse|0nelm. CKW
Burro común=Donkey|1nllcp GAW
Burro zamorano-leonés=Zamorano-Leonés Donkey|2rllLp HNK
Burro catalán=Catalan Donkey|2nlccp HNK
Burro andaluz=Andalusian Donkey|2nlccp gGW
Burro majorero=Majorero Donkey|0nlccp GAW
Burro fariñeiro=Fariñeiro Donkey|0nlccp HBK
Burro enano=Miniature Donkey|0nlccp GAW <
Mula=Mule|3nlccp BHK
Cebra=Zebra|2necc= WNW`,
    pez: `
Goldfish o carpín dorado=Goldfish|1nchcp OOK
Cometa=Comet Goldfish|1nchc. OOO
Sarasa=Sarasa Comet|1nchcm WEW
Shubunkin|1nchcd SNO
Cola de velo=Veiltail|1nvvcp OEK
Oranda|1nvvcm WEW
Ranchu|1ncacp OEK
Telescopio negro=Black Moor|1nvvc. NNN
Ryukin|1nvvcm WOW
Cabeza de león=Lionhead Goldfish|1ncacp OEW
Ojos de burbuja=Bubble Eye|1ncvcp OOK
Koi kohaku|3ncacm WEW
Koi sanke|3ncacm WEN
Koi showa|3ncacm NEW
Koi ogon|3ncac. YYK
Koi asagi|3ncacp SAO
Koi tancho|3ncacp WEW
Betta azul=Blue Betta|0nvvc. ZTZ
Betta rojo=Red Betta|0nvvc. EEE
Betta blanco=White Betta|0nvvc. WWW
Betta negro=Black Betta|0nvvc. NAN
Betta koi|0nvvcm WEN
Betta mármol=Marble Betta|0nvvcm WZW
Betta media luna=Halfmoon Betta|0nvvc. TZT
Betta doble cola=Double-tail Betta|0nvhc. MEM
Guppy|0ncvcp gOS
Guppy cobra|0ncvcr YNO
Molly negro=Black Molly|0ncac. NNN
Molly dálmata=Dalmatian Molly|0ncacd WNW
Molly globo=Balloon Molly|0ncac. KWK
Platy|0ncac. OEO
Platy mickey mouse|0ncacp ONY
Xifo o cola de espada=Swordtail|0nchc. EEO
Tetra neón=Neon Tetra|0nchcp SEE
Tetra cardenal=Cardinal Tetra|0nchcp ZEE
Tetra negro=Black Tetra|0nchcr GNg
Tetra limón=Lemon Tetra|0nchc. YYK
Tetra ember|0nchc. OOO
Tetra emperador=Emperor Tetra|0nchcp MNY
Nariz de borracho=Rummy-nose Tetra|0nchcp gNE
Tetra ciego=Blind Cave Tetra|0nchc. PPP
Rasbora arlequín=Harlequin Rasbora|0nchcm CNO
Rasbora galaxia=Celestial Pearl Danio|0nchcd AOO
Danio cebra=Zebra Danio|0nchcr KZW
Barbo tigre=Tiger Barb|0nchcr DNO
Barbo cereza=Cherry Barb|0nchc. EEE
Barbo rosado=Rosy Barb|0nchcp OEK
Escalar=Angelfish|2nvhcr gNW
Escalar koi=Koi Angelfish|2nvhcm WOW
Escalar negro=Black Angelfish|2nvhc. NNN
Disco azul=Blue Discus|2ncacr ZTO
Disco rojo=Red Discus|2ncac. EOE
Disco pigeon|2ncacd OWO
Óscar=Oscar|3ncacm NOA
Ramirezi=Ram Cichlid|0nchcp YZS
Apistograma=Apistogramma|0nvvcp YZO
Kribensis|0ncacp KME
Cíclido convicto=Convict Cichlid|1ncacr GNg
Cíclido azul eléctrico=Electric Blue Hap|1ncacr ZNZ
Cíclido amarillo=Electric Yellow Cichlid|1ncac. YNY
Cíclido loro=Blood Parrot Cichlid|2nvacp OOY
Frontosa|2nvhcr SNW
Jack dempsey|2ncacd NSM
Ángel llama=Flame Angelfish|0ncacr EZO
Gurami perla=Pearl Gourami|1nvhcd LWO
Gurami enano=Dwarf Gourami|0ncacr EZT
Gurami azul=Blue Gourami|1nvhcm SAW
Gurami miel=Honey Gourami|0ncac. OYO
Colisa|0ncacr OTS
Corydora bronce=Bronze Cory|0nchcp CJP
Corydora panda|0nchcm KNW
Corydora pigmea=Pygmy Cory|0nchcr gNW
Pleco|2ncacd HCB
Ancistrus|1nvacd NKH
Otocinclus|0nchcr JHW
Locha payaso=Clown Loach|1nchcr ONE
Botia azul=Blue Botia|1nchc. AOG
Kuhli|0ncacr CHP
Labeo bicolor=Red-tailed Black Shark|1nchc. NEN
Tiburón bala=Bala Shark|2nchc. gNW
Pez arcoíris=Rainbowfish|1nchcp TEO
Killi|0nvacd TEO
Pez cuchillo=Knifefish|2ncac. NNW
Pez hacha=Hatchetfish|0nchcp gNW
Pez globo enano=Dwarf Pufferfish|0ncacd JNW
Medaka|0ncac. KOW
Tenca=Tench|2ncac. JXC
Pez payaso=Clownfish|0ncacr OWO
Cirujano azul=Blue Tang|1nchcm ZNZ
Cirujano amarillo=Yellow Tang|1nchc. YYY
Damisela azul=Blue Damselfish|0nchc. ZYZ
Gramma real=Royal Gramma|0nchcp YMM
Mandarín=Mandarinfish|0nvacr ZOT
Pez león=Lionfish|2nvvcr WRE
Ángel emperador=Emperor Angelfish|2ncacr ZYO
Mariposa=Butterflyfish|1ncacr YNW
Caballito de mar=Seahorse|0ncac. YCK
Cardenal de Banggai=Banggai Cardinalfish|0nvhcr gNW`,
    tortuga: `
Tortuga de orejas rojas=Red-eared Slider|1nsccm XYV
Tortuga de orejas amarillas=Yellow-bellied Slider|1nsccm XYJ
Tortuga de Cumberland=Cumberland Slider|1nscc. XJV
Tortuga pintada=Painted Turtle|1nsccm XEJ
Tortuga mapa=Map Turtle|1nscc. JXV
Falsa mapa=False Map Turtle|1nsccm XYX
Tortuga almizclada=Musk Turtle|0nscc. HNA
Tortuga de fango=Mud Turtle|0nscc. HBX
Tortuga de caja común=Eastern Box Turtle|1nsccm HYC
Tortuga de caja ornamentada=Ornate Box Turtle|1nsccm NYJ
Tortuga de caja china=Chinese Box Turtle|1nsccm HNY
Tortuga moteada=Spotted Turtle|0nsccm NYA
Tortuga de bosque=Wood Turtle|2nscc. BHO
Tortuga de caparazón blando=Softshell Turtle|3nscc. JXJ
Tortuga de caparazón blando china=Chinese Softshell Turtle|2nscc. XXK
Tortuga de cuello de serpiente=Snake-necked Turtle|2nscc. BHg
Tortuga mordedora=Snapping Turtle|4nscc. HNB
Tortuga de vientre rojo=Red-bellied Cooter|2nsccm NEX
Tortuga de Florida=Florida Cooter|2nscc. XYX
Tortuga china de estanque=Chinese Pond Turtle|1nscc. BHX
Tortuga china de cuello rayado=Chinese Stripe-necked Turtle|1nscc. XBV
Tortuga leprosa=Mediterranean Pond Turtle|1nscc. JXO
Galápago europeo=European Pond Turtle|1nsccm NYN
Matamata|4nscc. BHC
Tortuga rosada de Asia=Pink-ringed Turtle|1nscc. BHP
Tortuga mediterránea=Hermann's Tortoise|1nsccm YNJ
Tortuga mora=Greek Tortoise|1nsccm DNC
Tortuga marginada=Marginated Tortoise|2nsccm HYC
Tortuga rusa=Russian Tortoise|1nsccm JHJ
Tortuga egipcia=Egyptian Tortoise|0nsccm KBK
Tortuga estrellada=Indian Star Tortoise|1nsccm HYD
Tortuga estrellada birmana=Burmese Star Tortoise|2nsccm NYY
Tortuga radiada=Radiated Tortoise|3nsccm NYD
Tortuga leopardo=Leopard Tortoise|3nsccm DNK
Tortuga sulcata=Sulcata Tortoise|4nscc. CBD
Tortuga de patas rojas=Red-footed Tortoise|2nsccm NCE
Tortuga de patas amarillas=Yellow-footed Tortoise|3nsccm HCY
Tortuga elongada=Elongated Tortoise|2nsccm KNK
Tortuga del desierto=Desert Tortoise|2nscc. BHC
Tortuga pancake=Pancake Tortoise|1nsccm DHD
Tortuga de Aldabra=Aldabra Giant Tortoise|4nscc. ANG
Tortuga de las Galápagos=Galápagos Tortoise|4nscc. HAG`,
    otro: `
Cerdo vietnamita=Pot-bellied Pig
Cerdo miniatura=Miniature Pig
Cerdo ibérico=Iberian Pig
Vaca rubia gallega=Galician Blond Cow
Vaca cachena=Cachena Cow
Vaca frisona=Holstein Cow
Vaca=Cow
Toro=Bull
Oveja=Sheep
Cordero=Lamb
Cabra=Goat
Cabra enana=Pygmy Goat
Alpaca
Llama
Ciervo=Deer
Corzo=Roe Deer
Zorro=Fox
Mapache=Raccoon
Mofeta=Skunk
Mono=Monkey
Tití=Marmoset
Murciélago=Bat
Erizo común=European Hedgehog
Liebre=Hare
Iguana verde=Green Iguana
Dragón barbudo=Bearded Dragon
Gecko leopardo=Leopard Gecko
Gecko crestado=Crested Gecko
Gecko tokay=Tokay Gecko
Camaleón del Yemen=Veiled Chameleon
Camaleón pantera=Panther Chameleon
Lagarto ocelado=Ocellated Lizard
Lagarto de lengua azul=Blue-tongued Skink
Varano=Monitor Lizard
Pogona enana=Rankin's Dragon
Anolis
Serpiente del maizal=Corn Snake
Pitón bola=Ball Python
Pitón de alfombra=Carpet Python
Boa constrictor
Boa arcoíris=Rainbow Boa
Falsa coral=Milk Snake
Serpiente rey=Kingsnake
Culebra=Grass Snake
Rana arborícola=Tree Frog
Rana de White=White's Tree Frog
Rana cornuda=Pacman Frog
Rana dardo=Poison Dart Frog
Sapo=Toad
Tritón=Newt
Salamandra=Salamander
Ajolote=Axolotl
Ajolote blanco=Leucistic Axolotl
Cangrejo ermitaño=Hermit Crab
Cangrejo de río=Crayfish
Gamba de acuario=Aquarium Shrimp
Caracol=Snail
Caracol africano=Giant African Snail
Tarántula=Tarantula
Insecto palo=Stick Insect
Mantis religiosa=Praying Mantis
Escarabajo=Beetle
Gusano de seda=Silkworm
Colonia de hormigas=Ant Colony
Colmena de abejas=Beehive`,
  };
  const R = (globalThis.__EVERGROVE_I18N_RESTO__ ??= {});
  const RAZAS = {};
  for (const [sp, t] of Object.entries(DATOS)) {
    RAZAS[sp] = t.trim().split(`\n`).map((l) => {
      const [nom, c] = l.split(`|`),
        [n, en] = nom.split(`=`);
      en && (R[n] ??= en); // en inglés; en los demás idiomas, igual que el resto de textos sueltos
      if (!c) return { n };
      const [f, col, x = ``] = c.split(` `),
        k = [...f],
        [oj, co] = PIEZAS[sp],
        ojos = [...x].filter((q) => OJOS[q]).map((q) => OJOS[q]);
      const look = {
        v: 1,
        species: sp,
        size: +k[0],
        build: COMP[k[1]],
        ears: oj[k[2].toLowerCase()],
        tail: co[k[3].toLowerCase()],
        coat: PELO[k[4].toLowerCase()],
        pattern: DIBUJO[k[5]],
        colors: [...col].map((q) => TONOS[q]),
        earsPatch: `scmtyqdb`.includes(k[5]) && sp !== `caballo`,
        eyes: ojos[0] ?? (/^[NH]/.test(col) && /^(perro|gato|conejo|roedor|huron|caballo)$/.test(sp) ? `marrones` : `oscuros`), // en un pelaje negro, unos ojos oscuros no se ven
        eye2: ojos[1] ?? ``,
        muzzle: x.includes(`-`) ? `corto` : x.includes(`+`) ? `largo` : `normal`,
        legs: x.includes(`<`) ? `cortas` : x.includes(`>`) ? `largas` : `normales`,
        marks: [],
        collar: sp === `perro` ? `rojo` : sp === `gato` ? `turquesa` : `ninguno`,
      };
      return { n, look, mal: !look.build || !look.ears || !look.tail || !look.coat || !look.pattern || look.colors.length !== 3 || look.colors.includes(void 0) };
    });
  }
  // Sin escribir nada, primero las que más se ven por aquí
  const ANTES = {
    perro: `Mestizo,Husky siberiano,Labrador retriever,Golden retriever,Pastor alemán,Border collie,Bulldog francés,Yorkshire terrier,Chihuahua,Caniche toy,Teckel o perro salchicha,Beagle,Galgo español,Podenco andaluz,Ratonero bodeguero andaluz,Cocker spaniel inglés,Bichón maltés,Pug o carlino,Bóxer,Rottweiler,Pastor belga malinois,Perro de agua español,Jack russell terrier,Shih tzu,Pomerania,Schnauzer miniatura,Mastín español,Doberman,Dálmata,Corgi galés de Pembroke,Shiba inu,Pitbull`,
    gato: `Común europeo,Gato atigrado,Gato naranja,Gato negro,Gato blanco y negro,Gata tricolor,Gata carey,Gato gris,Gato blanco,Gato de pelo largo,Siamés,Persa,Maine coon,Ragdoll,Bengalí,British shorthair,Azul ruso,Bosque de Noruega,Sphynx,Fold escocés,Siberiano,Sagrado de Birmania,Angora turco,Abisinio`,
  };
  for (const [sp, t] of Object.entries(ANTES)) {
    const o = new Map(t.split(`,`).map((n, i) => [n, i]));
    RAZAS[sp].sort((a, b) => (o.get(a.n) ?? 999) - (o.get(b.n) ?? 999));
  }
  // Qué lista toca según el animal del recuerdo («Perro», «Gata», «Hámster»…)
  const plano = (s) => String(s ?? ``).toLowerCase().normalize(`NFD`).replace(/\p{M}/gu, ``);
  const lista = (especie) => (/^otro|^reptil/.test(plano(especie)) ? `otro` : (E.mascota?.speciesFor({ species: especie }) ?? `perro`));
  // Empieza por lo escrito, luego lo contiene
  const busca = (sp, texto) => {
    const t = plano(texto).trim(),
      l = RAZAS[sp] ?? [];
    if (!t) return l;
    const en = (r) => plano(r.n) + ` ` + plano(R[r.n]);
    return l.filter((r) => t.split(/\s+/).every((p) => en(r).includes(p))).sort((a, b) => plano(b.n).startsWith(t) - plano(a.n).startsWith(t));
  };
  const limpia = (b) => String(b ?? ``).replace(/\s+/g, ` `).trim().slice(0, 60);
  // «Perro · Husky siberiano», pero «Canario» a secas
  const texto = (m) => {
    const b = limpia(m?.breed);
    return !b ? (m?.species ?? ``) : /^(perr|gat|conej)/.test(plano(m.species)) && !/^(gat|conejo)/.test(plano(b)) ? m.species + ` · ` + b : b;
  };
  E.razas = { RAZAS, lista, busca, texto, limpia };
})();
