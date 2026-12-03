
from django.db import models
import uuid
from .commons import Tag, ContentStatus


class Grammar(models.Model):
    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    pattern = models.CharField(
        max_length=200,
    )

    pattern_with_furigana = models.CharField(
        max_length=200,
        blank=True,
    )

    structure = models.TextField(
        blank=True,
    )

    meaning = models.TextField()

    explanation = models.TextField(default="", blank=True)

    tags = models.ManyToManyField(
        Tag,
        blank=True,
        related_name="%(class)s_items",
    )
    synonyms = models.ManyToManyField(
            "self",
            symmetrical=True,
            blank=True,
        )
    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    updated_at = models.DateTimeField(
        auto_now=True,
    )

    version = models.PositiveIntegerField(
        default=1,
    )

    status = models.CharField(
        max_length=20,
        choices=ContentStatus.choices,
        default=ContentStatus.UPLOAD,
    )

    def __str__(self):
        return self.pattern


class GrammarExample(models.Model):
    grammar = models.ForeignKey(
        Grammar,
        on_delete=models.CASCADE,
        related_name="examples"
    )

    japanese = models.TextField()
    japanese_with_furigana = models.TextField(blank=True, default="")
    vietnamese = models.TextField(blank=True, default="")

    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]
        indexes = [
            models.Index(
                fields=["grammar", "order"]
            ),
        ]

    def __str__(self):
        return self.japanese

