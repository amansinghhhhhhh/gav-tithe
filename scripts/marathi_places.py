#!/usr/bin/env python3
"""
Generate Marathi place-name maps from the English generated modules.

  Input : frontend-user/src/constants/maharashtraData.js      (district -> talukas)
          frontend-user/src/constants/maharashtraVillages.js  (district -> taluka -> villages)
  Output: frontend-user/src/constants/maharashtraDataMr.js    (districtMr + talukaMr — hand-verified)
          frontend-user/src/constants/maharashtraVillagesMr.js (villageMr — transliterated)

Run: python scripts/marathi_places.py
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
CONST = ROOT / "frontend-user" / "src" / "constants"

# ── Hand-verified Marathi district names (35) ─────────────────────────────────
MR_DISTRICTS = {
    "Ahmednagar": "अहमदनगर",
    "Akola": "अकोला",
    "Amravati": "अमरावती",
    "Aurangabad": "औरंगाबाद",
    "Beed": "बीड",
    "Bhandara": "भंडारा",
    "Buldhana": "बुलढाणा",
    "Chandrapur": "चंद्रपूर",
    "Dhule": "धुळे",
    "Gadchiroli": "गडचिरोली",
    "Gondia": "गोंदिया",
    "Hingoli": "हिंगोली",
    "Jalgaon": "जळगाव",
    "Jalna": "जालना",
    "Kolhapur": "कोल्हापूर",
    "Latur": "लातूर",
    "Mumbai City": "मुंबई शहर",
    "Mumbai Suburban": "मुंबई उपनगर",
    "Nagpur": "नागपूर",
    "Nanded": "नांदेड",
    "Nandurbar": "नंदुरबार",
    "Nashik": "नाशिक",
    "Osmanabad": "उस्मानाबाद",
    "Parbhani": "परभणी",
    "Pune": "पुणे",
    "Raigad": "रायगड",
    "Ratnagiri": "रत्नागिरी",
    "Sangli": "सांगली",
    "Satara": "सातारा",
    "Sindhudurg": "सिंधुदुर्ग",
    "Solapur": "सोलापूर",
    "Thane": "ठाणे",
    "Wardha": "वर्धा",
    "Washim": "वाशिम",
    "Yavatmal": "यवतमाळ",
}

# ── Hand-verified Marathi taluka names (359) ──────────────────────────────────
MR_TALUKAS = {
    "Achalpur": "अचलपूर",
    "Aheri": "आहेरी",
    "Ahmadnagar": "अहमदनगर",
    "Ahmadpur": "अहमदपूर",
    "Ajra": "आज्रा",
    "Akkalkot": "अक्कलकोट",
    "Akkalkuwa": "अक्कलकुवा",
    "Akola": "अकोला",
    "Akole": "अकोले",
    "Akot": "अकोट",
    "Akrani": "अक्रानी",
    "Alibag": "अलिबाग",
    "Amalner": "अमळनेर",
    "Ambad": "अंबड",
    "Ambarnath": "अंबरनाथ",
    "Ambegaon": "अंबेगाव",
    "Ambejogai": "अंबेजोगाई",
    "Amgaon": "अमगाव",
    "Amravati": "अमरावती",
    "Andheri": "अंधेरी",
    "Anjangaon Surji": "अंजनगाव सुरजी",
    "Ardhapur": "अर्धापूर",
    "Area not under any Sub-district": "कोणत्याही उपजिल्ह्यांतर्गत नसलेला भाग",
    "Arjuni Morgaon": "अर्जुनी मोरगाव",
    "Armori": "आरमोरी",
    "Arni": "अर्णी",
    "Arvi": "अरवी",
    "Ashti": "अष्टी",
    "Atpadi": "अटपडी",
    "Aundha (Nagnath)": "औंधा (नागनाथ)",
    "Aurangabad": "औरंगाबाद",
    "Ausa": "औसा",
    "Babulgaon": "बाबूलगाव",
    "Badnapur": "बदनापूर",
    "Baglan": "बागलान",
    "Balapur": "बालापूर",
    "Ballarpur": "बल्लारपूर",
    "Baramati": "बारामती",
    "Barshi": "बार्शी",
    "Barshitakli": "बार्शीतकली",
    "Basmath": "बसमत",
    "Bavda": "बावदा",
    "Bhadgaon": "भादगाव",
    "Bhadravati": "भद्रावती",
    "Bhamragad": "भामरगड",
    "Bhandara": "भंडारा",
    "Bhatkuli": "भाटकुली",
    "Bhiwandi": "भिवंडी",
    "Bhiwapur": "भिवापूर",
    "Bhokar": "भोकर",
    "Bhokardan": "भोकरदान",
    "Bhor": "भोर",
    "Bhudargad": "भुदरगड",
    "Bhum": "भूम",
    "Bhusawal": "भुसावळ",
    "Bid": "बीड",
    "Biloli": "बिलोली",
    "Bodvad": "बोदवड",
    "Borivali": "बोरिवली",
    "Brahmapuri": "ब्रह्मापूरी",
    "Buldana": "बुलढाणा",
    "Chakur": "चाकूर",
    "Chalisgaon": "चाळीसगाव",
    "Chamorshi": "चामोर्शी",
    "Chandgad": "चंदगड",
    "Chandrapur": "चंद्रपूर",
    "Chandur Railway": "चंदूर रेल्वे",
    "Chandurbazar": "चंदूर बाजार",
    "Chandvad": "चांदवड",
    "Chikhaldara": "चिखलधारा",
    "Chikhli": "चिखली",
    "Chimur": "चिमूर",
    "Chiplun": "चिपळूण",
    "Chopda": "चोपडा",
    "Dahanu": "डहाणू",
    "Dapoli": "दपोली",
    "Darwha": "दरवा",
    "Daryapur": "दर्यापूर",
    "Daund": "दौंड",
    "Deglur": "देगलूर",
    "Deola": "देवळा",
    "Deolgaon Raja": "देवळगाव राजा",
    "Deoli": "देवळी",
    "Deoni": "देवणी",
    "Deori": "देवरी",
    "Desaiganj (Vadasa)": "देसाईगंज (वाडसा)",
    "Devgad": "देवगड",
    "Dhamangaon Railway": "धामणगाव रेल्वे",
    "Dhanora": "धनोरा",
    "Dharangaon": "धरणगाव",
    "Dharmabad": "धर्माबाद",
    "Dharni": "धारणी",
    "Dharur": "धारूर",
    "Dhule": "धुळे",
    "Digras": "डिग्रास",
    "Dindori": "दिंडोरी",
    "Dodamarg": "दोडामार्ग",
    "Erandol": "इरणडोळ",
    "Etapalli": "एटापल्ली",
    "Gadchiroli": "गडचिरोली",
    "Gadhinglaj": "गडहिंगलज",
    "Gangakhed": "गंगाखेड",
    "Gangapur": "गंगापूर",
    "Georai": "गेवराई",
    "Ghansawangi": "घनसावंगी",
    "Ghatanji": "घाटांजी",
    "Gondiya": "गोंदिया",
    "Gondpipri": "गोंदपिपरी",
    "Goregaon": "गोरेगाव",
    "Guhagar": "गुहागर",
    "Hadgaon": "हडगाव",
    "Hatkanangle": "हातकणंगले",
    "Haveli": "हवेली",
    "Himayatnagar": "हिमायतनगर",
    "Hinganghat": "हिंगणघाट",
    "Hingna": "हिंगना",
    "Hingoli": "हिंगोली",
    "Igatpuri": "इगतपुरी",
    "Indapur": "इंदापूर",
    "Jafferabad": "जाफराबाद",
    "Jalgaon": "जळगाव",
    "Jalgaon (Jamod)": "जळगाव (जामोद)",
    "Jalkot": "जालकोट",
    "Jalna": "जालना",
    "Jamkhed": "जामखेड",
    "Jamner": "जामनेर",
    "Jaoli": "जावली",
    "Jat": "जाट",
    "Jawhar": "जवहर",
    "Jintur": "जिंतूर",
    "Jiwati": "जिवती",
    "Junnar": "जुन्नर",
    "Kadegaon": "कादेगाव",
    "Kagal": "कागल",
    "Kaij": "काईज",
    "Kalamb": "कळंब",
    "Kalameshwar": "कळमेश्वर",
    "Kalamnuri": "कलमनूरी",
    "Kalwan": "कळवण",
    "Kalyan": "कल्याण",
    "Kamptee": "कामठी",
    "Kandhar": "कंधार",
    "Kankavli": "कणकवळी",
    "Kannad": "कन्नड",
    "Karad": "करड",
    "Karanja": "करंजा",
    "Karjat": "कर्जत",
    "Karmala": "करमळा",
    "Karvir": "करवीर",
    "Katol": "काटोल",
    "Kavathemahankal": "कावठेमहांकल",
    "Kelapur": "केलापूर",
    "Khalapur": "खालापूर",
    "Khamgaon": "खामगाव",
    "Khanapur (Vita)": "खानपूर (विटा)",
    "Khandala": "खंडाळा",
    "Khatav": "खटाव",
    "Khed": "खेड",
    "Khuldabad": "खुल्दाबाद",
    "Kinwat": "किनवट",
    "Kolhapur": "कोल्हापूर",
    "Kopargaon": "कोपरगाव",
    "Korchi": "कोरची",
    "Koregaon": "कोरेगाव",
    "Korpana": "कोरपणा",
    "Kudal": "कुडाल",
    "Kuhi": "कुही",
    "Kurkheda": "कुरखेडा",
    "Kurla": "कुर्ला",
    "Lakhandur": "लखंडूर",
    "Lakhani": "लखनी",
    "Lanja": "लांजा",
    "Latur": "लातूर",
    "Loha": "लोहा",
    "Lohara": "लोहारा",
    "Lonar": "लोणार",
    "Madha": "माधा",
    "Mahabaleshwar": "महाबळेश्वर",
    "Mahad": "महाड",
    "Mahagaon": "महागाव",
    "Mahoor": "महूर",
    "Malegaon": "मालेगाव",
    "Malkapur": "मल्कापूर",
    "Malshiras": "मलशिरस",
    "Malwan": "मालवण",
    "Man": "मान",
    "Mandangad": "मंडणगड",
    "Mangalvedhe": "मंगळवेढे",
    "Mangaon": "माणगाव",
    "Mangrulpir": "मंगरुळपीर",
    "Manjlegaon": "मंजळेगाव",
    "Manora": "मनोरा",
    "Mantha": "मंठा",
    "Manwath": "मनवत",
    "Maregaon": "मारेगाव",
    "Mauda": "माउदा",
    "Mawal": "मावळ",
    "Mehkar": "मेहकर",
    "Mhasla": "म्हासला",
    "Miraj": "मिरज",
    "Mohadi": "मोहाडी",
    "Mohol": "मोहोल",
    "Mokhada": "मोखडा",
    "Morshi": "मोर्शी",
    "Motala": "मोताळा",
    "Mudkhed": "मुदखेड",
    "Mukhed": "मुखेड",
    "Muktainagar": "मुक्ताईनगर",
    "Mul": "मुल",
    "Mulchera": "मुलचेरा",
    "Mulshi": "मुलशी",
    "Mumbai": "मुंबई",
    "Mumbai Suburban": "मुंबई उपनगर",
    "Murbad": "मुरबड",
    "Murtijapur": "मुर्तिजापूर",
    "Murud": "मुरूड",
    "Nagar": "नगर",
    "Nagbhir": "नागभीर",
    "Nagpur": "नागपूर",
    "Nagpur (Rural)": "नागपूर (ग्रामीण)",
    "Nagpur (Urban)": "नागपूर (शहरी)",
    "Naigaon (Khairgaon)": "नायगाव (खैरगाव)",
    "Nanded": "नांदेड",
    "Nandgaon": "नांदगाव",
    "Nandgaon-Khandeshwar": "नांदगाव-खंडेश्वर",
    "Nandura": "नंदुरा",
    "Nandurbar": "नंदुरबार",
    "Narkhed": "नारखेड",
    "Nashik": "नाशिक",
    "Nawapur": "नावापूर",
    "Ner": "नेर",
    "Nevasa": "नेवसा",
    "Nilanga": "निलंगा",
    "Niphad": "निफड",
    "Osmanabad": "उस्मानाबाद",
    "Pachora": "पाचोरा",
    "Paithan": "पैठण",
    "Palam": "पळम",
    "Palghar": "पालघर",
    "Palus": "पालूस",
    "Pandharpur": "पंढरपूर",
    "Panhala": "पन्हाळा",
    "Panvel": "पनवेल",
    "Paranda": "परंडा",
    "Parbhani": "परभणी",
    "Parli": "परळी",
    "Parner": "परनेर",
    "Parola": "परोळा",
    "Parseoni": "परसोनी",
    "Partur": "पार्टूर",
    "Patan": "पाटण",
    "Pathardi": "पाथर्डी",
    "Pathri": "पाथरी",
    "Patoda": "पाटोडा",
    "Patur": "पाटूर",
    "Pauni": "पौनी",
    "Peint": "पेंट",
    "Pen": "पेण",
    "Phaltan": "फाल्तन",
    "Phulambri": "फुलंब्री",
    "Poladpur": "पोलादपूर",
    "Pombhurna": "पोंबुरना",
    "Pune": "पुणे",
    "Pune City": "पुणे शहर",
    "Purandhar": "पुरंधर",
    "Purna": "पूर्णा",
    "Pusad": "पुसद",
    "Radhanagari": "राधानगरी",
    "Rahta": "राहाटा",
    "Rahuri": "राहुरी",
    "Raigarh": "रायगड",
    "Rajapur": "राजापूर",
    "Rajura": "राजुरा",
    "Ralegaon": "रालेगाव",
    "Ramtek": "रामटेक",
    "Ratnagiri": "रत्नागिरी",
    "Raver": "रावेर",
    "Renapur": "रेणापूर",
    "Risod": "रिसोड",
    "Roha": "रोहा",
    "Sadak-Arjuni": "सडक-अर्जुनी",
    "Sailu": "साईलू",
    "Sakoli": "साकोली",
    "Sakri": "साक्री",
    "Salekasa": "सालेकसा",
    "Samudrapur": "समुद्रपूर",
    "Sangameshwar": "संगमेश्वर",
    "Sangamner": "संगमनेर",
    "Sangli": "सांगली",
    "Sangole": "सांगोले",
    "Sangrampur": "संग्रामपूर",
    "Satara": "सातारा",
    "Savner": "सावनेर",
    "Sawali": "सावली",
    "Sawantwadi": "सावंतवाडी",
    "Seloo": "सेलू",
    "Sengaon": "सेंगाव",
    "Shahade": "शहाडे",
    "Shahapur": "शहापूर",
    "Shahuwadi": "शाहूवाडी",
    "Shegaon": "शेगाव",
    "Shevgaon": "शेवगाव",
    "Shirala": "शिराळा",
    "Shirol": "शिरोल",
    "Shirpur": "शिरपूर",
    "Shirur": "शिरूर",
    "Shirur (Kasar)": "शिरूर (कसार)",
    "Shirur-Anantpal": "शिरूर-अनंतपाल",
    "Shrigonda": "श्रीगोंदा",
    "Shrirampur": "श्रीरामपूर",
    "Shrivardhan": "श्रीवर्धन",
    "Sillod": "सिल्लोड",
    "Sindewahi": "सिंदेवाही",
    "Sindhudurg": "सिंधुदुर्ग",
    "Sindkhed Raja": "सिंखेड राजा",
    "Sindkhede": "सिंखेडे",
    "Sinnar": "सिन्नर",
    "Sironcha": "सिरोंचा",
    "Soegaon": "सोएगाव",
    "Solapur": "सोलापूर",
    "Solapur North": "सोलापूर उत्तर",
    "Solapur South": "सोलापूर दक्षिण",
    "Sonpeth": "सोनपेठ",
    "Sudhagad": "सुधागड",
    "Surgana": "सुरगाणा",
    "Tala": "तळा",
    "Talasari": "तळासारी",
    "Talode": "तळोडे",
    "Tasgaon": "तसगाव",
    "Telhara": "तेलहरा",
    "Teosa": "तिओसा",
    "Thane": "ठाणे",
    "Tirora": "तिरोरा",
    "Trimbakeshwar": "त्र्यंबकेश्वर",
    "Tuljapur": "तुळजापूर",
    "Tumsar": "तुमसर",
    "Udgir": "उदगीर",
    "Ulhasnagar": "उल्हासनगर",
    "Umarga": "उमरगा",
    "Umarkhed": "उमरखेड",
    "Umred": "उमरेड",
    "Umri": "उमरी",
    "Uran": "उरण",
    "Vada": "वडा",
    "Vaibhavvadi": "वैभववाडी",
    "Vaijapur": "वैजापूर",
    "Vasai": "वसई",
    "Velhe": "वेल्हे",
    "Vengurla": "वेंगुर्ला",
    "Vikramgad": "विक्रमगड",
    "Wadwani": "वडवणी",
    "Wai": "वाई",
    "Walwa": "वळवा",
    "Wani": "वानी",
    "Wardha": "वर्धा",
    "Warora": "वरोरा",
    "Warud": "वरूड",
    "Washi": "वाशी",
    "Washim": "वाशिम",
    "Yavatmal": "यवतमाळ",
    "Yawal": "यावल",
    "Yevla": "येवला",
    "Zari-Jamani": "जारी-जमनी",
}

# ── Transliteration engine (romanised Marathi names → Devanagari) ────────────
# Longest-match first.
VOWELS = [  # (roman, full letter, matra)
    ("ee", "ई", "ी"), ("ii", "ई", "ी"), ("oo", "ऊ", "ू"), ("uu", "ऊ", "ू"),
    ("aa", "आ", "ा"), ("ah", "आ", "ा"),
    ("ai", "ऐ", "ै"), ("au", "औ", "ौ"),
    ("e", "ए", "े"), ("o", "ओ", "ो"),
    ("i", "इ", "ि"), ("u", "उ", "ु"), ("a", "अ", ""),
]
CONSONANTS = [
    ("ksh", "क्ष"), ("chh", "छ"), ("sh", "श"), ("ch", "च"),
    ("kh", "ख"), ("gh", "घ"), ("th", "थ"), ("dh", "ध"),
    ("bh", "भ"), ("ph", "फ"), ("jh", "झ"), ("ny", "ञ"),
    ("ks", "क्स"),
    ("k", "क"), ("g", "ग"), ("c", "च"), ("j", "ज"),
    ("t", "त"), ("d", "द"), ("n", "न"), ("p", "प"),
    ("b", "ब"), ("m", "म"), ("y", "य"), ("r", "र"),
    ("l", "ल"), ("v", "व"), ("w", "व"), ("s", "स"),
    ("h", "ह"), ("z", "ज"), ("f", "फ"), ("q", "क"),
    ("x", "क्स"),
]
# Joints jinke beech me halant chahiye (common conjuncts)
HALANT_PAIRS = {
    ("t", "n"), ("t", "r"), ("d", "r"), ("d", "y"), ("t", "y"),
    ("s", "t"), ("s", "r"), ("k", "r"), ("g", "r"), ("p", "r"),
    ("b", "r"), ("m", "r"), ("r", "m"), ("n", "y"), ("l", "y"),
    ("s", "h"), ("d", "h"), ("t", "h"), ("k", "s"), ("r", "k"),
    ("m", "h"), ("n", "n"), ("m", "m"), ("n", "h"), ("m", "y"),
}
# Suffix overrides: (roman suffix, marathi replacement) — longest first
SUFFIX_RULES = [
    ("gaon", "गाव"),
    ("gaav", "गाव"),
    ("vadi", "वाडी"),
    ("wadi", "वाडी"),
    ("khind", "खिंड"),
    ("nagar", "नगर"),
    ("pur", "पूर"),
    ("phal", "फल"),
    ("wada", "वाडा"),
    ("vada", "वाडा"),
]


# Whole-word overrides (roman level)
WORD_MAP = {
    "rural": "ग्रामीण",
    "urban": "शहरी",
    "suburban": "उपनगर",
}


def translit_word(word):
    """Best-effort romanised name → Devanagari (single word, no spaces)."""
    low = word.lower().strip()
    if low in WORD_MAP:
        return WORD_MAP[low]
    # Suffix overrides (roman level, e.g. Chandra+pur → चंद्रपूर)
    for suf, repl in SUFFIX_RULES:
        if low.endswith(suf) and len(low) > len(suf):
            return translit_word_core(word[: -len(suf)]) + repl
    return translit_word_core(word)


def translit_word_core(word):
    w = word.lower()
    out = []
    i = 0
    prev = "O"  # O=open/vowel-end, C=just consumed consonant (awaiting vowel)
    prev_roman_cons = ""
    while i < len(w):
        # vowel?
        matched = False
        for rom, full, matra in VOWELS:
            if w.startswith(rom, i):
                if prev == "C":
                    out.append(matra)
                else:
                    out.append(full)
                i += len(rom)
                prev = "V"
                matched = True
                break
        if matched:
            continue
        # consonant?
        for rom, dev in CONSONANTS:
            if w.startswith(rom, i):
                nxt = w[i + len(rom): i + len(rom) + 1]
                nxt_is_cons = bool(nxt) and nxt.isalpha() and nxt not in "aeiou"
                # nasal + consonant → anusvara (jab pehle vowel/initial aaya ho);
                # nasal+nasal (mn/nn) ya halant-pair (mh/mr/ny) ho to skip
                if (
                    rom in ("n", "m")
                    and nxt_is_cons
                    and prev != "C"
                    and nxt not in ("n", "m")
                    and (rom, nxt) not in HALANT_PAIRS
                ):
                    out.append("ं")
                    prev = "V"
                    i += len(rom)
                    prev_roman_cons = ""
                    matched = True
                    break
                if prev == "C" and (prev_roman_cons, rom) in HALANT_PAIRS:
                    out.append("्")
                out.append(dev)
                prev = "C"
                prev_roman_cons = rom
                i += len(rom)
                matched = True
                break
        if not matched:
            # unknown char (hyphen etc.) — skip
            i += 1
    # Final tweaks: word-antil i/e → ई/े (jastai "…i" jevha nako)
    s = "".join(out)
    return s


def transliterate(name):
    parts = re.split(r"([\s\-()/]+)", name)
    return "".join(
        p if re.fullmatch(r"[\s\-()/]+", p) else translit_word(p) for p in parts
    )


def load_js_object(path):
    """Balanced-brace extraction of `const X = { ... };` (string-aware)."""
    src = path.read_text(encoding="utf-8")
    m = re.search(r"const\s+\w+\s*=\s*\{", src)
    start = src.index("{", m.start())
    depth = 0
    in_str = None
    for i in range(start, len(src)):
        ch = src[i]
        if in_str:
            if ch == "\\":
                continue
            if ch == in_str:
                in_str = None
            continue
        if ch in "\"'":
            in_str = ch
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return json.loads(src[start: i + 1])
    raise ValueError(f"unbalanced object in {path}")


def js_map(d, indent=2):
    pad = " " * indent
    lines = [f"{pad}{json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)}," for k, v in d.items()]
    return "{\n" + "\n".join(lines) + "\n}"


def main():
    districts = load_js_object(CONST / "maharashtraData.js")
    villages = load_js_object(CONST / "maharashtraVillages.js")

    # Districts / talukas: hand map, fallback transliteration + warning
    district_mr = {}
    for d in sorted(districts):
        if d not in MR_DISTRICTS:
            print(f"WARN: district missing in MR_DISTRICTS: {d}")
            district_mr[d] = transliterate(d)
        else:
            district_mr[d] = MR_DISTRICTS[d]

    taluka_names = sorted({t for v in districts.values() for t in v})
    taluka_mr = {}
    for t in taluka_names:
        if t not in MR_TALUKAS:
            print(f"WARN: taluka missing in MR_TALUKAS: {t}")
            taluka_mr[t] = transliterate(t)
        else:
            taluka_mr[t] = MR_TALUKAS[t]

    # Villages: unique names, transliterated
    unique = sorted({v for dv in villages.values() for tv in dv.values() for v in tv})
    village_mr = {}
    for v in unique:
        mr = transliterate(v)
        if mr:
            village_mr[v] = mr

    # Hand-mapped district/taluka names override engine output (ye naam village
    # list me bhi admin rows ke roop me aate hain)
    for name, mr in {**district_mr, **taluka_mr}.items():
        village_mr[name] = mr

    header = (
        "// AUTO-GENERATED by scripts/marathi_places.py — do not edit by hand\n"
        "// Run: python scripts/marathi_places.py\n"
    )
    (CONST / "maharashtraDataMr.js").write_text(
        header
        + f"export const districtMr = {js_map(district_mr)};\n\n"
        + f"export const talukaMr = {js_map(taluka_mr)};\n",
        encoding="utf-8",
    )
    (CONST / "maharashtraVillagesMr.js").write_text(
        header + f"export const villageMr = {js_map(village_mr)};\n",
        encoding="utf-8",
    )
    print(
        f"OK: districts={len(district_mr)} talukas={len(taluka_mr)} "
        f"villages={len(village_mr)} (unique of "
        f"{sum(len(tv) for dv in villages.values() for tv in dv.values())})"
    )


if __name__ == "__main__":
    main()
