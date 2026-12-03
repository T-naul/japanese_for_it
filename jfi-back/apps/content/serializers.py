# pyrefly: ignore [missing-import]
from rest_framework import serializers

from .models.grammar import Grammar, GrammarExample
from .models.vocabulary import (
    Vocabulary,
)
from .services.vocabulary import (
    VocabularyService,
)
from .services.grammar import GrammarService
from .models.commons import (
    TagCategory,
    Tag,
)


class TagCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = TagCategory
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "is_single_select",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class TagSerializer(serializers.ModelSerializer):
    category = TagCategorySerializer(read_only=True)
    category_id = serializers.PrimaryKeyRelatedField(
        source="category",
        queryset=TagCategory.objects.all(),
        write_only=True,
    )

    class Meta:
        model = Tag
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "category",
            "category_id",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate(self, attrs):
        category = attrs.get(
            "category",
            self.instance.category if self.instance else None,
        )
        slug = attrs.get("slug", self.instance.slug if self.instance else None)

        if category and slug:
            tags = Tag.objects.filter(category=category, slug=slug)
            if self.instance:
                tags = tags.exclude(pk=self.instance.pk)
            if tags.exists():
                raise serializers.ValidationError(
                    {"slug": "A tag with this slug already exists in this category."}
                )

        return attrs


class GrammarExampleSerializer(serializers.ModelSerializer):
    class Meta:
        model = GrammarExample
        fields = [
            "id",
            "japanese",
            "japanese_with_furigana",
            "vietnamese",
            "order",
        ]

class VocabularyListSerializer(
    serializers.ModelSerializer
):

    class Meta:
        model = Vocabulary
        fields = [
            "id",
            "word",
            "reading",
            "han_viet",
            "short_mean",
            "status",
            "version",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "version",
            "created_at",
            "updated_at",
        ]


class VocabularyDetailSerializer(
    serializers.ModelSerializer
):

    synonyms = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Vocabulary.objects.all(),
        required=False,
    )

    class Meta:
        model = Vocabulary

        fields = [
            "id",
            "word",
            "reading",
            "han_viet",
            "short_mean",
            "status",
            "synonyms",
            "version",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "version",
            "created_at",
            "updated_at",
        ]

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        syns = instance.synonyms.all()
        ret["synonyms_detail"] = [
            {
                "id": str(s.id),
                "word": s.word,
                "short_mean": s.short_mean,
                "reading": s.reading,
            }
            for s in syns
        ]
        return ret

    def validate(self, attrs):
        """
        Business validation ở tầng API.
        """


        return attrs

    def create(self, validated_data):


        return VocabularyService.create(
            data=validated_data
        )

    def update(
        self,
        instance,
        validated_data,
    ):

        synonyms = validated_data.pop(
            "synonyms",
            None,
        )

        return VocabularyService.update(
            vocabulary=instance,
            data=validated_data,
            synonyms=synonyms,
        )


class GrammarSerializer(
    serializers.ModelSerializer
):
    tags = TagSerializer(many=True, read_only=True)
    tag_ids = serializers.PrimaryKeyRelatedField(
        source="tags",
        queryset=Tag.objects.all(),
        many=True,
        required=False,
        write_only=True,
    )
    synonyms = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=Grammar.objects.all(),
        required=False,
    )
    synonyms_detail = serializers.SerializerMethodField()
    examples = GrammarExampleSerializer(many=True, read_only=True)

    def get_synonyms_detail(self, instance):
        return [
            {
                "id": str(synonym.id),
                "pattern": synonym.pattern,
                "meaning": synonym.meaning,
                "pattern_with_furigana": synonym.pattern_with_furigana,
            }
            for synonym in instance.synonyms.all()
        ]

    def validate_synonyms(self, value):
        if self.instance and any(synonym.pk == self.instance.pk for synonym in value):
            raise serializers.ValidationError(
                "A grammar cannot be a synonym of itself."
            )
        return value

    class Meta:
        model = Grammar

        fields = [
            "id",
            "pattern",
            "meaning",
            "pattern_with_furigana",
            "structure",
            "explanation",
            "tags",
            "tag_ids",
            "synonyms",
            "synonyms_detail",
            "examples",
            "status",
            "version",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "version",
            "created_at",
            "updated_at",
        ]
    
    def create(self, validated_data):

        return GrammarService.create(
            data=validated_data,
        )

    def update(
        self,
        instance,
        validated_data,
    ):

        return GrammarService.update(
            grammar=instance,
            data=validated_data,
        )


class FileImportSerializer(serializers.Serializer):
    file = serializers.FileField(required=True)

    def validate_file(self, value):
        name = value.name.lower()
        if not (
            name.endswith(".json")
            or name.endswith(".csv")
            or name.endswith(".xlsx")
            or name.endswith(".xls")
        ):
            raise serializers.ValidationError(
                "Chỉ hỗ trợ tải lên file có định dạng .json, .csv, hoặc .xlsx."
            )
        return value
