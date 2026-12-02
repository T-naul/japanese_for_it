from abc import ABC, abstractmethod
import json
import logging
import re
import urllib.request
from django.conf import settings
from apps.materials.models import MaterialSectionType
from .chunker import DocumentChunk, detect_lesson_number

logger = logging.getLogger(__name__)


class ContentExtractor(ABC):
    @abstractmethod
    def extract(self, chunk: DocumentChunk) -> dict:
        """
        Extract structured lesson and section content from a DocumentChunk.
        Returns a dictionary conforming to ExtractedDocumentSchema.
        Must NOT write to the database.
        """
        pass


class DummyContentExtractor(ContentExtractor):
    """
    Deterministic rule-based extractor for offline development and fallback.
    Extracts real vocabulary, grammar points, and lesson content using pattern matching.
    """

    def extract(self, chunk: DocumentChunk) -> dict:
        lesson_num = chunk.metadata.get("lesson_number")
        if lesson_num is None:
            detected = detect_lesson_number(chunk.text)
            lesson_num = detected if detected is not None else chunk.chunk_index

        part_num = chunk.metadata.get("part_number")
        part_suffix = f" (Phần {part_num})" if part_num else ""

        text = chunk.text or ""
        lines = [line.strip() for line in text.split("\n") if line.strip()]

        sections = []
        sec_order = 1

        # 1. Lesson Overview
        overview_content = (
            lines[0] if lines else f"Nội dung bài học số {lesson_num} (Trang {chunk.page_start} - {chunk.page_end})"
        )
        sections.append({
            "title": f"Tổng quan bài học",
            "type": MaterialSectionType.TEXT,
            "order": sec_order,
            "content": overview_content,
            "data": {},
            "vocabulary_candidates": [],
            "grammar_candidates": [],
        })
        sec_order += 1

        # 2. Extract Vocabulary candidates
        vocab_candidates = []
        # Find Kanji words (2-4 characters)
        kanji_matches = re.findall(r"([\u4e00-\u9faf]{2,5})", text)
        seen_kanji = set()
        for k in kanji_matches:
            if k not in seen_kanji and len(seen_kanji) < 25:
                seen_kanji.add(k)
                vocab_candidates.append({
                    "surface": k,
                    "reading": k,
                    "meaning": "Từ vựng trong bài học",
                })

        # 3. Extract Grammar candidates
        grammar_candidates = []
        # Find patterns like ~V, ～..., 1. ~..., Nのかわりに...
        grammar_matches = re.findall(r"(?:[0-9]+[\.\:\s]+|~|～)([^\n]{3,35})", text)
        seen_grammar = set()
        for g in grammar_matches:
            cleaned_g = g.strip()
            if cleaned_g and cleaned_g not in seen_grammar and len(seen_grammar) < 20:
                seen_grammar.add(cleaned_g)
                grammar_candidates.append({
                    "pattern": cleaned_g,
                    "meaning": "Mẫu ngữ pháp trọng tâm",
                    "structure": cleaned_g,
                    "example": "",
                    "example_meaning": "",
                })

        if grammar_candidates:
            grammar_lines = ["### Các mẫu ngữ pháp trọng tâm trong bài:"]
            for i, g in enumerate(grammar_candidates, start=1):
                grammar_lines.append(f"{i}. **{g['pattern']}**: {g['meaning']}")
            sections.append({
                "title": "Ngữ pháp trọng tâm (Grammar)",
                "type": MaterialSectionType.GRAMMAR,
                "order": sec_order,
                "content": "\n".join(grammar_lines),
                "data": {},
                "vocabulary_candidates": [],
                "grammar_candidates": grammar_candidates,
            })
            sec_order += 1

        if vocab_candidates:
            vocab_lines = ["### Danh sách từ vựng & chữ Hán:"]
            for i, v in enumerate(vocab_candidates, start=1):
                vocab_lines.append(f"{i}. **{v['surface']}**: {v['meaning']}")
            sections.append({
                "title": "Từ vựng & Chữ Hán (Vocabulary)",
                "type": MaterialSectionType.VOCABULARY,
                "order": sec_order,
                "content": "\n".join(vocab_lines),
                "data": {},
                "vocabulary_candidates": vocab_candidates,
                "grammar_candidates": [],
            })
            sec_order += 1

        return {
            "lesson": {
                "number": lesson_num,
                "title": f"Bài {lesson_num}: Bài học {lesson_num}{part_suffix}",
            },
            "sections": sections,
        }


class AIGeminiContentExtractor(ContentExtractor):
    """
    AI-powered Extractor utilizing Gemini (via OpenAI-compatible API gateway)
    to parse textbook text into rich, multi-section lessons with detailed grammar, vocabulary, and readings.
    """

    def __init__(self, api_base: str | None = None, api_key: str | None = None, model: str | None = None):
        self.api_base = (
            api_base
            or getattr(settings, "AI_API_BASE", "http://host.docker.internal:8081/v1")
        ).rstrip("/")
        self.api_key = api_key or getattr(settings, "AI_API_KEY", "sk-gemini")
        self.model = model or getattr(settings, "AI_MODEL_NAME", "gemini-3.7-flash")
        self._fallback_extractor = DummyContentExtractor()

    def extract(self, chunk: DocumentChunk) -> dict:
        text = (chunk.text or "").strip()
        if not text:
            logger.info("Chunk %s has empty text, using fallback extractor.", chunk.chunk_index)
            return self._fallback_extractor.extract(chunk)

        # Expected lesson number hint from chunk
        lesson_hint = chunk.metadata.get("lesson_number")
        if lesson_hint is None:
            lesson_hint = detect_lesson_number(text) or chunk.chunk_index

        part_num = chunk.metadata.get("part_number")
        part_hint = f" (Phần {part_num})" if part_num else ""

        prompt = f"""Bạn là chuyên gia sư phạm tiếng Nhật cao cấp. Dưới đây là nội dung giáo trình tiếng Nhật (gồm các trang từ {chunk.page_start} đến {chunk.page_end}):
---
{text[:40000]}
---

Nhiệm vụ của bạn:
1. Đặt số bài học là {lesson_hint} và tiêu đề bài học HOÀN TOÀN BẰNG TIẾNG VIỆT, tuyệt đối KHÔNG dùng tiếng Nhật trong tiêu đề bài học hay tiêu đề section (ví dụ: "Bài {lesson_hint}: Từ vựng danh sách quan hệ xã hội và đời sống{part_hint}"). Tuyệt đối KHÔNG viết "第{lesson_hint}課" hay chữ Hán/Hiragana/Katakana trong tiêu đề.
2. BẮT BUỘC phân chia nội dung thành các phần (sections) ĐỘC LẬP, ĐẦY ĐỦ VÀ CHI TIẾT:
   - Section 1 (type: "text"): "Tổng quan bài học" - Tóm tắt nội dung chính, chủ đề và số lượng từ vựng/kiến thức trong bài học bằng tiếng Việt.
   - Section 2 (type: "vocabulary"): "Từ vựng & Chữ Hán" - NẾU CÓ từ vựng / Kanji:
     * BẮT BUỘC TRÍCH XUẤT ĐẦY ĐỦ TOÀN BỘ tất cả các từ vựng xuất hiện trong tài liệu (ví dụ từ 1 đến 71 thì PHẢI trích xuất ĐỦ CẢ 71 từ vào mảng 'vocabulary_candidates', TUYỆT ĐỐI KHÔNG ĐƯỢC TÓM TẮT hay chỉ trích xuất vài từ đại diện).
     * Cấu trúc mỗi phần tử trong 'vocabulary_candidates': {{"surface": "chữ Hán hoặc từ nguyên bản", "reading": "cách đọc hiragana chuẩn", "meaning": "nghĩa tiếng Việt chính xác"}}.
     * Trong 'content': Giới thiệu ngắn gọn về danh sách từ vựng này.
   - Section 3 (type: "exercise"): "Luyện tập & Bài tập vận dụng" - NẾU CÓ bài tập (練習問題, Step 1, bài điền từ, chọn trợ từ, trắc nghiệm...):
     * BẮT BUỘC trích xuất TOÀN BỘ các câu hỏi bài tập vào 'data.exercises' thành mảng các câu hỏi tương tác, cung cấp đầy đủ đáp án đúng (dựa vào ngữ cảnh và từ vựng của bài) và giải thích:
       [
         {{"id": 1, "part_title": "I. Điền trợ từ thích hợp vào chỗ trống ( )", "type": "fill_blank", "question": "部下が上司 ( ) えんりょする。", "options": [], "correct_answer": "に", "explanation": "上司に遠慮する (giữ kẽ/ngại ngần với cấp trên đi với trợ từ に)"}},
         {{"id": 15, "part_title": "III. Chọn từ đúng trong ngoặc", "type": "multiple_choice", "question": "学歴が [ ? ]", "options": ["大きい", "高い", "強い"], "correct_answer": "高い", "explanation": "Học vấn/bằng cấp kết hợp với từ 高い (学歴が高い)"}}
       ]
     * Trong 'content': Trình bày chi tiết, đầy đủ toàn bộ các bài tập (I. Điền trợ từ, II. Từ kết hợp する, III. Chọn từ đúng, v.v.), giữ nguyên các câu hỏi, chỗ trống ( ), các lựa chọn [ ] để người học có thể đọc và luyện tập.
   - Section 4 (type: "grammar"): "Ngữ pháp trọng tâm" - NẾU CÓ ngữ pháp, phân tích công thức, cách dùng và trích xuất vào 'grammar_candidates'.

BẮT BUỘC:
- Mọi tiêu đề (title của bài và các sections) đều PHẢI VIẾT BẰNG TIẾNG VIỆT, TUYỆT ĐỐI KHÔNG CHỨA TIẾNG NHẬT.
- Trả về DUY NHẤT một chuỗi JSON hợp lệ không kèm bất kỳ giải thích thừa nào theo cấu trúc:
{{
  "lesson": {{
    "number": {lesson_hint},
    "title": "Bài {lesson_hint}: Tiêu đề bài học bằng tiếng Việt"
  }},
  "sections": [
    {{
      "title": "Tổng quan bài học",
      "type": "text",
      "order": 1,
      "content": "Nội dung tóm tắt bài học...",
      "data": {{}},
      "vocabulary_candidates": [],
      "grammar_candidates": []
    }},
    {{
      "title": "Từ vựng & Chữ Hán",
      "type": "vocabulary",
      "order": 2,
      "content": "Danh sách từ vựng cốt lõi của bài học...",
      "data": {{}},
      "vocabulary_candidates": [
        {{"surface": "男性", "reading": "だんせい", "meaning": "nam giới, đàn ông"}},
        {{"surface": "女性", "reading": "じょせい", "meaning": "nữ giới, phụ nữ"}}
      ],
      "grammar_candidates": []
    }},
    {{
      "title": "Luyện tập & Bài tập vận dụng",
      "type": "exercise",
      "order": 3,
      "content": "I. Điền trợ từ thích hợp vào chỗ trống ( ):\\n1. 部下が上司 ( ) えんりょする。\\n2. 試験 ( ) 合格する。\\n...",
      "data": {{
        "exercises": [
          {{"id": 1, "part_title": "I. Điền trợ từ thích hợp vào chỗ trống ( )", "type": "fill_blank", "question": "部下が上司 ( ) えんりょする。", "options": [], "correct_answer": "に", "explanation": "上司に遠慮する"}}
        ]
      }},
      "vocabulary_candidates": [],
      "grammar_candidates": []
    }}
  ]
}}"""

        req_body = {
            "model": self.model,
            "messages": [
                {"role": "user", "content": prompt}
            ],
            "temperature": 0.1,
        }

        try:
            url = f"{self.api_base}/chat/completions"
            data = json.dumps(req_body).encode("utf-8")
            req = urllib.request.Request(
                url,
                data=data,
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/json",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=120) as resp:
                resp_json = json.loads(resp.read().decode("utf-8"))

            content = resp_json["choices"][0]["message"]["content"]
            if not content:
                raise ValueError("AI returned empty content.")

            cleaned = re.sub(r"^```(?:json)?\s*", "", content.strip(), flags=re.MULTILINE)
            cleaned = re.sub(r"```$", "", cleaned.strip(), flags=re.MULTILINE)
            try:
                parsed = json.loads(cleaned)
            except Exception as parse_err:
                try:
                    import json_repair
                    parsed = json_repair.loads(cleaned)
                    logger.info("Successfully recovered JSON via json_repair for chunk %s", chunk.chunk_index)
                except Exception:
                    raise parse_err

            if not isinstance(parsed, dict) or "lesson" not in parsed or "sections" not in parsed:
                raise ValueError("JSON missing required 'lesson' or 'sections' keys.")

            # Validate and normalize sections
            normalized_sections = []
            all_extracted_grammar = []
            all_extracted_vocab = []

            def _clean_vocab_list(raw_list):
                if not raw_list:
                    return []
                if not isinstance(raw_list, list):
                    raw_list = [raw_list]
                res = []
                for item in raw_list:
                    if isinstance(item, str):
                        s = item.strip()
                        if s:
                            parts = s.split(":", 1)
                            if len(parts) == 2:
                                left, right = parts[0].strip(), parts[1].strip()
                                m = re.search(r"【(.*?)】", left)
                                reading = m.group(1).strip() if m else ""
                                surface = re.sub(r"【.*?】", "", left).strip()
                                res.append({"surface": surface or left, "reading": reading, "meaning": right})
                            else:
                                res.append({"surface": s, "reading": "", "meaning": ""})
                    elif isinstance(item, dict):
                        surface = item.get("surface") or item.get("word") or item.get("kanji") or item.get("term")
                        if surface and str(surface).strip():
                            res.append({
                                "surface": str(surface).strip(),
                                "reading": str(item.get("reading") or item.get("furigana") or item.get("hiragana") or "").strip(),
                                "meaning": str(item.get("meaning") or item.get("mean") or item.get("definition") or item.get("translation") or "").strip(),
                            })
                return res

            def _clean_grammar_list(raw_list):
                if not raw_list:
                    return []
                if not isinstance(raw_list, list):
                    raw_list = [raw_list]
                res = []
                for item in raw_list:
                    if isinstance(item, str):
                        s = item.strip()
                        if s:
                            parts = s.split(":", 1)
                            if len(parts) == 2:
                                res.append({"pattern": parts[0].strip(), "meaning": parts[1].strip(), "structure": "", "example": "", "example_meaning": ""})
                            else:
                                res.append({"pattern": s, "meaning": "", "structure": "", "example": "", "example_meaning": ""})
                    elif isinstance(item, dict):
                        pattern = item.get("pattern") or item.get("grammar") or item.get("rule")
                        if pattern and str(pattern).strip():
                            res.append({
                                "pattern": str(pattern).strip(),
                                "meaning": str(item.get("meaning") or item.get("mean") or item.get("definition") or "").strip(),
                                "structure": str(item.get("structure") or item.get("formula") or "").strip(),
                                "example": str(item.get("example") or item.get("sentence") or "").strip(),
                                "example_meaning": str(item.get("example_meaning") or item.get("example_translation") or "").strip(),
                            })
            def _clean_exercises_list(raw_list):
                if not raw_list or not isinstance(raw_list, list):
                    return []
                cleaned = []
                for idx, item in enumerate(raw_list, start=1):
                    if not isinstance(item, dict):
                        continue
                    q = item.get("question") or item.get("sentence") or item.get("text")
                    if not q or not str(q).strip():
                        continue
                    ans = item.get("correct_answer") or item.get("answer") or item.get("ans") or ""
                    opts = item.get("options") or item.get("choices") or []
                    if isinstance(opts, str):
                        opts = [o.strip() for o in opts.split("/") if o.strip()]
                    cleaned.append({
                        "id": item.get("id") or idx,
                        "part_title": str(item.get("part_title") or item.get("category") or "Bài tập vận dụng").strip(),
                        "type": str(item.get("type") or ("multiple_choice" if opts else "fill_blank")),
                        "question": str(q).strip(),
                        "options": [str(o).strip() for o in opts if str(o).strip()],
                        "correct_answer": str(ans).strip(),
                        "hint": str(item.get("hint") or "").strip(),
                        "explanation": str(item.get("explanation") or item.get("explain") or "").strip(),
                    })
                return cleaned

            def _extract_interactive_exercises_from_text(content: str) -> list:
                if not content:
                    return []
                lines = content.split("\n")
                exercises = []
                current_part = "Bài tập vận dụng"
                q_idx = 1
                for line in lines:
                    line_clean = line.strip()
                    if not line_clean:
                        continue
                    part_match = re.match(r"^([I|V|X]+|[A-Z])[\.\:\s]+(.*)", line_clean)
                    if part_match and not re.search(r"^[0-9]+[\.\:]", line_clean):
                        current_part = line_clean
                        continue
                    q_match = re.match(r"^([0-9]{1,2})[\.\:\s]+(.*)", line_clean)
                    if q_match:
                        question_text = q_match.group(2).strip()
                        options = []
                        choice_match = re.search(r"[\[〔【](.*?)[]〕】]", question_text)
                        if choice_match:
                            raw_opts = choice_match.group(1)
                            if "/" in raw_opts:
                                options = [o.strip() for o in raw_opts.split("/") if o.strip()]
                            else:
                                options = [o.strip() for o in raw_opts.split() if o.strip()]

                        q_type = "multiple_choice" if len(options) >= 2 else "fill_blank"
                        exercises.append({
                            "id": q_idx,
                            "part_title": current_part,
                            "type": q_type,
                            "question": question_text,
                            "options": options,
                            "correct_answer": "",
                            "hint": "",
                            "explanation": "",
                        })
                        q_idx += 1
                return exercises

            for idx, sec in enumerate(parsed.get("sections", []), start=1):
                sec_type = sec.get("type", MaterialSectionType.TEXT).lower()
                valid_types = {c[0] for c in MaterialSectionType.choices}
                if sec_type not in valid_types:
                    sec_type = MaterialSectionType.TEXT

                voc_cands = _clean_vocab_list(sec.get("vocabulary_candidates"))
                gram_cands = _clean_grammar_list(sec.get("grammar_candidates"))

                all_extracted_vocab.extend(voc_cands)
                all_extracted_grammar.extend(gram_cands)

                sec_data = sec.get("data", {}) if isinstance(sec.get("data"), dict) else {}
                if sec_type == MaterialSectionType.EXERCISE:
                    raw_exercises = sec_data.get("exercises") or sec.get("exercises")
                    clean_exs = _clean_exercises_list(raw_exercises)
                    if not clean_exs:
                        clean_exs = _extract_interactive_exercises_from_text(sec.get("content", ""))
                    sec_data["exercises"] = clean_exs

                normalized_sections.append({
                    "title": sec.get("title", f"Phần {idx}"),
                    "type": sec_type,
                    "order": sec.get("order", idx),
                    "content": sec.get("content", ""),
                    "data": sec_data,
                    "vocabulary_candidates": voc_cands,
                    "grammar_candidates": gram_cands,
                })

            # Auto-synthesis guarantee: If grammar candidates exist but no section is marked as grammar
            has_grammar_sec = any(s["type"] == MaterialSectionType.GRAMMAR for s in normalized_sections)
            if all_extracted_grammar and not has_grammar_sec:
                logger.info("Auto-synthesizing dedicated grammar section for chunk %s", chunk.chunk_index)
                lines = ["### Các cấu trúc ngữ pháp trong bài học:"]
                for i, g in enumerate(all_extracted_grammar, start=1):
                    pat = g.get("pattern", "")
                    mean = g.get("meaning", "")
                    struct = g.get("structure", "")
                    ex = g.get("example", "")
                    ex_m = g.get("example_meaning", "")
                    entry = f"**{i}. {pat}**: {mean}"
                    if struct:
                        entry += f"\n- *Cấu trúc:* `{struct}`"
                    if ex:
                        entry += f"\n- *Ví dụ:* {ex}"
                        if ex_m:
                            entry += f" ({ex_m})"
                    lines.append(entry)

                normalized_sections.append({
                    "title": "Ngữ pháp trọng tâm",
                    "type": MaterialSectionType.GRAMMAR,
                    "order": len(normalized_sections) + 1,
                    "content": "\n\n".join(lines),
                    "data": {},
                    "vocabulary_candidates": [],
                    "grammar_candidates": all_extracted_grammar,
                })

            # Auto-synthesis guarantee: If vocabulary candidates exist but no section is marked as vocabulary
            has_vocab_sec = any(s["type"] == MaterialSectionType.VOCABULARY for s in normalized_sections)
            if all_extracted_vocab and not has_vocab_sec:
                logger.info("Auto-synthesizing dedicated vocabulary section for chunk %s", chunk.chunk_index)
                lines = ["### Bảng từ vựng & chữ Hán bài học:"]
                for i, v in enumerate(all_extracted_vocab, start=1):
                    surf = v.get("surface", "")
                    read = v.get("reading", "")
                    mean = v.get("meaning", "")
                    lines.append(f"{i}. **{surf}** 【{read}】: {mean}")

                normalized_sections.append({
                    "title": "Từ vựng & Chữ Hán",
                    "type": MaterialSectionType.VOCABULARY,
                    "order": len(normalized_sections) + 1,
                    "content": "\n".join(lines),
                    "data": {},
                    "vocabulary_candidates": all_extracted_vocab,
                    "grammar_candidates": [],
                })

            parsed["sections"] = normalized_sections

            # Ensure lesson number matches hint
            parsed["lesson"]["number"] = lesson_hint

            # Sanitize lesson title: strictly Vietnamese, no Japanese prefix
            raw_title = parsed["lesson"].get("title") or f"Bài {lesson_hint}: Bài học {lesson_hint}{part_hint}"
            clean_title = re.sub(r"^第\s*\d+\s*[課章回部][\s:：-]*", "", raw_title).strip()
            clean_title = re.sub(r"^(?:lesson|bài)\s*\d+[\s:：-]*", "", clean_title, flags=re.IGNORECASE).strip()
            if not clean_title:
                clean_title = f"Nội dung trọng tâm{part_hint}"
            parsed["lesson"]["title"] = f"Bài {lesson_hint}: {clean_title}"

            # Sanitize section titles: pure Vietnamese
            for sec in normalized_sections:
                st = sec.get("title", "")
                st = st.replace("(Grammar)", "").replace("(Vocabulary)", "").replace("(Reading)", "").replace("(Exercise)", "").strip()
                st = re.sub(r"^第\s*\d+\s*[課章回部][\s:：-]*", "", st).strip()
                sec["title"] = st or "Nội dung bài học"

            logger.info(
                "AI extraction successful for chunk %s: lesson=%s, sections=%d (vocab=%d, grammar=%d)",
                chunk.chunk_index,
                parsed["lesson"]["title"],
                len(normalized_sections),
                len(all_extracted_vocab),
                len(all_extracted_grammar),
            )
            return parsed

        except Exception as exc:
            logger.warning(
                "AI extraction failed for chunk %s (%s). Falling back to rule-based extractor: %s",
                chunk.chunk_index,
                self.model,
                exc,
            )
            return self._fallback_extractor.extract(chunk)
