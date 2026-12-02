# pyrefly: ignore [missing-import]
from django.db import models
import uuid


class TagCategory(models.Model):
    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=100, unique=True)
    description = models.TextField(blank=True)
    is_single_select = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]
        

    def __str__(self):
        return self.name


class Tag(models.Model):
    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )
    category = models.ForeignKey(
        TagCategory,
        on_delete=models.PROTECT,
        related_name="tags",
    )
    name = models.CharField(max_length=100)
    slug = models.SlugField(max_length=100)
    description = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["category", "name"]
        constraints = [
            models.UniqueConstraint(
                fields=["category", "slug"],
                name="unique_tag_slug_per_category",
            )
        ]

    def __str__(self):
        return f"{self.category.name}: {self.name}"


class ContentStatus(models.TextChoices):
    UPLOAD = "upload", "Upload"
    REVIEW = "review", "Review"
    ACCEPTED = "accepted", "Accepted"


class JaviKind(models.TextChoices):
    ABBR = "abbr", "Từ viết tắt"

    ADJ = "adj", "Tính từ"
    ADJ_I = "adj-i", "Tính từ đuôi い"
    ADJ_NA = "adj-na", "Tính từ đuôi な"
    ADJ_NO = "adj-no", "Danh từ sở hữu cách"
    ADJ_PN = "adj-pn", "Tính từ đứng trước danh từ"
    ADJ_S = "adj-s", "Tính từ đặc biệt"
    ADJ_T = "adj-t", "Tính từ đuôi たら"

    ADV = "adv", "Trạng từ"
    ADV_N = "adv-n", "Danh từ làm phó từ"
    ADV_TO = "adv-to", "Trạng từ thêm と"

    N = "n", "Danh từ"
    N_ADV = "n-adv", "Danh từ làm phó từ"
    N_PREF = "n-pref", "Danh từ làm tiền tố"
    N_SUF = "n-suf", "Danh từ làm hậu tố"
    N_T = "n-t", "Danh từ chỉ thời gian"

    V = "v", "Động từ"
    V1 = "v1", "Động từ nhóm 2"
    V5U = "v5u", "Động từ nhóm 1 -u"
    V5K = "v5k", "Động từ nhóm 1 -ku"
    V5G = "v5g", "Động từ nhóm 1 -gu"
    V5S = "v5s", "Động từ nhóm 1 -su"
    V5T = "v5t", "Động từ nhóm 1 -tsu"
    V5N = "v5n", "Động từ nhóm 1 -nu"


class JLPTLevel(models.TextChoices):
    N5 = "N5", "N5"
    N4 = "N4", "N4"
    N3 = "N3", "N3"
    N2 = "N2", "N2"
    N1 = "N1", "N1"
