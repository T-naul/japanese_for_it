from rest_framework.routers import DefaultRouter

from .views import (
    GrammarViewSet,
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

urlpatterns = router.urls