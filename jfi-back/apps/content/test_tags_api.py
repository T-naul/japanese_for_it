from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from apps.content.models.commons import Tag, TagCategory


class TagAPITestCase(APITestCase):
    def setUp(self):
        admin = get_user_model().objects.create_superuser(
            username="tag-admin",
            password="admin-password",
            email="tag-admin@example.com",
        )
        self.client.force_authenticate(admin)

    def test_tag_category_crud(self):
        collection_url = "/api/content/tag-categories/"
        response = self.client.post(
            collection_url,
            {
                "name": "JLPT",
                "slug": "jlpt",
                "description": "JLPT level",
                "is_single_select": True,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        category_id = response.data["id"]
        detail_url = f"{collection_url}{category_id}/"

        response = self.client.get(collection_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["results"][0]["id"], category_id)

        response = self.client.get(detail_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["name"], "JLPT")

        response = self.client.patch(
            detail_url,
            {"description": "JLPT levels"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["description"], "JLPT levels")

        response = self.client.delete(detail_url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(TagCategory.objects.filter(id=category_id).exists())

    def test_tag_crud_and_category_protection(self):
        category = TagCategory.objects.create(name="JLPT", slug="jlpt")
        collection_url = "/api/content/tags/"
        response = self.client.post(
            collection_url,
            {
                "name": "N3",
                "slug": "n3",
                "category_id": str(category.id),
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        tag_id = response.data["id"]
        detail_url = f"{collection_url}{tag_id}/"
        self.assertEqual(response.data["category"]["id"], str(category.id))

        response = self.client.get(collection_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["results"][0]["id"], tag_id)

        response = self.client.get(detail_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["slug"], "n3")

        response = self.client.patch(
            detail_url,
            {"name": "JLPT N3"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["name"], "JLPT N3")

        response = self.client.delete(f"/api/content/tag-categories/{category.id}/")
        self.assertEqual(response.status_code, status.HTTP_409_CONFLICT)
        self.assertTrue(TagCategory.objects.filter(id=category.id).exists())

        response = self.client.delete(detail_url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Tag.objects.filter(id=tag_id).exists())
