from django.db import models

import uuid
from .commons import Tag, ContentStatus
from .kanji import Kanji


class VocabularyMeaning(models.Model):
    vocabulary = models.ForeignKey(
        "Vocabulary",
        on_delete=models.CASCADE,
        related_name="meanings"
    )

    meaning = models.TextField()
    kind = models.CharField(
        max_length=255,
        blank=True,
        default=""
    )

    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]
        indexes = [
            models.Index(fields=["vocabulary", "order"]),
        ]

    def __str__(self):
        return self.meaning


class VocabularyExample(models.Model):
    vocabulary_meaning = models.ForeignKey(
        VocabularyMeaning,
        on_delete=models.CASCADE,
        related_name="examples"
    )

    content = models.TextField()
    meaning = models.TextField(blank=True, default="")
    transcription = models.TextField(blank=True, default="")

    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]
        indexes = [
            models.Index(
                fields=["vocabulary_meaning", "order"]
            ),
        ]

    def __str__(self):
        return self.content


class Vocabulary(models.Model):
    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False,
    )

    word = models.CharField(max_length=100)

    reading = models.CharField(max_length=100)

    kanjis = models.ManyToManyField(
        Kanji,
        blank=True,
        related_name="vocabularies",
    )
    han_viet = models.CharField(
        max_length=100,
        blank=True,
    )

    short_mean = models.TextField(
        blank=True)

    tags = models.ManyToManyField(
        Tag,
        blank=True,
        related_name="%(class)s_items",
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

    synonyms = models.ManyToManyField(
        "self",
        symmetrical=True,
        blank=True,
    )

    opposite_words = models.ManyToManyField(
        "self",
        symmetrical=True,
        blank=True,
        related_name="opposite_of",
    )

    def __str__(self):
        return f"{self.kanji} ({self.hiragana})"


class VocabularyPronunciation(models.Model):
    vocabulary = models.ForeignKey(
        Vocabulary,
        on_delete=models.CASCADE,
        related_name="pronunciations"
    )

    kana = models.CharField(max_length=255)
    accent = models.CharField(
        max_length=100,
        blank=True,
        default=""
    )

    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.kana


class PronunciationToken(models.Model):
    pronunciation = models.ForeignKey(
        VocabularyPronunciation,
        on_delete=models.CASCADE,
        related_name="tokens"
    )

    value = models.CharField(max_length=50)
    type = models.CharField(max_length=50)

    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.value
