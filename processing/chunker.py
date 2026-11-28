"""
Semantic chunking helper for dividing long document bodies into contextually
cohesive pieces with overlap along sentence and paragraph boundaries.
"""

import re
from typing import List

class SemanticChunker:
    """
    Splits text into semantically cohesive chunks.
    Uses paragraph and sentence boundaries to avoid breaking context,
    aiming for a target chunk size (in characters) while maintaining coherence.
    """
    def __init__(self, target_size: int = 600, overlap: int = 150):
        self.target_size = target_size
        self.overlap = overlap

    def split_text(self, text: str) -> List[str]:
        if not text or not text.strip():
            return []

        # Split into paragraphs first
        paragraphs = re.split(r'\n\s*\n', text)
        chunks = []
        current_chunk = []
        current_length = 0

        for para in paragraphs:
            para = para.strip()
            if not para:
                continue

            # If the paragraph itself fits comfortably, add it
            para_len = len(para)
            if current_length + para_len <= self.target_size:
                current_chunk.append(para)
                current_length += para_len + 2  # account for paragraph joiner
            else:
                # If paragraph is too big, split it into sentences
                sentences = re.split(r'(?<=[.!?])\s+', para)
                for sentence in sentences:
                    sent_len = len(sentence)
                    # If single sentence is extremely long, split by characters
                    if sent_len > self.target_size:
                        if current_chunk:
                            chunks.append("\n\n".join(current_chunk))
                            current_chunk = []
                            current_length = 0
                        # Hard character splitting for extremely long sentences
                        for i in range(0, sent_len, self.target_size - self.overlap):
                            chunks.append(sentence[i:i + self.target_size])
                    elif current_length + sent_len <= self.target_size:
                        current_chunk.append(sentence)
                        current_length += sent_len + 1  # space joiner
                    else:
                        # Chunk is full, output it
                        chunks.append(" ".join(current_chunk))
                        # Keep overlap (last few sentences) for context continuity
                        overlap_chunk = []
                        overlap_len = 0
                        for sent in reversed(current_chunk):
                            if overlap_len + len(sent) <= self.overlap:
                                overlap_chunk.insert(0, sent)
                                overlap_len += len(sent) + 1
                            else:
                                break
                        current_chunk = overlap_chunk + [sentence]
                        current_length = sum(len(s) for s in current_chunk) + len(current_chunk) - 1

        if current_chunk:
            chunks.append("\n\n".join(current_chunk) if "\n\n" in text else " ".join(current_chunk))

        # Filter out empty or extremely small chunks
        return [c.strip() for c in chunks if len(c.strip()) >= 50]
