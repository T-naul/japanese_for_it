from django.db import transaction


from ..models.vocabulary import (
    Vocabulary,
)
from .commons import FileImportService

import logging
logger = logging.getLogger(__name__)

class VocabularyService:

    @staticmethod
    def _validate_forms(
        vocabulary,
        forms_data,
    ):
        """
        Business validation cho verb forms.
        """

        if not forms_data:
            return

        if vocabulary.word_type != "verb" and not str(vocabulary.word_type).startswith("verb"):
            raise ValueError(
                "Chỉ từ loại động từ mới được có verb forms."
            )

        form_types = [
            form["form_type"]
            for form in forms_data
        ]

        if len(form_types) != len(set(form_types)):
            raise ValueError(
                "Không được có nhiều form cùng loại."
            )

    @staticmethod
    @transaction.atomic
    def create(
        *,
        data,
        forms=None,
        synonyms=None,
        sources=None,
    ):
        forms = forms or []
        synonyms = synonyms or []
        sources = sources or []

        vocabulary = Vocabulary.objects.create(
            **data
        )

        VocabularyService._validate_forms(
            vocabulary,
            forms,
        )

        # VocabularyForm.objects.bulk_create(
        #     [
        #         VocabularyForm(
        #             vocabulary=vocabulary,
        #             **form,
        #         )
        #         for form in forms
        #     ]
        # )

        vocabulary.synonyms.set(
            synonyms
        )

        vocabulary.sources.set(
            sources
        )

        return vocabulary

    @staticmethod
    @transaction.atomic
    def update(
        *,
        vocabulary,
        data,
        forms=None,
        synonyms=None,
        sources=None,
    ):
        old_word_type = vocabulary.word_type

        for field, value in data.items():
            setattr(
                vocabulary,
                field,
                value,
            )

        vocabulary.version += 1

        vocabulary.save()

        new_word_type = vocabulary.word_type

        # Nếu đổi từ verb sang loại khác,
        # các verb forms không còn hợp lệ.
        if (
            str(old_word_type).startswith("verb")
            and not str(new_word_type).startswith("verb")
            and forms is None
        ):
            vocabulary.forms.all().delete()

        if forms is not None:
            VocabularyService._validate_forms(
                vocabulary,
                forms,
            )

            vocabulary.forms.all().delete()

            # VocabularyForm.objects.bulk_create(
            #     [
            #         VocabularyForm(
            #             vocabulary=vocabulary,
            #             **form,
            #         )
            #         for form in forms
            #     ]
            # )

        if synonyms is not None:
            vocabulary.synonyms.set(
                synonyms
            )

        if sources is not None:
            vocabulary.sources.set(
                sources
            )

        return vocabulary

    @staticmethod
    def import_from_file(file_obj):
        parsed_data = FileImportService.parse_file(file_obj)
        logger.info(f"Parsed data: {parsed_data}")
        return f"Parsed data: {len(parsed_data)} items"
        # valid_jlpt = set(JLPTLevel.values)
        # valid_word_types = set(WordType.values)
        valid_statuses = set(ContentStatus.values)
        # valid_verb_forms = set(VerbFormType.values)

        errors = []
        valid_vocabs = []
        valid_forms = []

        for idx, item in enumerate(parsed_data, start=1):
            row_errors = []
            kanji = str(item.get("kanji", "") or "").strip()
            hiragana = str(item.get("hiragana", "") or "").strip()
            meaning = str(item.get("meaning", "") or "").strip()
            han_viet = str(item.get("han_viet", "") or "").strip()
            example = str(item.get("example", "") or "").strip()

            word_type = str(item.get("word_type", "") or "verb_1").strip().lower()
            if not word_type:
                word_type = "verb_1"
            elif word_type == "verb":
                word_type = "verb_1"

            level = str(item.get("level", "") or "N3").strip().upper()
            if not level:
                level = "N3"

            status_val = str(item.get("status", "") or "upload").strip().lower()
            if not status_val:
                status_val = "upload"

            if not kanji:
                row_errors.append("Thiếu trường bắt buộc: 'kanji'.")
            if not hiragana:
                row_errors.append("Thiếu trường bắt buộc: 'hiragana'.")
            if not meaning:
                row_errors.append("Thiếu trường bắt buộc: 'meaning'.")

            # if word_type not in valid_word_types:
            #     row_errors.append(
            #         f"Loại từ '{word_type}' không hợp lệ. Phải là một trong: {', '.join(valid_word_types)}."
            #     )

            # if level not in valid_jlpt:
            #     row_errors.append(
            #         f"Trình độ JLPT '{level}' không hợp lệ. Phải là một trong: {', '.join(valid_jlpt)}."
            #     )

            if status_val not in valid_statuses:
                row_errors.append(
                    f"Trạng thái '{status_val}' không hợp lệ. Phải là một trong: {', '.join(valid_statuses)}."
                )

            # Parse forms if provided
            raw_forms = item.get("forms", [])
            forms_list = []
            if isinstance(raw_forms, str) and raw_forms.strip():
                try:
                    raw_forms = json.loads(raw_forms)
                except Exception:
                    row_errors.append("Định dạng 'forms' dạng JSON không hợp lệ.")

            if isinstance(raw_forms, list):
                seen_types = set()
                for f in raw_forms:
                    if isinstance(f, dict) and "form_type" in f and "value" in f:
                        ft = str(f["form_type"]).strip().lower()
                        fv = str(f["value"]).strip()
                        # if ft not in valid_verb_forms:
                        #     row_errors.append(f"Loại thể động từ '{ft}' không hợp lệ.")
                        if ft in seen_types:
                            row_errors.append(f"Loại thể động từ '{ft}' bị lặp lại trong cùng một từ.")
                        elif fv:
                            seen_types.add(ft)
                            forms_list.append({"form_type": ft, "value": fv})

            if not word_type.startswith("verb") and forms_list:
                row_errors.append("Chỉ từ loại động từ mới được có verb forms.")

            if row_errors:
                errors.append({"row": idx, "kanji": kanji or "N/A", "errors": row_errors})
                continue

            vocab_id = uuid.uuid4()
            vocab_obj = Vocabulary(
                id=vocab_id,
                kanji=kanji,
                hiragana=hiragana,
                han_viet=han_viet,
                meaning=meaning,
                word_type=word_type,
                level=level,
                status=status_val,
                example=example,
            )
            valid_vocabs.append(vocab_obj)

            # if word_type.startswith("verb"):
            #     for form_item in forms_list:
            #         valid_forms.append(
            #             VocabularyForm(
            #                 vocabulary_id=vocab_id,
            #                 form_type=form_item["form_type"],
            #                 value=form_item["value"],
            #             )
            #         )

        if valid_vocabs:
            with transaction.atomic():
                Vocabulary.objects.bulk_create(valid_vocabs, batch_size=500)
                # if valid_forms:
                #     VocabularyForm.objects.bulk_create(valid_forms, batch_size=500)

        return {
            "total_rows": len(parsed_data),
            "created_count": len(valid_vocabs),
            "error_count": len(errors),
            "errors": errors,
        }

