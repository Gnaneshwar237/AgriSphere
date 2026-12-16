# AgriSphere — Agricultural Intelligence & Produce Traceability Platform

**AgriSphere** is a multi-module agricultural intelligence, supply-chain traceability, and farm operations platform combining a web & API server (`Node.js` / `HTML` / `CSS` / `JavaScript` with **Chart.js** and **SweetAlert2**), a **LangChain + ChromaDB + Hugging Face RAG** service, **Agribot** AI assistance (powered via **Google Gemini**), and an optional **Flutter** mobile companion.

It is designed around practical Indian agricultural supply-chain and field workflows—from executive farm/financial overviews and field sensor monitoring to produce verification, warehouse inventory, cold-chain logistics, and integrated pest management (IPM).

---

## Core Modules & Services

- **Executive Overview Dashboard:** Tracks financial metrics, field activity, and operational KPIs with interactive charts and alerts.
- **IoT Field Sensors Monitoring:** Monitors soil, moisture, and field telemetry across plots.
- **Produce Traceability Verification (`verify-produce.html`):** Supports batch/origin verification and supply-chain transparency for agricultural produce.
- **Warehouse Control Center (`warehouse_control.html`):** Manages storage conditions, stock levels, and inventory movement.
- **Cold-Chain Logistics Hub (`logistics_hub.html`):** Tracks temperature-sensitive transport and distribution workflows.
- **IPM Pest Suite (`pest_suite.html`):** Assists with integrated pest management and crop protection workflows.
- **Agribot & RAG Intelligence (`rag_service`):** Pairs **LangChain**, **ChromaDB**, and **Hugging Face** embeddings/retrieval with conversational AI assistance.
- **Flutter Companion (`flutter_companion`):** Optional cross-platform mobile client for on-the-go access.

---

## Repository Layout

```text
AgriSphere/
├── README.md
├── package.json
├── package-lock.json
├── .gitignore
├── rag_service/          # LangChain + ChromaDB + Hugging Face RAG service
└── flutter_companion/    # Optional Flutter mobile companion app
