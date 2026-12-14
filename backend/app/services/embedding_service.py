"""
Vector Embedding Service
Supports FastEmbed (local CPU ONNX), Google Gemini text-embedding-004, and OpenAI.
"""
from typing import List, Optional
import math
import random
from app.config import settings

class EmbeddingService:
    _fastembed_model = None

    @classmethod
    def _get_fastembed(cls):
        if cls._fastembed_model is None:
            try:
                print(f"[FASTEMBED LOG] Initializing FastEmbed model '{settings.EMBEDDING_MODEL}'...", flush=True)
                from fastembed import TextEmbedding
                cls._fastembed_model = TextEmbedding(model_name=settings.EMBEDDING_MODEL)
                print(f"[FASTEMBED LOG] FastEmbed model '{settings.EMBEDDING_MODEL}' initialized successfully.", flush=True)
            except Exception as e:
                print(f"[FASTEMBED LOG ERROR] FastEmbed initialization failed: {e}", flush=True)
                cls._fastembed_model = None
        return cls._fastembed_model

    @classmethod
    def generate_embeddings(cls, texts: List[str]) -> List[List[float]]:
        """
        Generates vector embeddings for a list of string inputs.
        """
        if not texts:
            return []

        # 1. FastEmbed Local CPU ONNX Mode (Zero Cost, Offline Capable)
        if settings.EMBEDDING_PROVIDER == "fastembed":
            print(f"[FASTEMBED LOG] Getting model for {len(texts)} texts...", flush=True)
            model = cls._get_fastembed()
            if model is not None:
                try:
                    print(f"[FASTEMBED LOG] Embedding {len(texts)} chunks...", flush=True)
                    embeddings = list(model.embed(texts))
                    print(f"[FASTEMBED LOG] Embedding finished successfully for {len(embeddings)} chunks.", flush=True)
                    return [emb.tolist() for emb in embeddings]
                except Exception as e:
                    print(f"[FASTEMBED LOG ERROR] FastEmbed embedding error: {e}", flush=True)

        # 2. Google Gemini Embedding Mode
        if settings.EMBEDDING_PROVIDER == "gemini" and settings.GEMINI_API_KEY:
            try:
                from google import genai
                client = genai.Client(api_key=settings.GEMINI_API_KEY)
                result = client.models.embed_content(
                    model="text-embedding-004",
                    contents=texts
                )
                return [embedding.values for embedding in result.embeddings]
            except Exception as e:
                print(f"[-] Gemini Embedding error: {e}")

        # 3. OpenAI Embedding Mode
        if settings.EMBEDDING_PROVIDER == "openai" and settings.OPENAI_API_KEY:
            try:
                from openai import OpenAI
                client = OpenAI(api_key=settings.OPENAI_API_KEY)
                response = client.embeddings.create(
                    input=texts,
                    model="text-embedding-3-small"
                )
                return [d.embedding for d in response.data]
            except Exception as e:
                print(f"[-] OpenAI Embedding error: {e}")

        # 4. Deterministic Pseudo-Vector Fallback for Testing / Dry-Run (Dimension: 384)
        dimension = settings.EMBEDDING_DIMENSION or 384
        fallback_results = []
        for text in texts:
            # Deterministic hash seed based on text content
            seed = sum(ord(c) for c in text[:100])
            rng = random.Random(seed)
            raw = [rng.gauss(0, 1) for _ in range(dimension)]
            norm = math.sqrt(sum(x * x for x in raw)) or 1.0
            fallback_results.append([round(x / norm, 6) for x in raw])

        return fallback_results

    @classmethod
    def generate_single_embedding(cls, text: str) -> List[float]:
        results = cls.generate_embeddings([text])
        return results[0] if results else []
