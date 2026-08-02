---
title: "RAG Dasar"
excerpt: "Pelajari bagaimana Retrieval-Augmented Generation menggabungkan pencarian dokumen dengan LLM."
order: 3
category: "Generative AI"
level: "Menengah"
tags: ["RAG", "Vector Search"]
---

# RAG Dasar

RAG menambahkan konteks dari dokumen yang relevan sebelum LLM menghasilkan jawaban. Pendekatan ini membantu jawaban lebih terarah dan berbasis sumber data.

## Alur RAG

1. Pecah dokumen menjadi potongan kecil.
2. Ubah potongan menjadi embedding dan simpan di vector database.
3. Ambil potongan paling relevan untuk pertanyaan pengguna.
4. Kirim konteks tersebut bersama pertanyaan ke LLM.
