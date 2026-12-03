
import csv
import io
import json
import uuid
import openpyxl
from django.db import transaction

from ..models.commons import (
    ContentStatus,
    Tag,
)
from ..models.grammar import Grammar, GrammarExample
from .commons import FileImportService
from .commons import get_tags

import logging
logger = logging.getLogger(__name__)

class GrammarService:

    @staticmethod
    @transaction.atomic
    def create(
        *,
        data,
    ):
        tags = data.pop("tags", [])
        synonyms = data.pop("synonyms", [])
        grammar = Grammar.objects.create(
            **data
        )
        grammar.tags.set(tags)
        grammar.synonyms.set(synonyms)

        return grammar

    @staticmethod
    @transaction.atomic
    def update(
        *,
        grammar,
        data,
    ):
        tags = data.pop("tags", None)
        synonyms = data.pop("synonyms", None)

        for field, value in data.items():
            setattr(
                grammar,
                field,
                value,
            )

        grammar.version += 1

        grammar.save()

        if tags is not None:
            grammar.tags.set(tags)
        if synonyms is not None:
            grammar.synonyms.set(synonyms)

        return grammar

    @staticmethod
    def import_from_file(file_obj):
        try:
            parsed_data = FileImportService.parse_file(file_obj)
            # sửa theo fomat file upload tại đây
            parsed_data = parsed_data[0]

            grammars = parsed_data.get("grammar", [])
            tag_specs = parsed_data.get("tag_specs", [])
            valid_statuses = set(ContentStatus.values)
            errors = []
            valid_grammars = []
            valid_examples = []

            for idx, item in enumerate(grammars, start=1):
                row_errors = []
                pattern = str(item.get("title", "") or "").strip()
                pattern_with_furigana = str(item.get("title_with_furigana", "") or "").strip()
                structure = str(item.get("structure", "") or "").strip()
                meaning = str(item.get("meaning", "") or "").strip()
                examples = item.get("examples", "") or []
                explanation = str(item.get("explanation", "") or "").strip()

                status_val = str(item.get("status", "") or "upload").strip().lower()
                if not status_val:
                    status_val = "upload"
    
                if not pattern:
                    row_errors.append("Thiếu trường bắt buộc: 'pattern'.")

                if not meaning:
                    row_errors.append("Thiếu trường bắt buộc: 'meaning'.")
    
                if status_val not in valid_statuses:
                    row_errors.append(
                        f"Trạng thái '{status_val}' không hợp lệ. Phải là một trong: {', '.join(valid_statuses)}."
                    )
    
                if row_errors:
                    errors.append({"row": idx, "pattern": pattern or "N/A", "errors": row_errors})
                    continue

                gid = uuid.uuid4()
                valid_grammars.append(Grammar(
                    id=gid,
                    pattern=pattern,
                    meaning=meaning,
                    pattern_with_furigana=pattern_with_furigana,
                    structure=structure,
                    status=status_val,
                    explanation=explanation,
                ))
                for idx2, ex in enumerate(examples, start=1):
                    order = ex.get("number")
                    if order is None:
                        order = idx2

                    valid_examples.append(
                        GrammarExample(
                            grammar_id=gid,
                            japanese=ex["japanese"],
                            japanese_with_furigana=ex.get("japaneseWithFurigana") or "",
                            vietnamese=ex.get("vietnamese") or "",
                            order=int(order),
                        )
                    )
    
            if valid_grammars:
                with transaction.atomic():
                    Grammar.objects.bulk_create(valid_grammars, batch_size=500)
                    GrammarExample.objects.bulk_create(valid_examples, batch_size=500)

                    if tag_specs:
                        # lấy/tạo tag MỘT lần, không lặp theo từng grammar
                        tags = get_tags(tag_specs)
                        Through = Grammar.tags.through
                        Through.objects.bulk_create(
                            [
                                Through(grammar_id=g.id, tag_id=t.id)
                                for g in valid_grammars
                                for t in tags
                            ],
                            batch_size=500,
                        )

            return {
                "total_rows": len(grammars),
                "created_count": len(valid_grammars),
                "error_count": len(errors),
                "errors": errors,
            }

        except Exception as e:
            logger.error(f"Error occurred while importing grammar from file: {e}")
            raise
        

        

