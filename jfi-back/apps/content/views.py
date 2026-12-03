# pyrefly: ignore [missing-import]
from rest_framework.permissions import IsAdminUser
from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend

from .models.grammar import Grammar
from .models.vocabulary import  Vocabulary
from .models.commons import Tag, TagCategory
from .pagination import StandardResultsSetPagination
from .serializers import (
    FileImportSerializer,
    GrammarSerializer,
    TagCategorySerializer,
    TagSerializer,
    VocabularyDetailSerializer,
    VocabularyListSerializer,
)
from .services.vocabulary import  VocabularyService
from .services.grammar import GrammarService
from .services.tags import TagService

import logging
logger = logging.getLogger(__name__)


class TagCategoryViewSet(viewsets.ModelViewSet):
    queryset = TagCategory.objects.all()
    serializer_class = TagCategorySerializer
    permission_classes = [IsAdminUser]
    filter_backends = [filters.SearchFilter, DjangoFilterBackend]
    filterset_fields = ["is_single_select"]
    search_fields = ["name", "slug", "description"]

    def destroy(self, request, *args, **kwargs):
        category = self.get_object()
        if not TagService.delete_category(category=category):
            return Response(
                {"detail": "Không thể xóa danh mục đang chứa thẻ."},
                status=status.HTTP_409_CONFLICT,
            )
        return Response(status=status.HTTP_204_NO_CONTENT)


class TagViewSet(viewsets.ModelViewSet):
    queryset = Tag.objects.select_related("category").all()
    serializer_class = TagSerializer
    permission_classes = [IsAdminUser]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ["category"]
    search_fields = ["name", "slug", "description"]


class VocabularyViewSet(viewsets.ModelViewSet):
    queryset = Vocabulary.objects.all().prefetch_related(
        "forms",
        "synonyms",
        "sources",
    )
    pagination_class = StandardResultsSetPagination

    permission_classes = [
        IsAdminUser,
    ]

    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
    ]
    filterset_fields = [
        "status",
    ]
    search_fields = [
        "kanji",
        "hiragana",
        "han_viet",
        "meaning",
    ]

    def get_serializer_class(self):
        if self.action == "list":
            return VocabularyListSerializer

        return VocabularyDetailSerializer

    @action(
        detail=False,
        methods=["post"],
        parser_classes=[MultiPartParser, FormParser],
        url_path="import_file",
    )
    def import_file(self, request):
        serializer = FileImportSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        file_obj = serializer.validated_data["file"]
        try:
            result = VocabularyService.import_from_file(file_obj)
            return Response("result", status=status.HTTP_200_OK)
        except Exception as e:
            return Response(
                {"error": str(e)},
                status=status.HTTP_400_BAD_REQUEST,
            )


class GrammarViewSet(viewsets.ModelViewSet):
    queryset = Grammar.objects.all().prefetch_related(
        "examples",
        "tags__category",
        "synonyms",
    )
    serializer_class = GrammarSerializer
    pagination_class = StandardResultsSetPagination

    permission_classes = [
        IsAdminUser,
    ]
    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
    ]
    filterset_fields = [
        "tags",
        "status",
    ]
    search_fields = [
        "pattern",
        "meaning",
    ]

    @action(
        detail=False,
        methods=["post"],
        parser_classes=[MultiPartParser, FormParser],
        url_path="import_file",
    )
    def import_file(self, request):
        serializer = FileImportSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        file_obj = serializer.validated_data["file"]

        try:
            result = GrammarService.import_from_file(file_obj)
            return Response(result, status=status.HTTP_200_OK)
        except Exception as e:
            return Response(
                {"error": str(e)},
                status=status.HTTP_400_BAD_REQUEST,
            )


