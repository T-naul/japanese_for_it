from django.db.models.deletion import ProtectedError

from ..models.commons import TagCategory


class TagService:
    @staticmethod
    def delete_category(*, category: TagCategory) -> bool:
        try:
            category.delete()
        except ProtectedError:
            return False
        return True
