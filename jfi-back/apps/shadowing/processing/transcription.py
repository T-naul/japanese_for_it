import abc
import json
import logging
import os
import re
import urllib.request
from typing import Any, Dict, List, Optional
from django.conf import settings

from .exceptions import TranscriptionError

logger = logging.getLogger(__name__)

# Compatibility patch for PyAV >= 14 where metadata_errors was removed from av.open
try:
    import av
    _orig_av_open = av.open

    def _safe_av_open(*args, **kwargs):
        kwargs.pop("metadata_errors", None)
        return _orig_av_open(*args, **kwargs)

    av.open = _safe_av_open
except Exception as _patch_err:
    logger.debug("av patch not applied: %s", _patch_err)



class TranscriptionService(abc.ABC):
    """
    Abstract interface for speech-to-text audio transcription.
    Allows swappable backends (e.g. Whisper, faster-whisper, mock/stub).
    """

    @abc.abstractmethod
    def transcribe(self, audio_path: str, language: str = "ja") -> List[Dict[str, Any]]:
        """
        Transcribes the audio file at audio_path.
        Returns a list of segment dictionaries with:
        - start_time: float
        - end_time: float
        - text: str
        - reading: str (optional, default "")
        - speaker: str (optional, default "")
        - metadata: dict (optional)
        """
        pass


class MockTranscriptionService(TranscriptionService):
    """
    Deterministic mock transcription service for testing without requiring
    GPU, external APIs, or downloading heavy AI weights.
    """

    def __init__(self, predefined_segments: Optional[List[Dict[str, Any]]] = None):
        self.predefined_segments = predefined_segments

    def transcribe(self, audio_path: str, language: str = "ja") -> List[Dict[str, Any]]:
        if self.predefined_segments is not None:
            return self.predefined_segments

        # Default synthetic transcription segments
        return [
            {
                "start_time": 0.0,
                "end_time": 2.5,
                "text": "こんにちは、初めまして。",
                "reading": "konnichiwa, hajimemashite.",
                "speaker": "Speaker 1",
                "metadata": {
                    "confidence": 0.95,
                    "romaji": "konnichiwa, hajimemashite.",
                    "translation": "Xin chào, rất vui được gặp bạn.",
                    "words": [
                        {"surface": "こんにちは", "reading": "こんにちは", "romaji": "konnichiwa"},
                        {"surface": "初めまして", "reading": "はじめまして", "romaji": "hajimemashite"},
                    ],
                },
            },
            {
                "start_time": 2.8,
                "end_time": 5.2,
                "text": "本日のIT日本語のレッスンを始めましょう。",
                "reading": "honjitsu no IT nihongo no ressun wo hajimemashou.",
                "speaker": "Speaker 1",
                "metadata": {
                    "confidence": 0.92,
                    "romaji": "honjitsu no IT nihongo no ressun wo hajimemashou.",
                    "translation": "Hãy cùng bắt đầu bài học tiếng Nhật CNTT hôm nay.",
                    "words": [
                        {"surface": "本日", "reading": "ほんじつ", "romaji": "honjitsu"},
                        {"surface": "の", "reading": "の", "romaji": "no"},
                        {"surface": "IT", "reading": "IT", "romaji": "IT"},
                        {"surface": "日本語", "reading": "にほんご", "romaji": "nihongo"},
                        {"surface": "の", "reading": "の", "romaji": "no"},
                        {"surface": "レッスン", "reading": "れっすん", "romaji": "ressun"},
                        {"surface": "を", "reading": "を", "romaji": "wo"},
                        {"surface": "始めましょう", "reading": "はじめましょう", "romaji": "hajimemashou"},
                    ],
                },
            },
        ]


class WhisperTranscriptionService(TranscriptionService):
    """
    High-accuracy local Speech-to-Text transcription powered by faster-whisper.
    Enriched with Japanese word tokenization, furigana/romaji readings,
    and optional contextual Vietnamese translations.
    """

    def __init__(
        self,
        model_size: Optional[str] = None,
        device: str = "cpu",
        compute_type: str = "int8",
    ):
        self.model_size = model_size or getattr(settings, "WHISPER_MODEL_SIZE", "base")
        self.device = device
        self.compute_type = compute_type
        self._model = None
        self._segmenter = None
        self._kks = None

    def _get_model(self):
        if self._model is None:
            from faster_whisper import WhisperModel

            logger.info(
                "Loading faster-whisper model: %s on device=%s compute_type=%s",
                self.model_size,
                self.device,
                self.compute_type,
            )
            self._model = WhisperModel(
                self.model_size,
                device=self.device,
                compute_type=self.compute_type,
            )
        return self._model

    def _get_helpers(self):
        if self._segmenter is None:
            try:
                import tinysegmenter

                self._segmenter = tinysegmenter.TinySegmenter()
            except ImportError:
                self._segmenter = None

        if self._kks is None:
            try:
                import pykakasi

                self._kks = pykakasi.kakasi()
            except ImportError:
                self._kks = None

        return self._segmenter, self._kks

    def _detect_dialogue_context(self, texts: List[str]) -> str:
        """
        Analyzes the opening dialogue lines of the video to determine the topic,
        character relationships, social hierarchy, and optimal Vietnamese pronouns.
        """
        sample_texts = [t.strip() for t in texts if t.strip()][:30]
        if not sample_texts:
            return ""

        api_base = getattr(settings, "AI_API_BASE", "http://host.docker.internal:8081/v1").rstrip("/")
        api_key = getattr(settings, "AI_API_KEY", "sk-gemini")
        model = getattr(settings, "AI_MODEL_NAME", "gemini-3.7-flash")

        numbered = "\n".join(f"[{i+1}] {t}" for i, t in enumerate(sample_texts))
        prompt = (
            "Bạn là chuyên gia ngôn ngữ và dịch thuật tiếng Nhật - tiếng Việt cao cấp.\n"
            "Hãy đọc các câu thoại mở đầu sau đây của video/bài hội thoại:\n\n"
            f"{numbered}\n\n"
            "Nhiệm vụ: Hãy phân tích thật ngắn gọn (1-2 câu):\n"
            "1. Bối cảnh video (Anime/cuộc sống thường ngày, giao tiếp công sở IT, bạn bè, bài giảng, v.v.).\n"
            "2. Mối quan hệ giữa các nhân vật và quy ước xưng hô chuẩn xác, tự nhiên nhất trong tiếng Việt "
            "(ví dụ: em gái xưng 'em' gọi 'anh', đồng nghiệp xưng 'tôi/bạn' hoặc 'anh/em', bạn thân 'cậu/tớ').\n"
            "Chỉ trả về 1-2 câu kết luận ngắn gọn về bối cảnh và quy ước xưng hô."
        )

        try:
            req_data = json.dumps({
                "model": model,
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.2,
            }).encode("utf-8")

            req = urllib.request.Request(
                f"{api_base}/chat/completions",
                data=req_data,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = json.loads(resp.read().decode("utf-8"))

            content = data["choices"][0]["message"]["content"].strip()
            logger.info("Detected dialogue context for translation: %s", content)
            return content
        except Exception as e:
            logger.warning("Failed to detect dialogue context via Gemini (non-fatal): %s", e)
            return ""

    def _batch_translate_to_vietnamese(
        self,
        texts: List[str],
        context_hint: str = "",
        rolling_history: Optional[List[Dict[str, str]]] = None,
    ) -> List[str]:
        """
        Translates a list of Japanese sentences into natural Vietnamese using Gemini,
        conditioned on dialogue context and preceding translated sentences.
        """
        if not texts:
            return []

        api_base = getattr(settings, "AI_API_BASE", "http://host.docker.internal:8081/v1").rstrip("/")
        api_key = getattr(settings, "AI_API_KEY", "sk-gemini")
        model = getattr(settings, "AI_MODEL_NAME", "gemini-3.7-flash")

        numbered_input = "\n".join(f"[{i+1}] {t}" for i, t in enumerate(texts))

        context_section = ""
        if context_hint:
            context_section += f"\n[BỐI CẢNH VÀ QUY ƯỚC XƯNG HÔ]:\n{context_hint}\n"

        if rolling_history:
            history_lines = []
            for h in rolling_history[-4:]:
                history_lines.append(f"- Gốc: {h.get('ja', '')} -> Dịch: {h.get('vi', '')}")
            if history_lines:
                context_section += (
                    "\n[CÁC CÂU LIỀN TRƯỚC ĐÃ DỊCH (THAM KHẢO ĐỂ GIỮ MẠCH VĂN VÀ XƯNG HÔ ĐỒNG NHẤT)]:\n"
                    + "\n".join(history_lines)
                    + "\n"
                )

        prompt = (
            "Bạn là chuyên gia dịch thuật phụ đề tiếng Nhật - tiếng Việt cao cấp.\n"
            f"{context_section}\n"
            f"[DANH SÁCH CÂU TIẾNG NHẬT CẦN DỊCH]:\n{numbered_input}\n\n"
            "YÊU CẦU DỊCH:\n"
            "1. Dịch chuẩn xác theo ngữ cảnh và quy ước xưng hô ở trên, câu văn tự nhiên, mượt mà như khẩu ngữ người Việt.\n"
            "2. Với các câu biểu cảm, cảm thán, trêu đùa, quan tâm... dịch đúng thần thái cảm xúc của nhân vật, không dịch từ điển khô cứng.\n"
            "3. BẮT BUỘC trả về đúng định dạng JSON danh sách các object có 'id' (số thứ tự) và 'vi' (nội dung dịch):\n"
            '[{"id": 1, "vi": "Bản dịch câu 1"}, {"id": 2, "vi": "Bản dịch câu 2"}]\n'
            "Tuyệt đối không xuất hiện bất kỳ giải thích, markdown nào ngoài khối JSON."
        )

        try:
            req_data = json.dumps({
                "model": model,
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.3,
            }).encode("utf-8")

            req = urllib.request.Request(
                f"{api_base}/chat/completions",
                data=req_data,
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=35) as resp:
                data = json.loads(resp.read().decode("utf-8"))

            content = data["choices"][0]["message"]["content"]
            cleaned = re.sub(r"^```(?:json)?\s*", "", content.strip(), flags=re.MULTILINE)
            cleaned = re.sub(r"```$", "", cleaned.strip(), flags=re.MULTILINE)

            parsed = None
            try:
                import json_repair
                parsed = json_repair.loads(cleaned)
            except Exception:
                try:
                    parsed = json.loads(cleaned)
                except Exception:
                    parsed = None

            # Regex fallback if JSON parsing failed
            if not isinstance(parsed, list):
                matches = re.findall(r'["\']id["\']\s*:\s*(\d+).*?["\']vi["\']\s*:\s*["\']([^"\']+)["\']', content, flags=re.DOTALL)
                if matches:
                    parsed = [{"id": int(m[0]), "vi": m[1]} for m in matches]

            translations = ["" for _ in texts]
            if isinstance(parsed, list):
                for item in parsed:
                    if isinstance(item, dict) and "id" in item and "vi" in item:
                        idx = int(item["id"]) - 1
                        if 0 <= idx < len(translations):
                            translations[idx] = str(item["vi"]).strip()
                if all(not t for t in translations) and all(isinstance(x, str) for x in parsed):
                    if len(parsed) == len(texts):
                        translations = [str(x).strip() for x in parsed]

            return translations
        except Exception as e:
            logger.warning("Batch translation via Gemini failed (non-fatal): %s", e)

        return ["" for _ in texts]

    def transcribe(self, audio_path: str, language: str = "ja") -> List[Dict[str, Any]]:
        if not os.path.exists(audio_path):
            raise TranscriptionError(f"Audio file does not exist: {audio_path}")

        logger.info("Starting Whisper transcription on: %s (language=%s)", audio_path, language)
        try:
            model = self._get_model()
            whisper_segments, info = model.transcribe(
                audio_path,
                language=language or "ja",
                beam_size=5,
                condition_on_previous_text=False,
                vad_filter=True,
                vad_parameters=dict(
                    threshold=0.5,
                    min_speech_duration_ms=250,
                    max_speech_duration_s=15.0,
                    min_silence_duration_ms=450,
                    speech_pad_ms=200,
                ),
                word_timestamps=False,
                compression_ratio_threshold=2.2,
                no_speech_threshold=0.6,
                log_prob_threshold=-1.3,
            )
        except Exception as exc:
            logger.error("Faster-whisper error: %s", exc, exc_info=True)
            raise TranscriptionError(f"Whisper transcription failed: {exc}") from exc

        segmenter, kks = self._get_helpers()
        results: List[Dict[str, Any]] = []

        FILLER_WORDS = {
            "うん", "おう", "はい", "ええ", "あ", "ん", "うーん", "えっと",
            "ああ", "お", "へえ", "ほら", "ねえ", "わあ", "うわ", "ふうん", "はあ", "あっ", "おっ",
        }

        FILLER_DEFAULT_TRANSLATIONS = {
            "うん": "Ừm",
            "おう": "Ừ",
            "はい": "Vâng",
            "ええ": "Vâng ạ",
            "うーん": "Ừm...",
            "ああ": "A...",
            "あっ": "A!",
            "おっ": "Ồ!",
            "へえ": "Thế à",
            "ほら": "Kìa",
            "ねえ": "Nè",
            "わあ": "Woa",
            "うわ": "Oa",
        }

        last_filler_word: Optional[str] = None
        last_filler_end_time: float = -999.0

        for seg in whisper_segments:
            raw_text = (seg.text or "").strip()
            if not raw_text:
                continue

            # Skip repetitive character hallucinations (e.g. "ああああああああ" or "................")
            if len(raw_text) > 6 and len(set(raw_text)) <= 2:
                continue

            start_t = round(float(seg.start), 2)
            end_t = round(float(seg.end), 2)
            if end_t <= start_t:
                end_t = start_t + 0.5
            duration = end_t - start_t
            confidence = round(float(getattr(seg, "avg_logprob", 0.0)), 3)

            # Clean punctuation to check if this segment is a short filler / aizuchi
            clean_core = re.sub(r"[、。！？!?…\.\s\t]", "", raw_text)

            if clean_core in FILLER_WORDS:
                # Discard low-confidence micro-fillers (usually breathing, gasp, background noise)
                if duration < 0.7 and confidence < -0.85:
                    continue

                # Discard if identical filler repeated within 5 seconds
                if clean_core == last_filler_word and (start_t - last_filler_end_time) < 5.0:
                    continue

                # Discard if another filler occurred within 2 seconds (avoid barrage of fillers)
                if last_filler_word is not None and (start_t - last_filler_end_time) < 2.0:
                    continue

                last_filler_word = clean_core
                last_filler_end_time = end_t
            else:
                last_filler_word = None

            words = []
            romaji_parts = []
            furigana_parts = []

            if segmenter and kks:
                tokens = segmenter.tokenize(raw_text)
                for tok in tokens:
                    tok_clean = tok.strip()
                    if not tok_clean or tok_clean in "、。！？!?… \t\n":
                        continue
                    conv = kks.convert(tok_clean)
                    hira = "".join(c["hira"] for c in conv)
                    hepburn = "".join(c["hepburn"] for c in conv)
                    words.append({
                        "surface": tok_clean,
                        "reading": hira,
                        "romaji": hepburn,
                    })
                    if hepburn:
                        romaji_parts.append(hepburn)
                    if hira:
                        furigana_parts.append(hira)
            elif kks:
                conv = kks.convert(raw_text)
                furigana_parts = [c["hira"] for c in conv if c["orig"].strip() not in "、。！？!?… \t\n"]
                romaji_parts = [c["hepburn"] for c in conv if c["orig"].strip() not in "、。！？!?… \t\n"]
                words = [
                    {"surface": c["orig"], "reading": c["hira"], "romaji": c["hepburn"]}
                    for c in conv
                    if c["orig"].strip() and c["orig"].strip() not in "、。！？!?… \t\n"
                ]

            romaji_str = " ".join(romaji_parts) if romaji_parts else ""
            furigana_str = "".join(furigana_parts) if furigana_parts else ""

            default_trans = FILLER_DEFAULT_TRANSLATIONS.get(clean_core, "")

            results.append({
                "start_time": start_t,
                "end_time": end_t,
                "text": raw_text,
                "reading": romaji_str or furigana_str,
                "speaker": "Speaker 1",
                "metadata": {
                    "confidence": confidence,
                    "furigana": furigana_str,
                    "romaji": romaji_str,
                    "words": words,
                    "translation": default_trans,
                },
            })

        logger.info("Successfully transcribed %d segments from audio.", len(results))

        # Batch translate segments in contextual chunks
        if results:
            context_hint = self._detect_dialogue_context([s["text"] for s in results])
            batch_size = 15
            rolling_history = []
            for i in range(0, len(results), batch_size):
                chunk = results[i : i + batch_size]
                chunk_texts = [s["text"] for s in chunk]
                translations = self._batch_translate_to_vietnamese(
                    chunk_texts,
                    context_hint=context_hint,
                    rolling_history=rolling_history,
                )
                for s, tr in zip(chunk, translations):
                    if tr:
                        s["metadata"]["translation"] = tr
                        rolling_history.append({"ja": s["text"], "vi": tr})

        return results
