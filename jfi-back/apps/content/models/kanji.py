from django.db import models
import uuid

from .commons import Tag, ContentStatus         


class Kanji(models.Model):
    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    character = models.CharField(
        max_length=1,
        unique=True,
    )

    meaning = models.TextField(blank=True)

    han_viet = models.CharField(
        max_length=255,
        blank=True,
    )

    detail = models.TextField(blank=True)

    stroke_count = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
    )

    frequency = models.PositiveIntegerField(
        null=True,
        blank=True,
    )

    tags = models.ManyToManyField(
    Tag,
    blank=True,
    related_name="%(class)s_items",
)

    image = models.CharField(
        max_length=20,
        blank=True,
    )

    tips = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    version = models.PositiveIntegerField(default=1)

    status = models.CharField(
        max_length=20,
        choices=ContentStatus.choices,
        default=ContentStatus.UPLOAD,
    )

    def __str__(self):
        return self.character
    

class KanjiReading(models.Model):

    class ReadingType(models.TextChoices):
        ON = "on", "音読み"
        KUN = "kun", "訓読み"

    kanji = models.ForeignKey(
        Kanji,
        on_delete=models.CASCADE,
        related_name="readings",
    )

    reading = models.CharField(max_length=100)

    reading_type = models.CharField(
        max_length=10,
        choices=ReadingType.choices,
    )

    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]
