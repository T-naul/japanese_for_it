from abc import ABC, abstractmethod
import logging
import os
import subprocess
import tempfile
from django.conf import settings

logger = logging.getLogger(__name__)

MIN_TEXT_CHARS = 10


class OCRProvider(ABC):
    @abstractmethod
    def extract_page_text(self, page) -> str:
        """Extract text from a page using OCR."""
        pass


class NullOCRProvider(OCRProvider):
    """Default fallback OCR provider that returns empty string without external dependencies."""

    def extract_page_text(self, page) -> str:
        return ""


class TesseractOCRProvider(OCRProvider):
    """
    OCR provider leveraging Tesseract OCR (with jpn/eng traineddata).
    Renders PDF page to PNG using PyMuPDF and runs OCR.
    """

    def __init__(self, languages: str = "jpn"):
        self.languages = getattr(settings, "OCR_LANGUAGES", languages)
        self._doc_cache = {}

    def extract_page_text(self, page) -> str:
        metadata = getattr(page, "metadata", {}) or {}
        file_path = metadata.get("file_path")
        page_number = getattr(page, "page_number", 1)

        if not file_path or not os.path.exists(file_path):
            return ""

        try:
            import fitz

            if file_path not in self._doc_cache:
                self._doc_cache[file_path] = fitz.open(file_path)
            doc = self._doc_cache[file_path]

            if page_number < 1 or page_number > len(doc):
                return ""

            pdf_page = doc[page_number - 1]
            pix = pdf_page.get_pixmap(dpi=200)
            img_bytes = pix.tobytes("png")

            with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as img_tmp:
                img_tmp.write(img_bytes)
                img_path = img_tmp.name

            try:
                res = subprocess.run(
                    ["tesseract", img_path, "stdout", "-l", self.languages],
                    capture_output=True,
                    text=True,
                    timeout=120,
                    check=False,
                )
                return (res.stdout or "").strip()
            finally:
                if os.path.exists(img_path):
                    os.remove(img_path)

        except Exception as exc:
            logger.warning("Tesseract OCR failed for page %s: %s", page_number, exc)
            return ""

    def close(self):
        for doc in self._doc_cache.values():
            try:
                doc.close()
            except Exception:
                pass
        self._doc_cache.clear()


def apply_ocr_if_needed(
    pages: list,
    ocr_provider: OCRProvider | None = None,
    progress_callback=None,
) -> list:
    """
    Applies OCR to pages where extracted text length is below MIN_TEXT_CHARS.
    """
    if not ocr_provider or isinstance(ocr_provider, NullOCRProvider):
        return pages

    total = len(pages)
    for idx, page in enumerate(pages):
        current_text = getattr(page, "text", "") or ""
        if len(current_text.strip()) < MIN_TEXT_CHARS:
            ocr_text = ocr_provider.extract_page_text(page)
            if ocr_text:
                page.text = ocr_text
                page.has_text = bool(ocr_text.strip())
                if hasattr(page, "metadata") and isinstance(page.metadata, dict):
                    page.metadata["char_count"] = len(ocr_text)
                    page.metadata["has_text"] = page.has_text
                    page.metadata["ocr_applied"] = True

        if progress_callback:
            try:
                progress_callback(idx + 1, total)
            except Exception as exc:
                logger.debug("OCR progress callback error: %s", exc)

    if hasattr(ocr_provider, "close"):
        ocr_provider.close()

    return pages
