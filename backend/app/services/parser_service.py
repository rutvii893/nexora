"""
Document Parsing & Text Chunking Service
Supports PDF, DOCX, TXT, and Markdown files with recursive text chunking.
"""
import io
import re
from typing import List, Dict, Any

class ParserService:
    @staticmethod
    def extract_text_from_bytes(file_bytes: bytes, file_name: str, file_type: str) -> str:
        """
        Extracts clean text from raw file bytes according to file type/extension.
        """
        lower_name = file_name.lower()

        if lower_name.endswith(".pdf") or "pdf" in file_type:
            try:
                import pypdf
                reader = pypdf.PdfReader(io.BytesIO(file_bytes))
                text_pages = []
                for i, page in enumerate(reader.pages):
                    page_text = page.extract_text() or ""
                    if page_text.strip():
                        text_pages.append(f"[Page {i+1}]\n{page_text}")
                return "\n\n".join(text_pages)
            except Exception as e:
                # Fallback to plain decoding if PDF parsing encounters an error
                return f"Error extracting PDF: {str(e)}"

        elif lower_name.endswith(".docx") or "wordprocessingml" in file_type:
            try:
                import docx
                doc = docx.Document(io.BytesIO(file_bytes))
                paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
                return "\n\n".join(paragraphs)
            except Exception as e:
                return f"Error extracting DOCX: {str(e)}"

        else:
            # Default text / markdown decoding with multiple fallback encodings
            for enc in ["utf-8", "latin-1", "utf-16"]:
                try:
                    return file_bytes.decode(enc)
                except UnicodeDecodeError:
                    continue
            return file_bytes.decode("utf-8", errors="ignore")

    @staticmethod
    def chunk_text(
        text: str,
        chunk_size: int = 500,
        chunk_overlap: int = 50
    ) -> List[Dict[str, Any]]:
        """
        Recursively splits text into overlapping chunks suitable for embedding models.
        Preserves paragraph and sentence boundaries wherever possible.
        """
        if not text or not text.strip():
            return []

        # Split into logical paragraphs first
        paragraphs = re.split(r"\n\s*\n", text)
        chunks: List[Dict[str, Any]] = []
        current_chunk = []
        current_length = 0

        for para in paragraphs:
            para = para.strip()
            if not para:
                continue

            para_words = para.split()
            para_length = len(para_words)

            # If a single paragraph exceeds chunk size, split it by sentences or word count
            if para_length > chunk_size:
                sentences = re.split(r"(?<=[.!?])\s+", para)
                for sentence in sentences:
                    sentence_words = sentence.split()
                    if current_length + len(sentence_words) > chunk_size and current_chunk:
                        chunk_str = " ".join(current_chunk)
                        chunks.append({
                            "chunk_index": len(chunks),
                            "content": chunk_str,
                            "token_count": len(current_chunk)
                        })
                        # Keep overlap words
                        overlap_words = current_chunk[-chunk_overlap:] if chunk_overlap < len(current_chunk) else current_chunk
                        current_chunk = list(overlap_words)
                        current_length = len(current_chunk)

                    current_chunk.extend(sentence_words)
                    current_length += len(sentence_words)
            else:
                if current_length + para_length > chunk_size and current_chunk:
                    chunk_str = " ".join(current_chunk)
                    chunks.append({
                        "chunk_index": len(chunks),
                        "content": chunk_str,
                        "token_count": len(current_chunk)
                    })
                    overlap_words = current_chunk[-chunk_overlap:] if chunk_overlap < len(current_chunk) else current_chunk
                    current_chunk = list(overlap_words)
                    current_length = len(current_chunk)

                current_chunk.extend(para_words)
                current_length += para_length

        if current_chunk:
            chunk_str = " ".join(current_chunk)
            chunks.append({
                "chunk_index": len(chunks),
                "content": chunk_str,
                "token_count": len(current_chunk)
            })

        return chunks
