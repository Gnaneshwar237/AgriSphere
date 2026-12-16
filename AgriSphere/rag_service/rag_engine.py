import os
import re
import logging
from typing import List, Optional, Dict, Any

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("AgriSphereRAG")

app = FastAPI(title="AgriSphere Conversational RAG Engine")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

AGRI_KNOWLEDGE_DOCS = [
    {
        "id": "tomato_leaf_drop_curl",
        "crop": "Tomato",
        "topic": "Tomato Leaf Drop, Flower Drop & Leaf Curl",
        "en": (
            "Tomato leaves and flowers usually drop due to sudden moisture swings, afternoon heat stress, or Boron deficiency.\n"
            "• **Irrigation:** Avoid both waterlogging and dry cracks; give light drip irrigation in the morning.\n"
            "• **Foliar Spray:** Spray Solubor Boron (1 g/L) + Micronutrient mixture (2 g/L) to stop leaf and flower drop.\n"
            "• **Whitefly Check:** If leaves curl upward before falling, place 6 yellow sticky traps/acre and spray Neem Oil 10,000 PPM (5 ml/L)."
        ),
        "te": (
            "టమోటా ఆకులు & పూత రాలడానికి ప్రధాన కారణాలు నీటి ఒత్తిడి, అధిక ఎండ లేదా బోరాన్ లోపం:\n"
            "• **నీటి యాజమాన్యం:** పొలంలో నీరు నిలవకుండా ఉదయం పూట తేలికపాటి తడి ఇవ్వండి.\n"
            "• **పోషక పిచికారీ:** ఆకులు, పూత రాలకుండా బోరాన్ (1 g/L) + సూక్ష్మ పోషకాలు (2 g/L) పిచికారీ చేయండి.\n"
            "• **తెల్లదోమ నివారణ:** ఆకులు ముడుచుకుని రాలుతుంటే ఎకరానికి 6 పసుపు జిగురు అట్టలు పెట్టి, వేప నూనె (5 ml/L) పిచికారీ చేయండి."
        ),
        "hi": (
            "टमाटर में पत्ते और फूल झड़ने के मुख्य कारण नमी का असंतुलन, तेज गर्मी या बोरॉन की कमी हैं:\n"
            "• **सिंचाई:** खेत में जलभराव न होने दें और सुबह हल्की सिंचाई करें।\n"
            "• **पोषण छिड़काव:** बोरॉन (1 g/L) और सूक्ष्म पोषक तत्व (2 g/L) का छिड़काव करें।\n"
            "• **सफेद मक्खी नियंत्रण:** पत्ते मुड़ रहे हों तो 5 ml/L नीम तेल छिड़कें।"
        ),
    },
    {
        "id": "tomato_blight",
        "crop": "Tomato",
        "topic": "Tomato Early & Late Blight",
        "en": (
            "Dark concentric spots and yellowing on lower tomato leaves indicate Early or Late Blight:\n"
            "• **Sanitation:** Prune and destroy infected lower leaves; avoid evening overhead watering.\n"
            "• **Organic:** Spray *Trichoderma viride* (5 g/L) or Cold-Pressed Neem Oil (5 ml/L) every 7 days.\n"
            "• **Chemical:** Spray Mancozeb 75% WP (2.5 g/L) or Copper Oxychloride (2.5 g/L)."
        ),
        "te": (
            "టమోటా ఆకులపై నల్లటి వలయాకార మచ్చలు Early/Late Blight లక్షణాలు:\n"
            "• **నివారణ:** వ్యాధి సోకిన కింది ఆకులను తొలగించి నాశనం చేయండి.\n"
            "• **సేంద్రీయ:** ట్రైకోడెర్మా విరిడి (5 g/L) లేదా వేప నూనె (5 ml/L) పిచికారీ చేయండి.\n"
            "• **రసాయన:** మాంకోజెబ్ 75% WP (2.5 g/L) లేదా కాపర్ ఆక్సిక్లోరైడ్ (2.5 g/L) వాడండి."
        ),
        "hi": (
            "टमाटर की निचली पत्तियों पर गहरे धब्बे झुलसा रोग (Blight) के लक्षण हैं:\n"
            "• **स्वच्छता:** संक्रमित निचली पत्तियों को तोड़कर नष्ट करें।\n"
            "• **जैविक:** ट्राइकोडर्मा विरिडी (5 g/L) या नीम तेल (5 ml/L) छिड़कें।\n"
            "• **रासायनिक:** मैंकोजेब 75% WP (2.5 g/L) का छिड़काव करें।"
        ),
    },
    {
        "id": "tomato_wilt",
        "crop": "Tomato",
        "topic": "Tomato Fusarium / Bacterial Wilt",
        "en": (
            "Sudden drooping of green tomato leaves points to soil-borne Wilt:\n"
            "• **Root Drench:** Drench the root zone with *Pseudomonas fluorescens* (10 g/L) or *Trichoderma viride* (10 g/L).\n"
            "• **Drainage:** Uproot severely wilted plants and improve raised-bed drainage."
        ),
        "te": (
            "పచ్చని టమోటా ఆకులు ఒక్కసారిగా వడలిపోవడం వడలు తెగులు (Wilt) లక్షణం:\n"
            "• **వేరు ద్రావణం:** వేరు భాగాన్ని *Pseudomonas fluorescens* (10 g/L) లేదా *Trichoderma viride* (10 g/L) తో తడపండి.\n"
            "• **నీటి పారుదల:** తీవ్రంగా వడలిన మొక్కలను పీకి నాశనం చేయండి."
        ),
        "hi": (
            "हरे पौधों का अचानक मुरझाना उकठा रोग (Wilt) का संकेत है:\n"
            "• **जड़ उपचार:** जड़ों के पास *Pseudomonas fluorescens* (10 g/L) की ड्रेंचिंग करें।"
        ),
    },
    {
        "id": "paddy_blight_coastal",
        "crop": "Paddy",
        "topic": "Paddy Bacterial Leaf Blight & Yellowing",
        "en": (
            "Yellowing along paddy leaf margins after rain indicates Bacterial Leaf Blight or nutrient leaching:\n"
            "• **Water & Urea:** Drain excess standing water for 3–4 days and pause Urea top-dressing temporarily.\n"
            "• **Treatment:** Spray *Pseudomonas fluorescens* (10 g/L) or Copper Hydroxide 77% WP (2 g/L), and apply Potash (MOP 15 kg/acre)."
        ),
        "te": (
            "వర్షాల తర్వాత వరి ఆకుల అంచులు పసుపు రంగులోకి మారడం ఆకు ఎండు తెగులు లక్షణం:\n"
            "• **నీరు & యూరియా:** పొలంలో నిలిచిన నీటిని 3-4 రోజులు బయటకు పంపి, యూరియా వేయడం తాత్కాలికంగా ఆపండి.\n"
            "• **నివారణ:** *Pseudomonas fluorescens* (10 g/L) లేదా కాపర్ హైడ్రాక్సైడ్ (2 g/L) పిచికారీ చేసి, ఎకరానికి 15 కిలోల పొటాష్ వేయండి."
        ),
        "hi": (
            "बारिश के बाद धान की पत्तियों के किनारे पीले पड़ना झुलसा रोग का संकेत है:\n"
            "• **पानी व यूरिया:** खेत से अतिरिक्त पानी निकालें और यूरिया रोक दें।\n"
            "• **उपचार:** स्यूडोमोनास फ्लोरेसेंस (10 g/L) या कॉपर हाइड्रॉक्साइड (2 g/L) छिड़कें।"
        ),
    },
    {
        "id": "cotton_sucking_bollworm",
        "crop": "Cotton",
        "topic": "Cotton Sucking Pests & Pink Bollworm",
        "en": (
            "Cotton Sucking Pests & Pink Bollworm IPM:\n"
            "• **Traps:** Install 6 yellow sticky traps and 5 pheromone traps per acre.\n"
            "• **Bio-Control:** Spray 5% Neem Seed Kernel Extract (NSKE) or Azadirachtin 1500 PPM (3 ml/L) and release *Trichogramma* cards (50,000/ha)."
        ),
        "te": (
            "పత్తి రసం పీల్చే పురుగులు & గులాబీ రంగు కాయతొలుచు పురుగు నివారణ:\n"
            "• **బుట్టలు:** ఎకరానికి 6 పసుపు జిగురు అట్టలు, 5 లింగాకర్షక బుట్టలు అమర్చండి.\n"
            "• **పిచికారీ:** 5% వేప గింజల కషాయం (NSKE) లేదా అజాడిరక్టిన్ 1500 PPM (3 ml/L) పిచికారీ చేయండి."
        ),
        "hi": (
            "कपास में रस चूसक कीट व गुलाबी सुंडी प्रबंधन:\n"
            "• **ट्रैप:** प्रति एकड़ 6 पीले चिपचिपे जाल और 5 फेरोमोन ट्रैप लगाएं।\n"
            "• **छिड़काव:** 5% नीम बीज अर्क (NSKE) या एज़ाडिरेक्टिन (3 ml/L) का छिड़काव करें।"
        ),
    },
    {
        "id": "wheat_rust",
        "crop": "Wheat",
        "topic": "Wheat Yellow Rust & CRI Irrigation",
        "en": (
            "Wheat Yellow Rust & Irrigation Care:\n"
            "• **Fungicide:** Spray Propiconazole 25% EC (1 ml/L) immediately on spotting yellow powdery stripes.\n"
            "• **Irrigation:** Ensure critical irrigation at Crown Root Initiation (CRI, 21 days after sowing)."
        ),
        "te": "గోధుమ ఆకులపై పసుపు చారలు కనిపిస్తే ప్రొపికోనజోల్ 25% EC (1 ml/L) పిచికారీ చేయండి.",
        "hi": "गेहूं में पीली धारियां दिखते ही प्रोपिकोनाज़ोल 25% EC (1 ml/L) का छिड़काव करें।",
    },
    {
        "id": "general_npk_schemes",
        "crop": "General",
        "topic": "Balanced NPK & Govt Schemes (PM-KISAN / PMFBY)",
        "en": (
            "Nutrition & Government Farmer Schemes:\n"
            "• **Foliar Boost:** Spray NPK 19:19:19 (5 g/L) during vegetative growth.\n"
            "• **PM-KISAN:** ₹6,000/year in 3 installments via DBT.\n"
            "• **PMFBY Insurance:** Report weather crop loss within 72 hours (Helpline: 14447)."
        ),
        "te": (
            "పోషకాలు & ప్రభుత్వ పథకాలు:\n"
            "• **PM-KISAN:** ఏడాదికి ₹6,000 మూడు విడతల్లో నేరుగా ఖాతాలో జమ.\n"
            "• **PMFBY బీమా:** పంట నష్టం జరిగిన 72 గంటల్లో 14447 నంబర్‌కు తెలియజేయండి."
        ),
        "hi": (
            "पोषण व सरकारी योजनाएं:\n"
            "• **PM-KISAN:** ₹6,000/वर्ष तीन किस्तों में DBT द्वारा।\n"
            "• **PMFBY बीमा:** फसल नुकसान की सूचना 72 घंटे में 14447 पर दें।"
        ),
    },
]

vectorstore = None
rag_status = "initializing"


def init_rag():
    global vectorstore, rag_status
    try:
        from langchain_core.documents import Document
        from langchain_huggingface import HuggingFaceEmbeddings
        from langchain_community.vectorstores import Chroma

        embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")
        docs = [
            Document(
                page_content=f"{d['crop']} - {d['topic']}: {d['en']}",
                metadata={"id": d["id"], "crop": d["crop"], "topic": d["topic"]},
            )
            for d in AGRI_KNOWLEDGE_DOCS
        ]
        persist_dir = os.path.join(os.path.dirname(__file__), "chroma_db_v3")
        vectorstore = Chroma.from_documents(
            documents=docs,
            embedding=embeddings,
            collection_name="agrisphere_kb_v3",
            persist_directory=persist_dir,
        )
        rag_status = "LangChain + ChromaDB + HuggingFace Active"
    except Exception as e:
        rag_status = f"Hybrid Grounded Retrieval ({type(e).__name__})"


init_rag()


class ChatTurn(BaseModel):
    role: str
    content: str


class FieldAdvisoryRequest(BaseModel):
    query: Optional[str] = ""
    crop_type: Optional[str] = "Tomato"
    state: Optional[str] = ""
    district: Optional[str] = ""
    growth_stage: Optional[str] = ""
    soil_type: Optional[str] = ""
    days_since_spray: Optional[int] = 10
    language: Optional[str] = "en"
    vision_hint: Optional[str] = ""
    vision_conf: Optional[float] = 0.0
    history: Optional[List[ChatTurn]] = []


GREETING_PATTERNS = re.compile(
    r"^(hi|hello|hey|namaste|namaskaram|vanakkam|good\s*(morning|afternoon|evening)|how\s*are\s*you|who\s*are\s*you|what\s*can\s*you\s*do|help)[\s!?.]*$",
    re.IGNORECASE,
)
THANKS_PATTERNS = re.compile(r"^(thanks|thank\s*you|ok|okay|got\s*it|great|nice|super|dhanyavadalu)[\s!?.]*$", re.IGNORECASE)


def build_conversational_reply(req: FieldAdvisoryRequest) -> Dict[str, Any]:
    lang = req.language if req.language in ("en", "te", "hi") else "en"
    raw_q = (req.query or "").strip()
    crop = (req.crop_type or "Tomato").strip()

    # 1. Handle greetings naturally instead of dumping random crop treatments
    if GREETING_PATTERNS.match(raw_q):
        greetings = {
            "en": (
                f"Hello! I'm KisanMitra, your AgriSphere agronomy assistant.\n\n"
                f"I see you currently have **{crop}** selected. Tell me what you're noticing in the field (for example: *yellowing leaves*, *leaves falling*, *pests*, *fertilizer schedule*, or *PM-KISAN schemes*), and I'll walk you through the exact steps."
            ),
            "te": (
                f"నమస్కారం! నేను మీ AgriSphere వ్యవసాయ సహాయకుడిని (KisanMitra).\n\n"
                f"ప్రస్తుతం మీరు **{crop}** పంటను ఎంచుకున్నారు. మీ పొలంలో కనిపిస్తున్న సమస్యను (ఉదాహరణకు: *ఆకులు రాలడం*, *ఆకుమచ్చ*, *పురుగుల నివారణ*, లేదా *ప్రభుత్వ పథకాలు*) అడగండి, నేను వివరంగా సలహా ఇస్తాను."
            ),
            "hi": (
                f"नमस्ते! मैं KisanMitra हूँ, आपका AgriSphere कृषि सहायक।\n\n"
                f"अभी आपने **{crop}** चुना है। अपने खेत की समस्या बताएं (जैसे: *पत्ते झड़ना*, *पीलापन*, *कीट नियंत्रण*, या *सरकारी योजनाएं*), मैं आपको सही समाधान बताऊंगा।"
            ),
        }
        return {"reply_text": greetings[lang], "sources": []}

    # 2. Handle acknowledgments / thank-yous
    if THANKS_PATTERNS.match(raw_q):
        thanks = {
            "en": f"You're welcome! Let me know if you'd like dosage calculations per acre, organic alternatives, or weather spray timing for your **{crop}** crop.",
            "te": f"ధన్యవాదాలు! మీ **{crop}** పంటకు ఎకరానికి మందు మోతాదు లేదా సేంద్రీయ ప్రత్యామ్నాయాల గురించి ఇంకా ఏమైనా సందేహాలు ఉంటే అడగండి.",
            "hi": f"स्वागत है! यदि आपको अपनी **{crop}** फसल के लिए प्रति एकड़ मात्रा या जैविक विकल्प जानना हो, तो बेझिझक पूछें।",
        }
        return {"reply_text": thanks[lang], "sources": []}

    # 3. Combine recent user conversation context for follow-up questions ("what about dosage?", "organic option?")
    recent_user_msgs = [t.content for t in (req.history or [])[-4:] if t.role == "user"]
    contextual_query = " ".join(recent_user_msgs[-2:] + [raw_q, req.vision_hint or ""]).strip()

    # 4. Semantic ChromaDB retrieval prioritized by selected crop
    matched = []
    if vectorstore is not None:
        hits = vectorstore.similarity_search_with_score(f"{crop}: {contextual_query}", k=4)
        crop_hits = [h for h in hits if h[0].metadata.get("crop", "").lower() == crop.lower()]
        chosen = crop_hits[:2] if crop_hits else hits[:2]
        for doc, score in chosen:
            item = next((x for x in AGRI_KNOWLEDGE_DOCS if x["id"] == doc.metadata.get("id")), None)
            if item:
                matched.append({**item, "score": round(float(score), 4)})

    if not matched:
        q_words = set(contextual_query.lower().split())
        scored = []
        for item in AGRI_KNOWLEDGE_DOCS:
            sc = 5 if item["crop"].lower() == crop.lower() else 0
            sc += len(q_words.intersection(set((item["topic"] + " " + item["en"]).lower().split())))
            scored.append((sc, item))
        scored.sort(key=lambda x: x[0], reverse=True)
        matched = [{**it, "score": float(sc)} for sc, it in scored[:2]]

    primary = matched[0]
    protocol = primary.get(lang) or primary["en"]

    follow_up = {
        "en": "\n\nWould you like the exact per-acre spray tank dosage, or are you seeing any pests on the underside of the leaves?",
        "te": "\n\nమీకు ఎకరానికి ట్యాంక్ మోతాదు వివరాలు కావాలా, లేదా ఆకుల అడుగు భాగంలో ఏవైనా పురుగులు కనిపిస్తున్నాయా?",
        "hi": "\n\nक्या आपको प्रति एकड़ टैंक की सटीक मात्रा चाहिए, या पत्तियों के नीचे कोई कीट भी दिख रहे हैं?",
    }[lang]

    return {
        "reply_text": f"{protocol}{follow_up}",
        "sources": [{"topic": m["topic"], "crop": m["crop"], "score": m["score"]} for m in matched],
    }


@app.get("/health")
def health():
    return {"status": "online", "engine": rag_status}


@app.post("/rag/query")
def rag_query(req: FieldAdvisoryRequest):
    result = build_conversational_reply(req)
    return {
        "status": "success",
        "engine": rag_status,
        "reply_text": result["reply_text"],
        "retrieved_sources": result["sources"],
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)