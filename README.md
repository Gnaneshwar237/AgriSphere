# AgriSphere — Agricultural Intelligence & Traceability Platform

## Run the Web & API Server (Terminal 1)
```bash
npm install
npm start
```
Open `http://localhost:3000`.

## Run the LangChain + ChromaDB + Hugging Face RAG Service (Terminal 2)
```bash
cd rag_service
pip install -r requirements.txt
python rag_engine.py
```

## Run the Flutter Mobile Companion (Optional)
```bash
cd flutter_companion
flutter pub get
flutter run
```
