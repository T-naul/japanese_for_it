from dataclasses import dataclass, field
import re
from .pdf_parser import ParsedPage

FULLWIDTH_DIGITS = str.maketrans("０１２３４５６７８９", "0123456789")

KANJI_NUMS = {
    "一": 1, "二": 2, "三": 3, "四": 4, "五": 5,
    "六": 6, "七": 7, "八": 8, "九": 9, "十": 10,
    "十一": 11, "十二": 12, "十三": 13, "十四": 14, "十五": 15,
    "十六": 16, "十七": 17, "十八": 18, "十九": 19, "二十": 20,
    "二十一": 21, "二十二": 22, "二十三": 23, "二十四": 24, "二十五": 25,
    "二十六": 26, "二十七": 27, "二十八": 28, "二十九": 29, "三十": 30,
}

ROMAN_NUMS = {
    "I": 1, "II": 2, "III": 3, "IV": 4, "V": 5,
    "VI": 6, "VII": 7, "VIII": 8, "IX": 9, "X": 10,
    "XI": 11, "XII": 12, "XIII": 13, "XIV": 14, "XV": 15,
    "XVI": 16, "XVII": 17, "XVIII": 18, "XIX": 19, "XX": 20,
}

LESSON_PATTERNS = [
    # Japanese patterns: 第1課, 第1回, 第1章, 第1節, 第1ユニット, レッスン1
    re.compile(r"第\s*([0-9０-９]+)\s*(?:課|回|章|部|節|ユニット)"),
    re.compile(r"第\s*([一二三四五六七八九十]+)\s*(?:課|回|章|部|節|ユニット)"),
    re.compile(r"(?:レッスン|ユニット|チャプター)\s*([0-9０-９]+)", re.IGNORECASE),
    re.compile(r"(?:Lesson|LESSON|L\.)\s*([0-9]+)", re.IGNORECASE),
    re.compile(r"(?:Unit|UNIT)\s*([0-9]+)", re.IGNORECASE),
    re.compile(r"(?:Chapter|CHAPTER|Part|PART|Section|SECTION)\s*([0-9]+)", re.IGNORECASE),
    re.compile(r"(?:Lesson|Unit|Chapter|Part)\s*([IVXLCDM]+)", re.IGNORECASE),
    # Vietnamese patterns: Bài 1, Bài học 1, Chương 1, Phần 1, Ngày 1, Tuần 1, Chủ đề 1
    re.compile(r"(?:Bài\s*học|Bài|Chương|Phần|Mục|Ngày|Tuần|Chủ\s*đề|Tiết)\s*([0-9]+)", re.IGNORECASE),
    re.compile(r"(?:Bài\s*học|Bài|Chương|Phần)\s*([IVXLCDM]+)", re.IGNORECASE),
]


@dataclass
class DocumentChunk:
    chunk_index: int
    page_start: int
    page_end: int
    text: str
    metadata: dict = field(default_factory=dict)


def is_table_of_contents_page(text: str) -> bool:
    """
    Detects if a page belongs to Table of Contents, Index, or Front matter.
    """
    if not text:
        return False

    # Check for TOC title keywords
    toc_title_pattern = re.compile(
        r"(?:C\s*O\s*N\s*T\s*E\s*N\s*T|CONTENTS?|TABLE\s+OF\s+CONTENTS|目\s*次|も\s*く\s*じ|MỤC\s*LỤC|INDEX)",
        re.IGNORECASE,
    )
    if toc_title_pattern.search(text):
        return True

    # Check if page has multiple unit/lesson markers (TOC index listing)
    unit_matches = re.findall(
        r"(?:Unit|UNIT|第\s*\d+\s*課|Lesson|LESSON|Chapter|CHAPTER)\s*([0-9]+)",
        text,
    )
    if len(unit_matches) >= 2:
        return True

    return False


def is_answer_key_or_back_matter_page(text: str) -> bool:
    """
    Detects if a page belongs to Answer Keys (解答), Back matter, or Index at the end of the textbook.
    """
    if not text:
        return False

    # Check for Answer key keywords
    if re.search(r"(?:解答|答え|別冊|Answer\s*Key|Solutions)", text, re.IGNORECASE):
        return True

    # Check for exercise page references like (P.18), (Po 18), (Pig 18) combined with Unit marker
    if re.search(r"\(P[a-z0-9\.\s]*\d+\)", text, re.IGNORECASE) and re.search(r"(?:Unit|練習問題)", text):
        return True

    # Check for condensed answer sequences like "1. b 2. d 3. a" or "1. 高い 2. 立てる 3. とる"
    dense_answers = re.findall(r"\b[0-9]{1,2}[\.\s]+[^\n]{1,15}", text)
    if len(dense_answers) >= 8 and re.search(r"練習問題", text):
        return True

    return False


def detect_lesson_number(text: str) -> int | None:
    """
    Detects lesson/unit/chapter numbers from page text across Japanese, English, and Vietnamese structures.
    Returns None if page is identified as Table of Contents or Answer Keys.
    """
    if not text or is_table_of_contents_page(text) or is_answer_key_or_back_matter_page(text):
        return None
    for pattern in LESSON_PATTERNS:
        match = pattern.search(text)
        if match:
            val = match.group(1).strip()
            if val in KANJI_NUMS:
                return KANJI_NUMS[val]
            val_upper = val.upper()
            if val_upper in ROMAN_NUMS:
                return ROMAN_NUMS[val_upper]
            raw_digit = val.translate(FULLWIDTH_DIGITS)
            try:
                num = int(raw_digit)
                if 1 <= num <= 500:
                    return num
            except ValueError:
                pass
    return None


class DocumentChunker:
    """
    Splits multi-page parsed documents into cohesive lesson chunks.
    Preserves entire Units (e.g. Unit 1 with all vocabulary and exercises) in single chunks
    unless exceeding strict token bounds.
    """

    def __init__(self, max_chars: int = 35000, max_pages_per_chunk: int = 25):
        self.max_chars = max_chars
        self.max_pages_per_chunk = max_pages_per_chunk

    def chunk(self, pages: list[ParsedPage]) -> list[DocumentChunk]:
        if not pages:
            return []

        # Step 1: Detect lesson markers across all pages (ignoring TOC and Answer Keys)
        lesson_page_indices = []
        last_lesson_num = None
        for i, page in enumerate(pages):
            if is_table_of_contents_page(page.text) or is_answer_key_or_back_matter_page(page.text):
                continue
            lesson_num = detect_lesson_number(page.text)
            if lesson_num is not None:
                if last_lesson_num is None or lesson_num != last_lesson_num:
                    lesson_page_indices.append((i, lesson_num))
                    last_lesson_num = lesson_num

        # If markers were detected, chunk starting from the first genuine lesson marker
        if lesson_page_indices:
            # If Lesson 1 exists, discard any stray false-positive markers before Lesson 1
            first_one_idx = next((idx for idx, (_, num) in enumerate(lesson_page_indices) if num == 1), None)
            if first_one_idx is not None and first_one_idx > 0:
                lesson_page_indices = lesson_page_indices[first_one_idx:]

            # Enforce strictly monotonic lesson progression:
            # A textbook progresses 1, 2, 3...
            # Discard backwards jumps occurring at back matter (e.g., unit 1 appearing again after unit 12)
            monotonic_markers = []
            curr_max = 0
            for p_idx, l_num in lesson_page_indices:
                if curr_max >= 3 and l_num < curr_max:
                    # Ignore back-matter repeats
                    continue
                monotonic_markers.append((p_idx, l_num))
                curr_max = max(curr_max, l_num)

            lesson_page_indices = monotonic_markers

            return self._chunk_by_detected_lessons(pages, lesson_page_indices)
        else:
            return self._chunk_by_page_groups(pages)

    def _chunk_by_detected_lessons(
        self, pages: list[ParsedPage], lesson_page_indices: list[tuple[int, int]]
    ) -> list[DocumentChunk]:
        raw_chunks = []
        num_markers = len(lesson_page_indices)

        for marker_idx in range(num_markers):
            start_page_idx, lesson_num = lesson_page_indices[marker_idx]
            if marker_idx + 1 < num_markers:
                end_page_idx = lesson_page_indices[marker_idx + 1][0] - 1
            else:
                end_page_idx = len(pages) - 1

            if end_page_idx < start_page_idx:
                end_page_idx = start_page_idx

            lesson_pages = pages[start_page_idx : end_page_idx + 1]

            # If the detected lesson span is larger than max_pages_per_chunk or max_chars,
            # subdivide while preserving the original lesson_num
            lesson_chars = sum(len(p.text or "") for p in lesson_pages)
            if len(lesson_pages) > self.max_pages_per_chunk or lesson_chars > self.max_chars:
                for sub_i in range(0, len(lesson_pages), self.max_pages_per_chunk):
                    sub_pages = lesson_pages[sub_i : sub_i + self.max_pages_per_chunk]
                    chunk_text = "\n\n".join(p.text for p in sub_pages if p.text)
                    part_num = (sub_i // self.max_pages_per_chunk) + 1
                    chunk_idx = len(raw_chunks) + 1
                    raw_chunks.append(
                        DocumentChunk(
                            chunk_index=chunk_idx,
                            page_start=sub_pages[0].page_number,
                            page_end=sub_pages[-1].page_number,
                            text=chunk_text,
                            metadata={
                                "lesson_number": lesson_num,
                                "original_detected_lesson": lesson_num,
                                "part_number": part_num,
                                "strategy": "lesson_heading_subdivided",
                                "total_pages": len(sub_pages),
                            },
                        )
                    )
            else:
                chunk_text = "\n\n".join(p.text for p in lesson_pages if p.text)
                chunk_idx = len(raw_chunks) + 1
                raw_chunks.append(
                    DocumentChunk(
                        chunk_index=chunk_idx,
                        page_start=lesson_pages[0].page_number,
                        page_end=lesson_pages[-1].page_number,
                        text=chunk_text,
                        metadata={
                            "lesson_number": lesson_num,
                            "original_detected_lesson": lesson_num,
                            "strategy": "lesson_heading",
                            "total_pages": len(lesson_pages),
                        },
                    )
                )

        return raw_chunks

    def _chunk_by_page_groups(self, pages: list[ParsedPage]) -> list[DocumentChunk]:
        """
        Fallback chunker when no explicit lesson headings exist.
        Groups pages in chunks of at most max_pages_per_chunk (or max_chars).
        """
        chunks = []
        current_pages = []
        current_chars = 0

        for page in pages:
            page_len = len(page.text or "")
            is_full = (
                current_pages
                and (
                    (current_chars + page_len > self.max_chars)
                    or (len(current_pages) >= self.max_pages_per_chunk)
                )
            )
            if is_full:
                chunk_text = "\n\n".join(p.text for p in current_pages if p.text)
                chunk_idx = len(chunks) + 1
                chunks.append(
                    DocumentChunk(
                        chunk_index=chunk_idx,
                        page_start=current_pages[0].page_number,
                        page_end=current_pages[-1].page_number,
                        text=chunk_text,
                        metadata={
                            "lesson_number": chunk_idx,
                            "strategy": "fallback_page_group",
                            "total_pages": len(current_pages),
                        },
                    )
                )
                current_pages = [page]
                current_chars = page_len
            else:
                current_pages.append(page)
                current_chars += page_len

        if current_pages:
            chunk_text = "\n\n".join(p.text for p in current_pages if p.text)
            chunk_idx = len(chunks) + 1
            chunks.append(
                DocumentChunk(
                    chunk_index=chunk_idx,
                    page_start=current_pages[0].page_number,
                    page_end=current_pages[-1].page_number,
                    text=chunk_text,
                    metadata={
                        "lesson_number": chunk_idx,
                        "strategy": "fallback_page_group",
                        "total_pages": len(current_pages),
                    },
                )
            )

        return chunks
