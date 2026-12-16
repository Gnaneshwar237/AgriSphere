import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;

void main() => runApp(const AgriSphereApp());

class AgriSphereApp extends StatelessWidget {
  const AgriSphereApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'AgriSphere Mobile',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(colorSchemeSeed: const Color(0xFF1B4332), useMaterial3: true),
      home: const AgriHomeScreen(),
    );
  }
}

class AgriHomeScreen extends StatefulWidget {
  const AgriHomeScreen({super.key});

  @override
  State<AgriHomeScreen> createState() => _AgriHomeScreenState();
}

class _AgriHomeScreenState extends State<AgriHomeScreen> {
  final String baseUrl = 'http://10.0.2.2:3000';
  final TextEditingController _batchCtrl = TextEditingController(text: 'AGRI-TOM-1200-F4A8');
  final TextEditingController _ragCtrl = TextEditingController();
  String _batchSummary = 'Tap Verify Batch to inspect SHA-256 passport.';
  String _ragAnswer = 'Ask KisanMitra RAG for field crop guidance.';
  bool _loading = false;

  Future<void> verifyBatch() async {
    setState(() => _loading = true);
    try {
      final res = await http.get(Uri.parse('$baseUrl/api/v1/traceability/batches/${_batchCtrl.text.trim()}'));
      final body = jsonDecode(res.body);
      if (body['status'] == 'success') {
        final d = body['data'];
        setState(() {
          _batchSummary = '${d['crop_name']} (${d['crop_variety']})\nOrigin: ${d['farm_location']}\nStatus: ${d['status']} | Grade: ${d['quality_grade']}';
        });
      }
    } catch (e) {
      setState(() => _batchSummary = 'Connection error: $e');
    } finally {
      setState(() => _loading = false);
    }
  }

  Future<void> askRag() async {
    if (_ragCtrl.text.trim().isEmpty) return;
    setState(() => _loading = true);
    try {
      final res = await http.post(
        Uri.parse('$baseUrl/api/v1/bot/query'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({'query': _ragCtrl.text.trim(), 'crop_type': 'Paddy', 'language': 'en'}),
      );
      final body = jsonDecode(res.body);
      setState(() => _ragAnswer = body['reply_text'] ?? 'No response');
    } catch (e) {
      setState(() => _ragAnswer = 'Connection error: $e');
    } finally {
      setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('AgriSphere Field Companion')),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Produce Traceability Passport', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                    const SizedBox(height: 10),
                    TextField(controller: _batchCtrl, decoration: const InputDecoration(labelText: 'Batch ID', border: OutlineInputBorder())),
                    const SizedBox(height: 10),
                    FilledButton.icon(onPressed: _loading ? null : verifyBatch, icon: const Icon(Icons.qr_code_scanner), label: const Text('Verify Batch')),
                    const SizedBox(height: 10),
                    Text(_batchSummary),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('KisanMitra RAG Advisory', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                    const SizedBox(height: 10),
                    TextField(controller: _ragCtrl, decoration: const InputDecoration(labelText: 'Describe crop symptoms', border: OutlineInputBorder())),
                    const SizedBox(height: 10),
                    FilledButton.icon(onPressed: _loading ? null : askRag, icon: const Icon(Icons.psychology), label: const Text('Generate Advisory')),
                    const SizedBox(height: 10),
                    Text(_ragAnswer),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
