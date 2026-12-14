"""
RAG (Retrieval-Augmented Generation) & AI Service
Handles vector context retrieval, prompt assembly, citation mapping, and LLM inference.
"""
from typing import List, Dict, Any, Optional
from app.config import settings
from app.db.supabase_client import get_supabase_admin_client
from app.services.embedding_service import EmbeddingService
from app.models.ai import Citation, SummarizeResponse

class RAGService:
    @staticmethod
    def retrieve_relevant_chunks(
        workspace_id: str,
        query: str,
        document_ids: Optional[List[str]] = None,
        top_k: int = 5,
        threshold: float = 0.3
    ) -> List[Dict[str, Any]]:
        """
        Embeds query and executes stored procedure match_document_chunks in Supabase pgvector.
        """
        query_vector = EmbeddingService.generate_single_embedding(query)
        admin_client = get_supabase_admin_client()

        if admin_client is None:
            # Fallback mock chunks when running offline/local
            return []

        try:
            rpc_params = {
                "query_embedding": query_vector,
                "match_threshold": threshold,
                "match_count": top_k,
                "p_workspace_id": workspace_id,
            }
            if document_ids:
                rpc_params["p_document_ids"] = document_ids

            response = admin_client.rpc("match_document_chunks", rpc_params).execute()
            return response.data or []
        except Exception as e:
            print(f"[-] pgvector RPC search error: {e}")
            # Fallback direct query on document_chunks table
            try:
                query_res = admin_client.table("document_chunks") \
                    .select("id, document_id, chunk_index, content, metadata") \
                    .eq("workspace_id", workspace_id) \
                    .limit(top_k) \
                    .execute()
                chunks = query_res.data or []
                for c in chunks:
                    c["similarity"] = 0.85
                    c["document_title"] = "Workspace Document"
                return chunks
            except Exception as inner_e:
                print(f"[-] Fallback search failed: {inner_e}")
                return []

    @staticmethod
    def generate_chat_response(
        workspace_id: str,
        user_query: str,
        document_ids: Optional[List[str]] = None,
        history: Optional[List[Dict[str, str]]] = None
    ) -> Dict[str, Any]:
        """
        RAG Pipeline:
        1. Retrieve top-k chunks from pgvector.
        2. Build system prompt with ground-truth workspace context.
        3. Call LLM (Gemini, Groq, OpenAI) with streaming or complete text.
        4. Return answer + structured citations.
        """
        chunks = RAGService.retrieve_relevant_chunks(
            workspace_id=workspace_id,
            query=user_query,
            document_ids=document_ids,
            top_k=5
        )

        context_texts = []
        citations: List[Citation] = []

        for i, chunk in enumerate(chunks):
            doc_title = chunk.get("document_title", "Document")
            content = chunk.get("content", "")
            similarity = float(chunk.get("similarity", 0.0))
            chunk_idx = chunk.get("chunk_index", 0)

            context_texts.append(f"[{i+1}] (Source: {doc_title}, Chunk {chunk_idx}):\n{content}")
            citations.append(Citation(
                id=str(chunk.get("id", i)),
                document_id=chunk.get("document_id"),
                document_title=doc_title,
                chunk_index=chunk_idx,
                snippet=content[:200] + "..." if len(content) > 200 else content,
                similarity=similarity
            ))

        formatted_context = "\n\n".join(context_texts) if context_texts else "No relevant documents found in workspace."

        system_prompt = (
            "You are Nexora AI, a precise, intelligent second-brain assistant. "
            "Answer the user's question using ONLY the provided workspace context below. "
            "If the answer cannot be determined from the context, clearly and politely state that "
            "the current workspace notes and documents do not contain this information. "
            "Do NOT make up facts. Attribute references using bracket numbers like [1], [2] where appropriate.\n\n"
            f"=== WORKSPACE CONTEXT ===\n{formatted_context}\n========================="
        )

        answer_text = ""

        # Provider 1: Google Gemini
        if settings.DEFAULT_AI_PROVIDER == "gemini" and settings.GEMINI_API_KEY:
            try:
                from google import genai
                client = genai.Client(api_key=settings.GEMINI_API_KEY)
                prompt = f"{system_prompt}\n\nUser Question: {user_query}"
                response = client.models.generate_content(
                    model="gemini-1.5-flash",
                    contents=prompt
                )
                answer_text = response.text
            except Exception as e:
                print(f"[-] Gemini inference failed: {e}")

        # Provider 2: Groq (Llama-3)
        if not answer_text and settings.GROQ_API_KEY:
            try:
                from groq import Groq
                client = Groq(api_key=settings.GROQ_API_KEY)
                messages = [{"role": "system", "content": system_prompt}]
                if history:
                    for h in history[-4:]:
                        messages.append({"role": h.get("sender", "user"), "content": h.get("content", "")})
                messages.append({"role": "user", "content": user_query})

                completion = client.chat.completions.create(
                    model="llama-3.1-8b-instant",
                    messages=messages,
                    temperature=0.2,
                    max_tokens=1000
                )
                answer_text = completion.choices[0].message.content
            except Exception as e:
                print(f"[-] Groq inference failed: {e}")

        # Provider 3: OpenAI
        if not answer_text and settings.OPENAI_API_KEY:
            try:
                from openai import OpenAI
                client = OpenAI(api_key=settings.OPENAI_API_KEY)
                messages = [{"role": "system", "content": system_prompt}]
                if history:
                    for h in history[-4:]:
                        messages.append({"role": h.get("sender", "user"), "content": h.get("content", "")})
                messages.append({"role": "user", "content": user_query})

                completion = client.chat.completions.create(
                    model="gpt-4o-mini",
                    messages=messages,
                    temperature=0.2,
                )
                answer_text = completion.choices[0].message.content
            except Exception as e:
                print(f"[-] OpenAI inference failed: {e}")

        # Fallback if no LLM keys or offline
        if not answer_text:
            if chunks:
                answer_text = (
                    f"Based on your workspace documents, here is the relevant context found:\n\n"
                    f"{chunks[0].get('content', '')}\n\n"
                    "*(Note: Connect an API key for Groq, Gemini, or OpenAI in your settings to enable full conversational synthesis.)*"
                )
            else:
                answer_text = (
                    "I searched your workspace notes and indexed documents, but couldn't find relevant content answering your query. "
                    "Try uploading relevant documents or creating notes in this workspace first!"
                )

        return {
            "content": answer_text,
            "citations": [c.model_dump() for c in citations]
        }

    @staticmethod
    def summarize_text(text: str, format_type: str = "executive") -> SummarizeResponse:
        """
        Generates document summaries, study notes, or flashcards.
        """
        # Truncate text if excessively long for single summary pass
        input_text = text[:15000]

        prompt = (
            f"Analyze the following text and generate a structured summary in '{format_type}' format.\n"
            "Format your response as:\n"
            "Title: <A clear concise title>\n"
            "Summary: <2-3 paragraph executive summary>\n"
            "Key Points:\n- <Key point 1>\n- <Key point 2>\n- <Key point 3>\n\n"
            f"Text:\n{input_text}"
        )

        title = "Summary"
        summary_body = "Analysis completed."
        key_points = ["Main themes extracted from source text."]

        if settings.GEMINI_API_KEY:
            try:
                from google import genai
                client = genai.Client(api_key=settings.GEMINI_API_KEY)
                res = client.models.generate_content(model="gemini-1.5-flash", contents=prompt)
                summary_body = res.text
            except Exception as e:
                print(f"[-] Gemini summary failed: {e}")
        elif settings.GROQ_API_KEY:
            try:
                from groq import Groq
                client = Groq(api_key=settings.GROQ_API_KEY)
                comp = client.chat.completions.create(
                    model="llama-3.1-8b-instant",
                    messages=[{"role": "user", "content": prompt}]
                )
                summary_body = comp.choices[0].message.content
            except Exception as e:
                print(f"[-] Groq summary failed: {e}")
        else:
            summary_body = input_text[:400] + "..." if len(input_text) > 400 else input_text
            key_points = ["Extracted initial context block.", "Add an LLM API key for full AI study note generation."]

        return SummarizeResponse(
            title=title,
            summary=summary_body,
            key_points=key_points
        )
