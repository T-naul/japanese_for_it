from django.utils.text import slugify
import csv
import io
import json
import openpyxl


from ..models.commons import TagCategory, Tag

def get_tags(tag_specs):
    """tag_specs: [("level", "N3"), ("source", "Mimikara")]"""
    tags = []
    for cat_slug, name in tag_specs:
        category, _ = TagCategory.objects.get_or_create(
            slug=cat_slug,
            defaults={"name": cat_slug.title()},
        )
        tag, _ = Tag.objects.get_or_create(
            category=category,
            slug=slugify(name, allow_unicode=True),
            defaults={"name": name},
        )
        tags.append(tag)
    return tags

class FileImportService:

    @staticmethod
    def parse_file(file_obj):
        """
        Parses JSON, CSV, or XLSX file objects into a list of dictionaries.
        """
        filename = getattr(file_obj, "name", "").lower()

        if filename.endswith(".json"):
            content = file_obj.read()
            if isinstance(content, bytes):
                content = content.decode("utf-8")
            data = json.loads(content)
            if isinstance(data, dict):
                data = (
                    data.get("vocabularies")
                    or data.get("grammars")
                    or data.get("items")
                    or [data]
                )
            if not isinstance(data, list):
                raise ValueError("JSON content must be a list of items or contain a list key.")
            return data

        elif filename.endswith(".csv"):
            content = file_obj.read()
            if isinstance(content, bytes):
                try:
                    content = content.decode("utf-8-sig")
                except UnicodeDecodeError:
                    content = content.decode("latin-1")
            f = io.StringIO(content)
            reader = csv.DictReader(f)
            return [dict(row) for row in reader]

        elif filename.endswith(".xlsx") or filename.endswith(".xls"):
            content = file_obj.read()
            wb = openpyxl.load_workbook(filename=io.BytesIO(content), data_only=True)
            sheet = wb.active
            rows = list(sheet.iter_rows(values_only=True))
            if not rows:
                return []
            headers = [
                str(h).strip().lower() if h is not None else ""
                for h in rows[0]
            ]
            data = []
            for row in rows[1:]:
                if not any(cell is not None and str(cell).strip() != "" for cell in row):
                    continue
                row_dict = {}
                for col_idx, cell_val in enumerate(row):
                    if col_idx < len(headers) and headers[col_idx]:
                        row_dict[headers[col_idx]] = (
                            str(cell_val).strip() if cell_val is not None else ""
                        )
                data.append(row_dict)
            return data

        else:
            raise ValueError(
                "Định dạng file không được hỗ trợ. Vui lòng tải lên file .json, .csv, hoặc .xlsx."
            )

