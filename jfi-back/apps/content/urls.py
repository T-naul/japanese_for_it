from rest_framework.routers import DefaultRouter

from .views import (
    GrammarViewSet,
    TagCategoryViewSet,
    TagViewSet,
    VocabularyViewSet,
)

router = DefaultRouter()

router.register(
    "vocabularies",
    VocabularyViewSet,
    basename="vocabulary",
)

router.register(
    "grammars",
    GrammarViewSet,
    basename="grammar",
)

router.register(
    "tag-categories",
    TagCategoryViewSet,
    basename="tag-category",
)

router.register(
    "tags",
    TagViewSet,
    basename="tag",
)

urlpatterns = router.urls
